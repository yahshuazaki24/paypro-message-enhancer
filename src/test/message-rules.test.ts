import { describe, expect, it } from "vitest";
import {
  buildSystemPrompt,
  canGenerate,
  emailHtml,
  enforceEnvelope,
  messageInputSchema,
  type MessageInput,
} from "@/lib/message-rules";
const input: MessageInput = {
  tab: "concerns",
  mode: "email",
  client: "Maria Santos",
  sender: "Zaki",
  draft: "Payroll is ₱12,500 due December 5, 2026.",
  original: "",
  followup: "",
  current: "",
  instructions: "",
};
describe("Message rules", () => {
  it("requires a client name", () => {
    expect(canGenerate(" ", input.draft)).toBe(false);
    expect(canGenerate("Maria", input.draft)).toBe(true);
  });
  it("requires draft or notes", () => {
    expect(canGenerate("Maria", " ")).toBe(false);
    expect(messageInputSchema.safeParse({ ...input, draft: "" }).success).toBe(false);
  });
  it("starts with the exact client greeting", () => {
    expect(enforceEnvelope("Payroll is ready.", "Maria Santos", "").split("\n")[0]).toBe(
      "YAHSHUA day, Maria Santos,",
    );
  });
  it("ends with the exact sign-off without a sender", () => {
    expect(
      enforceEnvelope("Payroll is ready.", "Maria", "").endsWith("Thank you and GOD bless!"),
    ).toBe(true);
  });
  it("puts the sender on the next line and removes repeated closing", () => {
    expect(
      enforceEnvelope(
        "YAHSHUA day, Maria,\n\nReady.\n\nThank you and GOD bless!\nZaki",
        "Maria",
        "Zaki",
      ),
    ).toBe("YAHSHUA day, Maria,\n\nReady.\n\nThank you and GOD bless!\nZaki");
  });
  it("preserves concrete amounts and dates in envelope formatting", () => {
    expect(enforceEnvelope(input.draft, input.client, input.sender)).toContain(
      "₱12,500 due December 5, 2026.",
    );
  });
  it("instructs AI not to invent or remove facts", () => {
    expect(buildSystemPrompt(input)).toContain(
      "NEVER invent, change, or remove facts, names, dates, amounts, deadlines, or commitments",
    );
  });
  it("requests missing date placeholders", () => {
    expect(buildSystemPrompt(input)).toContain("[DATE]");
  });
  it("requires chat plain text without tables", () => {
    expect(buildSystemPrompt({ ...input, mode: "chat" })).toContain(
      "Chat mode: shorter plain text only; no markdown emphasis symbols and no tables",
    );
  });
  it("requests minutes tasks with people and deadlines", () => {
    expect(buildSystemPrompt({ ...input, tab: "minutes" })).toContain(
      "Task | Person Responsible | Deadline",
    );
  });
  it("includes the selected Final follow-up", () => {
    expect(buildSystemPrompt({ ...input, tab: "followups", followup: "Final" })).toContain(
      "follow-up (Final)",
    );
  });
  it("copies email with Verdana and escapes untrusted content", () => {
    const html = emailHtml("<script>alert(1)</script>");
    expect(html).toContain("font-family:Verdana,Geneva,sans-serif");
    expect(html).not.toContain("<script>");
  });
});
