import { createServerFn } from "@tanstack/react-start";
import { buildSystemPrompt, enforceEnvelope, messageInputSchema } from "./message-rules";

export const enhanceMessage = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => messageInputSchema.parse(input))
  .handler(async ({ data }) => {
    const { streamChatCompletion, GatewayError } = await import("@lovable.dev/ai-gateway");
    try {
      const stream = await streamChatCompletion({
        model: "google/gemini-3.8-flash",
        messages: [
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
        ],
      });
      let message = "";
      let refused = false;
      let incomplete = false;
      for await (const event of stream) {
        for (const choice of event.choices) {
          message += choice.delta.content ?? "";
          if (choice.delta.refusal || choice.finish_reason === "content_filter") refused = true;
          if (choice.finish_reason === "length" || choice.finish_reason === "error")
            incomplete = true;
        }
      }
      if (refused)
        return {
          message: "",
          error: "The AI couldn’t help with this request. Your draft has been preserved.",
        };
      if (!message.trim() || incomplete)
        return {
          message: "",
          error: "The AI didn’t return a complete message. Your draft has been preserved.",
        };
      return { message: enforceEnvelope(message, data.client, data.tab, data.mode, data.meetingTopic), error: "" };
    } catch (error) {
      if (error instanceof GatewayError) {
        console.error("Message AI failure", { code: error.code, ids: error.ids });
        if (error.httpStatus === 402)
          return {
            message: "",
            error: "AI credits are unavailable. The app owner can add credits to continue.",
          };
        if (error.httpStatus === 429)
          return { message: "", error: "AI is busy right now. Please wait before trying again." };
        if (error.httpStatus === 403)
          return {
            message: "",
            error:
              "AI access is unavailable. The app owner needs to review the AI connection settings.",
          };
      }
      return {
        message: "",
        error: "Your message couldn’t be generated. Your draft is still here; please try again.",
      };
    }
  });
