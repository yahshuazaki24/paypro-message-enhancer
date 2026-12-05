import { describe, expect, it } from "vitest";
import {
  canDownloadGuide, canGenerateGuide, combineSource, documentInputSchema, finalizeGuide,
  guideEyebrow, guideInline, guideSchema, hasConfirm, parseGuideJson, securityNote,
  supportDetailRows, type DocumentInput,
} from "@/lib/guide-rules";

const input: DocumentInput = {
  tab: "documentation", title: "Sign-In Help Guide", product: "YAHSHUA One Payroll",
  docType: "Troubleshooting Guide", audience: "Both", notes: "", source: "Click Sign In.",
  current: "", instructions: "",
};
const guide = guideSchema.parse({
  title: "Sign-In Help Guide",
  parts: [{ label: "", title: "Sign-in", sections: [{ title: "Sign in", steps: ['Click **"Sign In"**.'] }] }],
});

describe("Documentation rules", () => {
  it("requires a guide title", () => {
    expect(canGenerateGuide(" ", "file text", "")).toBe(false);
    expect(documentInputSchema.safeParse({ ...input, title: " " }).success).toBe(false);
  });
  it("requires readable file text or pasted text", () => {
    expect(canGenerateGuide(input.title, "", " ")).toBe(false);
    expect(canGenerateGuide(input.title, "file text", "")).toBe(true);
    expect(canGenerateGuide(input.title, "", "pasted text")).toBe(true);
    expect(documentInputSchema.safeParse({ ...input, source: " " }).success).toBe(false);
  });
  it("uses file text and pasted text together without discarding either", () => {
    expect(combineSource(" Click Sign In. ", "Wait 30 minutes.")).toBe("Click Sign In.\n\nWait 30 minutes.");
  });
  it("allows PDF printing only after approval", () => {
    expect(canDownloadGuide(guide, false)).toBe(false);
    expect(canDownloadGuide(guide, true)).toBe(true);
    expect(canDownloadGuide(null, true)).toBe(false);
  });
  it("blocks printing for unresolved confirmation text anywhere in the guide", () => {
    const pending = { ...guide, subtitle: "Wait [CONFIRM: lock duration]." };
    expect(hasConfirm(pending)).toBe(true);
    expect(canDownloadGuide(pending, true)).toBe(false);
    const pendingTable = guideSchema.parse({ ...guide, parts: [{ ...guide.parts[0], sections: [
      { title: "Status", table: { headers: ["Duration"], rows: [["[CONFIRM: time]"]] } },
    ] }] });
    expect(canDownloadGuide(pendingTable, true)).toBe(false);
    expect(canDownloadGuide({ ...guide, needs_confirmation: ["[CONFIRM: owner]"] }, true)).toBe(false);
  });
  it("produces the product-specific HELP GUIDE or USER MANUAL eyebrow", () => {
    expect(guideEyebrow(input.product, "Troubleshooting Guide")).toBe("YAHSHUA One Payroll · HELP GUIDE");
    expect(guideEyebrow(input.product, "User Manual")).toBe("YAHSHUA One Payroll · USER MANUAL");
  });
  it("does not include quick help for fewer than three distinct problems", () => {
    const quickHelp = [{ see: "Locked", tryFirst: "Wait", goTo: "A1" }, { see: "Forgot password", tryFirst: "Reset", goTo: "A2" }];
    expect(finalizeGuide({ ...guide, quickHelp }, input).quickHelp).toEqual([]);
    expect(finalizeGuide({ ...guide, quickHelp: [...quickHelp, { see: "No Account", tryFirst: "Invite", goTo: "A3" }] }, input).quickHelp).toHaveLength(3);
  });
  it("safely parses JSON and rejects malformed or empty guide responses", () => {
    expect(parseGuideJson("not JSON")).toBe(null);
    expect(parseGuideJson("{oops" )).toBe(null);
    expect(parseGuideJson("{}")).toBe(null);
    expect(parseGuideJson(JSON.stringify(guide))).toEqual(guide);
    expect(parseGuideJson("```json\n" + JSON.stringify(guide) + "\n```")).toEqual(guide);
  });
  it("keeps quoted UI text, menu paths and numerical facts intact in inline formatting", () => {
    expect(guideInline('Click **"Administration › Users & Access"**. Wait 30 minutes.')).toEqual([
      { text: "Click ", kind: "plain" }, { text: '"Administration › Users & Access"', kind: "bold" },
      { text: ". Wait 30 minutes.", kind: "plain" },
    ]);
    expect(guideInline("[CONFIRM: timing]")).toEqual([{ text: "[CONFIRM: timing]", kind: "confirm" }]);
  });
  it("includes the sample's support detail labels and security warning", () => {
    expect(supportDetailRows).toContain("Email used to sign in");
    expect(supportDetailRows).toContain("Status on Portal Access › Account claims (HR)");
    expect(securityNote).toBe("For your security, never share your password or claim link with anyone.");
  });
});
