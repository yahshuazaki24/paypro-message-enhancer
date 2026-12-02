import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Check,
  Copy,
  FileText,
  LoaderCircle,
  Mail,
  MessageSquare,
  PencilLine,
  Sparkles,
  WandSparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { enhanceMessage } from "@/lib/messages.functions";
import {
  canGenerate,
  emailHtml,
  boldParts,
  plainMessage,
  minutesBlocks,
  type MessageInput,
  type MessageMode,
  type MessageTab,
} from "@/lib/message-rules";

const tabContent = {
  concerns: {
    draftLabel: "Your draft",
    placeholder: "Write your concern or paste a rough draft here…",
  },
  followups: {
    draftLabel: "Your follow-up draft",
    placeholder: "Add the details of your follow-up here…",
  },
  minutes: {
    draftLabel: "Meeting notes",
    placeholder: "Add discussion points, tasks, people responsible, and deadlines…",
  },
};

function BoldText({ text, mode }: { text: string; mode: MessageMode }) {
  return (
    <>
      {boldParts(text, mode).map((part, index) =>
        part.bold ? <strong key={index}>{part.text}</strong> : part.text,
      )}
    </>
  );
}

function MessageOutput({
  message,
  mode,
  tab,
}: {
  message: string;
  mode: MessageMode;
  tab: MessageTab;
}) {
  if (tab === "minutes" && mode === "email")
    return (
      <div className="message-email">
        {minutesBlocks(message).map((block, index) => {
          if (block.type === "paragraph")
            return (
              <p className="mb-3.5" key={index}>
                <BoldText text={block.lines.join("\n")} mode={mode} />
              </p>
            );
          const items = block.lines.map((line, i) => (
            <li key={i}>
              <BoldText text={line} mode={mode} />
            </li>
          ));
          return block.type === "bullets" ? (
            <ul key={index} className="mb-3.5 list-disc pl-6">
              {items}
            </ul>
          ) : (
            <ol key={index} className="mb-3.5 list-decimal pl-6">
              {items}
            </ol>
          );
        })}
      </div>
    );
  if (mode === "chat")
    return (
      <div className="message-text">
        <BoldText text={message} mode={mode} />
      </div>
    );
  const blocks: { type: "text" | "table"; lines: string[] }[] = [];
  for (const line of message.split("\n")) {
    const type = line.includes(" | ") ? "table" : "text";
    const last = blocks.at(-1);
    if (last?.type === type) last.lines.push(line);
    else blocks.push({ type, lines: [line] });
  }
  return (
    <div className="message-email">
      {blocks.map((block, index) =>
        block.type === "text" ? (
          <div key={index} className="message-text">
            <BoldText text={block.lines.join("\n")} mode={mode} />
          </div>
        ) : (
          <table className="message-table" key={index}>
            <thead>
              <tr>
                {block.lines[0]?.split("|").map((cell, i) => (
                  <th key={i}>
                    <BoldText text={cell.trim()} mode={mode} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.lines.slice(1).map((line, i) => (
                <tr key={i}>
                  {line.split("|").map((cell, j) => (
                    <td key={j}>
                      <BoldText text={cell.trim()} mode={mode} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        ),
      )}
    </div>
  );
}

export function MessageWorkspace({ tab }: { tab: MessageTab }) {
  const [client, setClient] = useState("");
  const [draft, setDraft] = useState("");
  const [meetingTopic, setMeetingTopic] = useState("");
  const [original, setOriginal] = useState("");
  const [followup, setFollowup] = useState<MessageInput["followup"]>("");
  const [mode, setMode] = useState<MessageMode>("email");
  const [outputMode, setOutputMode] = useState<MessageMode>("email");
  const [message, setMessage] = useState("");
  const [approved, setApproved] = useState(false);
  const [revising, setRevising] = useState(false);
  const [instructions, setInstructions] = useState("");
  const [busy, setBusy] = useState(false);
  const enhance = useServerFn(enhanceMessage);
  const content = tabContent[tab];

  async function generate(revision = false) {
    if (busy || !canGenerate(client, draft, tab, meetingTopic) || (revision && !instructions.trim())) return;
    setBusy(true);
    try {
      const result = await enhance({
        data: {
          tab,
          mode: revision ? outputMode : mode,
          client,
          ...(tab === "minutes" ? { meetingTopic } : {}),
          draft,
          original,
          followup,
          current: revision ? message : "",
          instructions: revision ? instructions : "",
        },
      });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      setMessage(result.message);
      setOutputMode(revision ? outputMode : mode);
      setApproved(false);
      setRevising(false);
      setInstructions("");
    } catch {
      toast.error(
        "Your message couldn’t be generated. Your draft is still here; please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    const copyText = outputMode === "email" ? plainMessage(message, "email") : message;
    try {
      if (
        outputMode === "email" &&
        typeof ClipboardItem !== "undefined" &&
        navigator.clipboard?.write
      ) {
        try {
          await navigator.clipboard.write([
            new ClipboardItem({
              "text/html": new Blob([emailHtml(message, tab)], { type: "text/html" }),
              "text/plain": new Blob([copyText], { type: "text/plain" }),
            }),
          ]);
        } catch {
          await navigator.clipboard.writeText(copyText);
        }
      } else {
        await navigator.clipboard.writeText(copyText);
      }
      toast.success("Copied!");
    } catch {
      toast.error("Couldn’t copy the message. Please select and copy the text.");
    }
  }

  return (
    <div className="workspace" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
      <section className="workspace-card">
        <div className="card-heading">
          <span className="heading-icon">
            <PencilLine />
          </span>
          <h2>Draft message</h2>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void generate();
          }}
        >
          <div className="name-fields">
            <label className="field">
              <span className="field-label">
                Client Name <span className="required">*</span>
              </span>
              <input
                required
                maxLength={200}
                value={client}
                onChange={(e) => setClient(e.target.value)}
                placeholder="e.g. Maria Santos"
                disabled={busy}
              />
            </label>
          </div>
          {tab === "concerns" && (
            <label className="field">
              <span className="field-label">
                Client’s original message <span className="optional">optional</span>
              </span>
              <textarea
                className="original-area"
                maxLength={30000}
                value={original}
                onChange={(e) => setOriginal(e.target.value)}
                placeholder="Paste the client’s message for context…"
                disabled={busy}
              />
            </label>
          )}
          {tab === "followups" && (
            <label className="field">
              <span className="field-label">
                Follow-up number <span className="optional">optional</span>
              </span>
              <select
                value={followup}
                disabled={busy}
                onChange={(e) => {
                  const value = e.target.value;
                  if (
                    value === "" ||
                    value === "1st" ||
                    value === "2nd" ||
                    value === "3rd" ||
                    value === "Final"
                  )
                    setFollowup(value);
                }}
              >
                <option value="">Select follow-up number</option>
                {["1st", "2nd", "3rd", "Final"].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          )}
          {tab === "minutes" && (
            <label className="field">
              <span className="field-label">
                Meeting Topic Name <span className="required">*</span>
              </span>
              <input
                required
                maxLength={200}
                value={meetingTopic}
                onChange={(e) => setMeetingTopic(e.target.value)}
                placeholder="e.g., Payroll Parallel Run"
                disabled={busy}
              />
            </label>
          )}
          <label className="field">
            <span className="field-label">
              {content.draftLabel} <span className="required">*</span>
            </span>
            <textarea
              required
              maxLength={30000}
              className="draft-area"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={content.placeholder}
              disabled={busy}
            />
          </label>
          <div className="field">
            <span className="field-label">Message format</span>
            <div className="mode-control" role="group" aria-label="Message format">
              <Button
                type="button"
                variant="ghost"
                className="mode"
                aria-pressed={mode === "email"}
                disabled={busy}
                onClick={() => setMode("email")}
              >
                <Mail />
                Email
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="mode"
                aria-pressed={mode === "chat"}
                disabled={busy}
                onClick={() => setMode("chat")}
              >
                <MessageSquare />
                Chat
              </Button>
            </div>
          </div>
          <Button
            type="submit"
            className="generate-button"
            disabled={!canGenerate(client, draft, tab, meetingTopic) || busy}
          >
            {busy && !revising ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
            {busy && !revising ? "Generating…" : "Generate Message"}
          </Button>
        </form>
      </section>
      <section className="workspace-card output-card" aria-label="Generated message">
        <div className="card-heading output-heading">
          <div className="output-heading-left">
            <span className="heading-icon">
              <FileText />
            </span>
            <h2>Your message</h2>
          </div>
          {approved ? (
            <span className="approved-badge">Approved ✓</span>
          ) : (
            <span className="format-badge">
              {message
                ? outputMode === "email"
                  ? "Email"
                  : "Chat"
                : mode === "email"
                  ? "Email"
                  : "Chat"}
            </span>
          )}
        </div>
        <div
          className={`output-body ${message ? "" : "empty-output"}`}
          aria-live="polite"
          aria-busy={busy}
        >
          {message ? (
            <MessageOutput message={message} mode={outputMode} tab={tab} />
          ) : (
            <>
              <span className="empty-icon">
                {busy ? <LoaderCircle className="animate-spin" /> : <WandSparkles />}
              </span>
              <p className="empty-title">
                {busy ? "A little clarity, on its way." : "The right words, ready soon."}
              </p>
              <p>{busy ? "Preparing your message…" : "Your generated message will appear here."}</p>
            </>
          )}
        </div>
        <div className="output-actions">
          <Button variant="secondary" disabled={!message || busy} onClick={() => void copy()}>
            <Copy />
            Copy
          </Button>
          <Button
            variant="outline"
            disabled={!message || busy || approved}
            onClick={() => setApproved(true)}
          >
            <Check />
            Approve
          </Button>
          <Button
            variant="outline"
            disabled={!message || busy}
            onClick={() => setRevising(!revising)}
          >
            <PencilLine />
            Revise
          </Button>
        </div>
        {revising && (
          <div className="revision-panel">
            <label className="field">
              <span className="field-label">Revision instructions</span>
              <textarea
                maxLength={10000}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="e.g. Make it more concise and keep the same details…"
                disabled={busy}
              />
            </label>
            <div className="revision-actions">
              <Button variant="ghost" disabled={busy} onClick={() => setRevising(false)}>
                Cancel
              </Button>
              <Button disabled={busy || !instructions.trim()} onClick={() => void generate(true)}>
                {busy ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
                {busy ? "Revising…" : "Revise Message"}
              </Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
