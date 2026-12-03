import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { buildSystemPrompt, enforceEnvelope, messageInputSchema } from "./message-rules";
import {
  buildGuidePrompt,
  documentInputSchema,
  finalizeGuide,
  parseGuideJson,
  type Guide,
} from "./guide-rules";

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };
type EnhanceResult = { message: string; guide: Guide | null; error: string };

async function runModel(messages: ChatMessage[]) {
  const { streamChatCompletion } = await import("@lovable.dev/ai-gateway");
  const stream = await streamChatCompletion({ model: "google/gemini-3.8-flash", messages });
  let text = "";
  let refused = false;
  let incomplete = false;
  for await (const event of stream) {
    for (const choice of event.choices) {
      text += choice.delta.content ?? "";
      if (choice.delta.refusal || choice.finish_reason === "content_filter") refused = true;
      if (choice.finish_reason === "length" || choice.finish_reason === "error") incomplete = true;
    }
  }
  return { text, refused, incomplete };
}

async function gatewayFailure(error: unknown, fallback: string): Promise<EnhanceResult> {
  const { GatewayError } = await import("@lovable.dev/ai-gateway");
  if (error instanceof GatewayError) {
    console.error("Message AI failure", { code: error.code, ids: error.ids });
    if (error.httpStatus === 402)
      return {
        message: "",
        guide: null,
        error: "AI credits are unavailable. The app owner can add credits to continue.",
      };
    if (error.httpStatus === 429)
      return {
        message: "",
        guide: null,
        error: "AI is busy right now. Please wait before trying again.",
      };
    if (error.httpStatus === 403)
      return {
        message: "",
        guide: null,
        error: "AI access is unavailable. The app owner needs to review the AI connection settings.",
      };
  }
  return { message: "", guide: null, error: fallback };
}

export const enhanceMessage = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.union([messageInputSchema, documentInputSchema]).parse(input))
  .handler(async ({ data }): Promise<EnhanceResult> => {
    if (data.tab === "documentation") {
      const messages: ChatMessage[] = [
        { role: "system", content: buildGuidePrompt(data) },
        {
          role: "user",
          content: JSON.stringify({
            guideTitle: data.title,
            productModule: data.product,
            documentType: data.docType,
            audience: data.audience,
            source: data.source,
            correctionsOrExtraNotes: data.notes,
            currentGuideJson: data.current,
            revisionInstructions: data.instructions,
            operation: data.current
              ? "Revise the current guide JSON using the revision instructions and return the full revised JSON."
              : "Create the guide JSON from the source.",
          }),
        },
      ];
      try {
        for (let attempt = 0; attempt < 2; attempt++) {
          const result = await runModel(messages);
          if (result.refused)
            return {
              message: "",
              guide: null,
              error: "The AI couldn’t help with this request. Your inputs have been preserved.",
            };
          const guide = result.incomplete ? null : parseGuideJson(result.text);
          if (guide) return { message: "", guide: finalizeGuide(guide, data), error: "" };
          if (attempt === 0)
            messages.push(
              { role: "assistant", content: result.text.slice(0, 20000) },
              {
                role: "user",
                content:
                  "That reply was not valid or complete JSON. Return ONLY the full JSON object in the required shape.",
              },
            );
        }
        return {
          message: "",
          guide: null,
          error: "The guide couldn’t be built this time. Your inputs are still here; please try again.",
        };
      } catch (error) {
        return gatewayFailure(
          error,
          "The guide couldn’t be generated. Your inputs are still here; please try again.",
        );
      }
    }
    try {
      const result = await runModel([
        { role: "system", content: buildSystemPrompt(data) },
        {
          role: "user",
          content: JSON.stringify({
            draft: data.draft,
            ...(data.tab === "minutes" ? { meetingTopicName: data.meetingTopic } : {}),
            originalClientMessage: data.original,
            currentMessage: data.current,
            revisionInstructions: data.instructions,
            operation: data.current
              ? "Revise the current message using these instructions, preserving all source facts."
              : "Enhance this draft.",
          }),
        },
      ]);
      if (result.refused)
        return {
          message: "",
          guide: null,
          error: "The AI couldn’t help with this request. Your draft has been preserved.",
        };
      if (!result.text.trim() || result.incomplete)
        return {
          message: "",
          guide: null,
          error: "The AI didn’t return a complete message. Your draft has been preserved.",
        };
      return {
        message: enforceEnvelope(result.text, data.client, data.tab, data.mode, data.meetingTopic),
        guide: null,
        error: "",
      };
    } catch (error) {
      return gatewayFailure(
        error,
        "Your message couldn’t be generated. Your draft is still here; please try again.",
      );
    }
  });
