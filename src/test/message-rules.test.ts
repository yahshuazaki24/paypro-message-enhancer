import { describe, expect, it } from "vitest";
import {
  boldParts,
  buildSystemPrompt,
  canGenerate,
  emailHtml,
  enforceEnvelope,
  messageInputSchema,
  minutesBlocks,
  plainMessage,
  warmClosing,
  type MessageInput,
} from "@/lib/message-rules";
const input: MessageInput = {
  tab: "concerns",
  mode: "email",
  client: "Maria Santos",
  meetingTopic: "Payroll Parallel Run",
  draft: "Payroll is ₱12,500 due December 5, 2026.",
  original: "",
  current: "",
  instructions: "",
};
describe("Message rules", () => {
  it("requires a filled meeting topic only for Minutes generation", () => {
    expect(canGenerate(input.client, input.draft, "minutes", "")).toBe(false);
    expect(canGenerate(input.client, input.draft, "minutes", "   ")).toBe(false);
    expect(canGenerate(input.client, input.draft, "minutes", input.meetingTopic)).toBe(true);
    expect(messageInputSchema.safeParse({ ...input, tab: "minutes", meetingTopic: " " }).success).toBe(false);
    expect(messageInputSchema.safeParse({ ...input, tab: "minutes", meetingTopic: undefined }).success).toBe(false);
    expect(messageInputSchema.safeParse({ ...input, tab: "minutes" }).success).toBe(true);
    for (const tab of ["concerns", "followups"] as const) {
      expect(canGenerate(input.client, input.draft, tab)).toBe(true);
      expect(messageInputSchema.safeParse({ ...input, tab, meetingTopic: "" }).success).toBe(true);
    }
  });
  for (const mode of ["email", "chat"] as const) {
    it(`preserves the exact Minutes topic in its own paragraph in ${mode} output and copying`, () => {
      const topic = "PayPro Payroll Parallel Run & Q4 Review";
      const thankYou = `Thank you for your time to meet with us today for our ${topic}.`;
      const output = enforceEnvelope(
        `YAHSHUA day, Maria Santos!\n\n${thankYou}\n\nHere's our discussion summary:\n\n**Payroll**\n- Review **December 5, 2026**.\n\n**Action Items**\n1. Review payroll - Ana - TBD`,
        input.client, "minutes", mode, topic,
      );
      expect(output.startsWith(`YAHSHUA day, Maria Santos!\n\n${thankYou}\n\nHere's our discussion summary:\n\n`)).toBe(true);
      expect(output.split(thankYou)).toHaveLength(2);
      expect(plainMessage(output, mode)).toContain(`\n\n${thankYou}\n\n`);
      expect(output.endsWith(`${warmClosing}\n\nThank you and GOD bless!`)).toBe(true);
      expect(minutesBlocks(output).slice(0, 3).map((block) => block.lines)).toEqual([
        ["YAHSHUA day, Maria Santos!"], [thankYou], ["Here's our discussion summary:"],
      ]);
      if (mode === "email") {
        expect(emailHtml(output, "minutes")).toContain(`>Thank you for your time to meet with us today for our PayPro Payroll Parallel Run &amp; Q4 Review.</p>`);
      } else {
        expect(output).toContain("*Action Items*");
        expect(output).not.toContain("**");
      }
    });
  }
  it("does not add a meeting thank-you paragraph to the other tabs", () => {
    for (const tab of ["concerns", "followups"] as const)
      expect(enforceEnvelope("Ready.", input.client, tab, "email", input.meetingTopic)).not.toContain("Thank you for your time to meet");
  });
  it("requests 3-6 consolidated topics with 1-4 flat bullets", () => {
    const prompt = buildSystemPrompt({ ...input, tab: "minutes" });
    expect(prompt).toContain("3-6 topics");
    expect(prompt).toContain("1-4 short bullets");
    expect(prompt).toContain("Merge duplicate or related points");
    expect(prompt).toContain("no nested or indented bullets");
  });
  it("requires TBD for absent action owners and deadlines", () => {
    const prompt = buildSystemPrompt({ ...input, tab: "minutes" });
    expect(prompt).toContain('write "TBD" in that slot');
    expect(prompt).toContain('Do NOT use "[PERSON]" or "[DEADLINE]" here');
  });
  it("groups flat numbered actions without changing their facts", () => {
    const blocks = minutesBlocks(
      "1. Send attendance - Ana - December 5, 2026\n2. Approve PHP 12500 - TBD - TBD",
    );
    expect(blocks).toEqual([
      {
        type: "numbered",
        lines: ["Send attendance - Ana - December 5, 2026", "Approve PHP 12500 - TBD - TBD"],
      },
    ]);
  });
  it("copies Minutes as semantic paragraphs, flat lists and bold without tables", () => {
    const html = emailHtml(
      "YAHSHUA day, Maria!\n\nHere's our discussion summary:\n\n**Payroll**\n- Amount is **PHP 12500**.\n\n**Action Items**\n1. Approve payroll - Ana - **December 5, 2026**",
      "minutes",
    );
    expect(html).toContain("<p ");
    expect(html).toContain("<ul ");
    expect(html).toContain("<ol ");
    expect(html).toContain("<strong>PHP 12500</strong>");
    expect(html).not.toContain("<table");
  });
  it("requires a client name", () => {
    expect(canGenerate(" ", input.draft)).toBe(false);
    expect(canGenerate("Maria", input.draft)).toBe(true);
  });
  it("requires draft or notes", () => {
    expect(canGenerate("Maria", " ")).toBe(false);
    expect(messageInputSchema.safeParse({ ...input, draft: "" }).success).toBe(false);
  });
  it("removes the old name field from accepted input", () => {
    expect(messageInputSchema.parse({ ...input, sender: "Zaki" })).not.toHaveProperty("sender");
  });
  it("starts with the exact client greeting", () => {
    expect(enforceEnvelope(input.draft, input.client).split("\n")[0]).toBe(
      "YAHSHUA day, Maria Santos!",
    );
  });
  it("ends exactly with the sign-off and nothing after it", () => {
    const result = enforceEnvelope("Ready.\nThank you and GOD bless!\nZaki", "Maria");
    expect(result.endsWith("Thank you and GOD bless!")).toBe(true);
    expect(result).not.toContain("Zaki");
  });
  for (const tab of ["concerns", "followups", "minutes"] as const) {
    it(`includes the warm closing immediately before the final line for ${tab}`, () => {
      expect(
        enforceEnvelope("Ready.", "Maria", tab).endsWith(
          `${warmClosing}\n\nThank you and GOD bless!`,
        ),
      ).toBe(true);
    });
  }
  it("does not duplicate the mandated warm closing", () => {
    expect(
      enforceEnvelope(`Ready.\n${warmClosing}\nThank you and GOD bless!`, "Maria").split(
        warmClosing,
      ),
    ).toHaveLength(2);
  });
  for (const mode of ["email", "chat"] as const) {
    for (const tab of ["concerns", "followups", "minutes"] as const) {
      it(`uses the exclamation greeting in ${mode} ${tab}`, () => {
        expect(buildSystemPrompt({ ...input, mode, tab })).toContain(
          'Start exactly with "YAHSHUA day, Maria Santos!"',
        );
        expect(
          enforceEnvelope("YAHSHUA day, Maria Santos,\n\nReady.", input.client, tab, mode).split(
            "\n",
          )[0],
        ).toBe("YAHSHUA day, Maria Santos!");
      });
      it(`preserves one blank closing line in ${mode} ${tab} plain copying`, () => {
        const result = enforceEnvelope("Ready.", input.client, tab, mode);
        expect(plainMessage(result, mode)).toContain(`${warmClosing}\n\nThank you and GOD bless!`);
        expect(buildSystemPrompt({ ...input, mode, tab })).toContain("Always put one blank line");
      });
    }
  }
  it("preserves the greeting and separate closing paragraphs in rich email copying", () => {
    const html = emailHtml(enforceEnvelope("Ready.", input.client));
    expect(html).toContain("YAHSHUA day, Maria Santos!<br><br>");
    expect(html).toContain("We'll always be happy to help.<br><br>Thank you and GOD bless!");
  });
  it("preserves concrete amounts and dates", () => {
    expect(enforceEnvelope(input.draft, input.client)).toContain("₱12,500 due December 5, 2026.");
  });
  it("instructs AI not to invent or remove facts", () => {
    expect(buildSystemPrompt(input)).toContain(
      "NEVER invent, change, or remove facts, names, dates, amounts, deadlines, or commitments",
    );
  });
  it("requires placeholders for missing dates", () => {
    expect(buildSystemPrompt(input)).toContain("[DATE]");
  });
  it("requires one of the two follow-up openings", () => {
    const prompt = buildSystemPrompt({ ...input, tab: "followups" });
    expect(prompt).toContain('"A gentle reminder" or "I would like to follow through"');
    expect(enforceEnvelope("Please send the file.", "Maria", "followups").split("\n\n")[1]).toBe(
      "A gentle reminder: Please send the file.",
    );
  });
  it("preserves the selected follow-through opening", () => {
    expect(
      enforceEnvelope(
        "I would like to follow through on December payroll.",
        "Maria",
        "followups",
      ).split("\n\n")[1],
    ).toBe("I would like to follow through on December payroll.");
  });
  it("requires minutes discussion opening", () => {
    expect(enforceEnvelope("Discussed payroll.", "Maria", "minutes", "email", input.meetingTopic).split("\n\n")[2]).toBe(
      "Here's our discussion summary:",
    );
  });
  it("bolds the minutes Action Items heading", () => {
    expect(
      enforceEnvelope(
        "Here's our discussion summary\nPayroll.\nAction Items\nSend file | Ana | [DATE]",
        "Maria",
        "minutes",
      ),
    ).toContain("**Action Items**");
  });
  it("requires minutes tasks with people and deadlines", () => {
    expect(buildSystemPrompt({ ...input, tab: "minutes" })).toContain("Task - Owner - Deadline");
  });
  it("does not request or accept a follow-up number", () => {
    const prompt = buildSystemPrompt({ ...input, tab: "followups" });
    expect(prompt).not.toMatch(/\b(?:1st|2nd|3rd|Final)\b/);
    expect(messageInputSchema.parse({ ...input, tab: "followups", followup: "Final" })).not.toHaveProperty(
      "followup",
    );
  });
  it("requests selective email bold for all requested categories", () => {
    const prompt = buildSystemPrompt(input);
    expect(prompt).toContain("**double asterisks**");
    expect(prompt).toContain(
      "key words, important dates, amounts, deadlines, menu paths, and step names",
    );
    expect(prompt).toContain("Do not over-bold");
  });
  it("preserves email bold as strong with Verdana for copying", () => {
    const html = emailHtml("Due **December 5, 2026**: **₱12,500**");
    expect(html).toContain("font-family:Verdana,Geneva,sans-serif");
    expect(html).toContain("<strong>December 5, 2026</strong>");
    expect(html).toContain("<strong>₱12,500</strong>");
    expect(html).not.toContain("**");
  });
  it("keeps bold in action item table cells", () => {
    expect(emailHtml("Task | Person Responsible | Deadline\nSend | Ana | **[DATE]**")).toContain(
      "<strong>[DATE]</strong>",
    );
  });
  it("removes email asterisks from the plain text fallback", () => {
    expect(plainMessage("Due **December 5, 2026**: **₱12,500**", "email")).toBe(
      "Due December 5, 2026: ₱12,500",
    );
  });
  it("escapes untrusted content even inside bold", () => {
    const html = emailHtml("**<script>alert(1)</script>**");
    expect(html).not.toContain("<script>");
    expect(html).toContain("<strong>&lt;script&gt;");
  });
  it("uses single asterisks in chat", () => {
    const message = enforceEnvelope("Due **December 5, 2026**.", "Maria", "concerns", "chat");
    expect(message).toContain("*December 5, 2026*");
    expect(message).not.toContain("**");
    expect(boldParts("Due *December 5, 2026*.", "chat")).toContainEqual({
      text: "December 5, 2026",
      bold: true,
    });
  });
  it("keeps chat otherwise plain with no tables", () => {
    const prompt = buildSystemPrompt({ ...input, mode: "chat", tab: "minutes" });
    expect(prompt).toContain("no double asterisks, HTML, tables, or other markdown formatting");
    expect(prompt).toContain("not a table");
  });
});
