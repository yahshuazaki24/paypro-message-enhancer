import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useServerFn } from "@tanstack/react-start";
import {
  BookOpen,
  Check,
  Download,
  Eye,
  FileUp,
  LoaderCircle,
  PencilLine,
  Sparkles,
  WandSparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { GuideDocument } from "@/components/guide-document";
import { enhanceMessage } from "@/lib/messages.functions";
import { extractFileText, ScannedFileError } from "@/lib/document-extract";
import {
  canDownloadGuide,
  canGenerateGuide,
  combineSource,
  defaultProduct,
  documentAudiences,
  documentTypes,
  guideSummary,
  hasConfirm,
  type DocumentInput,
  type Guide,
} from "@/lib/guide-rules";

const confirmNote = "Resolve all [CONFIRM] items first, use Revise";

export function DocumentationWorkspace() {
  const [title, setTitle] = useState("");
  const [product, setProduct] = useState(defaultProduct);
  const [docType, setDocType] = useState<DocumentInput["docType"]>("Troubleshooting Guide");
  const [audience, setAudience] = useState<DocumentInput["audience"]>("Both");
  const [notes, setNotes] = useState("");
  const [pasted, setPasted] = useState("");
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [reading, setReading] = useState(false);
  const [guide, setGuide] = useState<Guide | null>(null);
  const [approved, setApproved] = useState(false);
  const [revising, setRevising] = useState(false);
  const [instructions, setInstructions] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const [mounted, setMounted] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const revisionInput = useRef<HTMLTextAreaElement>(null);
  const enhance = useServerFn(enhanceMessage);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!revising) return;
    const frame = window.requestAnimationFrame(() => {
      const input = revisionInput.current;
      input?.focus({ preventScroll: true });
      input?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [revising]);

  const ready = canGenerateGuide(title, file?.text ?? "", pasted);
  const canDownload = canDownloadGuide(guide, approved);
  const confirmsLeft = guide ? hasConfirm(guide) : false;

  async function onFile(selected: File | undefined) {
    if (!selected) return;
    const name = selected.name.toLowerCase();
    if (!name.endsWith(".docx") && !name.endsWith(".pdf")) {
      toast.error("Please upload a .docx or .pdf file.");
      return;
    }
    setReading(true);
    try {
      setFile({ name: selected.name, text: await extractFileText(selected) });
    } catch (error) {
      setFile(null);
      toast.error(
        error instanceof ScannedFileError
          ? "Scanned file. Please paste the text instead."
          : "Couldn’t read this file. Please paste the text instead.",
      );
    } finally {
      setReading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function generate(revision = false) {
    if (busy || !ready || (revision && (!guide || !instructions.trim()))) return;
    setBusy(true);
    try {
      const result = await enhance({
        data: {
          tab: "documentation",
          title,
          product: product.trim() || defaultProduct,
          docType,
          audience,
          notes,
          source: combineSource(file?.text ?? "", pasted),
          current: revision && guide ? JSON.stringify(guide) : "",
          instructions: revision ? instructions : "",
        },
      });
      if (result.error || !result.guide) {
        toast.error(result.error || "The guide couldn’t be generated. Please try again.");
        return;
      }
      setGuide(result.guide);
      setApproved(false);
      setRevising(false);
      setInstructions("");
    } catch {
      toast.error("The guide couldn’t be generated. Your inputs are still here; please try again.");
    } finally {
      setBusy(false);
    }
  }

  function download() {
    if (!canDownload) return;
    toast("Choose 'Save as PDF', and turn OFF 'Headers and footers'.");
    const titles = [...document.querySelectorAll("title")];
    const previous = titles.map((element) => element.textContent);
    const restore = () => {
      titles.forEach((element, index) => { element.textContent = previous[index] ?? ""; });
      window.removeEventListener("afterprint", restore);
    };
    window.addEventListener("afterprint", restore);
    window.setTimeout(() => {
      const filename = guide?.title ?? title.trim();
      titles.forEach((element) => { element.textContent = filename; });
      document.title = filename;
      window.print();
    }, 600);
  }

  const approveButton = (
    <Button variant="outline" disabled={!guide || busy || approved} onClick={() => setApproved(true)}>
      <Check />
      Approve
    </Button>
  );
  const downloadButton = (
    <Button disabled={!canDownload || busy} onClick={download}>
      <Download />
      Download PDF
    </Button>
  );

  return (
    <div
      className="workspace"
      role="tabpanel"
      id="panel-documentation"
      aria-labelledby="tab-documentation"
    >
      <section className="workspace-card">
        <div className="card-heading">
          <span className="heading-icon">
            <PencilLine />
          </span>
          <h2>Guide details</h2>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void generate();
          }}
        >
          <label className="field">
            <span className="field-label">
              Guide Title <span className="required">*</span>
            </span>
            <input
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. YAHSHUA One Sign-In Help Guide"
              disabled={busy}
            />
          </label>
          <label className="field">
            <span className="field-label">Product/Module</span>
            <input
              maxLength={200}
              value={product}
              onChange={(e) => setProduct(e.target.value)}
              disabled={busy}
            />
          </label>
          <div className="doc-select-fields">
            <label className="field">
              <span className="field-label">Document Type</span>
              <select
                value={docType}
                disabled={busy}
                onChange={(e) => {
                  const v = documentTypes.find((t) => t === e.target.value);
                  if (v) setDocType(v);
                }}
              >
                {documentTypes.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Audience</span>
              <select
                value={audience}
                disabled={busy}
                onChange={(e) => {
                  const v = documentAudiences.find((t) => t === e.target.value);
                  if (v) setAudience(v);
                }}
              >
                {documentAudiences.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="field">
            <span className="field-label">
              Cyrus AI output <span className="required">*</span>
            </span>
            <div className="doc-upload">
              <input
                ref={fileInput}
                type="file"
                className="sr-only"
                id="doc-file"
                aria-label="Upload .docx or .pdf"
                accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(e) => void onFile(e.target.files?.[0])}
                disabled={busy || reading}
              />
              <Button
                type="button"
                variant="secondary"
                disabled={busy || reading}
                onClick={() => fileInput.current?.click()}
              >
                {reading ? <LoaderCircle className="animate-spin" /> : <FileUp />}
                {reading ? "Reading file…" : "Upload .docx or .pdf"}
              </Button>
              {file && (
                <span className="doc-file-chip">
                  {file.name}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Remove file"
                    onClick={() => setFile(null)}
                    disabled={busy}
                  >
                    <X />
                  </Button>
                </span>
              )}
            </div>
            <p className="doc-hint">Images and screenshots in files are not read.</p>
            <textarea
              aria-label="Paste or type the source text"
              maxLength={150000}
              className="draft-area doc-source"
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              placeholder="Paste or type the Cyrus AI output here…"
              disabled={busy}
            />
          </div>
          <label className="field">
            <span className="field-label">
              Corrections or extra notes <span className="optional">optional</span>
            </span>
            <textarea
              className="original-area"
              maxLength={10000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="These override the source…"
              disabled={busy}
            />
          </label>
          <Button type="submit" className="generate-button" disabled={!ready || busy || reading}>
            {busy && !revising ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
            {busy && !revising ? "Generating…" : "Generate Guide"}
          </Button>
        </form>
      </section>
      <section className="workspace-card output-card" aria-label="Generated guide">
        <div className="card-heading output-heading">
          <div className="output-heading-left">
            <span className="heading-icon">
              <BookOpen />
            </span>
            <h2>Your guide</h2>
          </div>
          {approved ? (
            <span className="approved-badge">Approved ✓</span>
          ) : (
            <span className="format-badge">PDF</span>
          )}
        </div>
        {!guide ? (
          <div className="output-body empty-output" aria-live="polite" aria-busy={busy}>
            <span className="empty-icon">
              {busy ? <LoaderCircle className="animate-spin" /> : <WandSparkles />}
            </span>
            <p className="empty-title">
              {busy ? "A little clarity, on its way." : "The right words, ready soon."}
            </p>
            <p>{busy ? "Building your guide…" : "Your generated guide will appear here."}</p>
          </div>
        ) : (
          <div className="doc-output" aria-live="polite" aria-busy={busy}>
            <details className="doc-panel">
              <summary>Needs your confirmation ({guide.needs_confirmation.length})</summary>
              {guide.needs_confirmation.length ? (
                <ul>
                  {guide.needs_confirmation.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p>Nothing to confirm.</p>
              )}
            </details>
            <details className="doc-panel">
              <summary>Not included from your source ({guide.omitted.length})</summary>
              {guide.omitted.length ? (
                <ul>
                  {guide.omitted.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p>Everything from your source was used.</p>
              )}
            </details>
            <div className="doc-result">
              <div className="doc-result-title">{guide.title}</div>
              <div className="doc-result-summary">{guideSummary(guide)}</div>
              <div className="output-actions doc-actions">
                <Button variant="secondary" disabled={busy} onClick={() => setPreview(true)}>
                  <Eye />
                  Preview
                </Button>
                <Button variant="outline" disabled={busy} onClick={() => setRevising(!revising)}>
                  <PencilLine />
                  Revise
                </Button>
                {approveButton}
                {downloadButton}
              </div>
              {confirmsLeft && <p className="doc-warning">{confirmNote}</p>}
            </div>
          </div>
        )}
        {revising && guide && (
          <div className="revision-panel">
            <label className="field">
              <span className="field-label">Revision instructions</span>
              <textarea
                ref={revisionInput}
                maxLength={10000}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="e.g. The lock lasts 30 minutes; remove the [CONFIRM] about it…"
                disabled={busy}
              />
            </label>
            <div className="revision-actions">
              <Button variant="ghost" disabled={busy} onClick={() => setRevising(false)}>
                Cancel
              </Button>
              <Button disabled={busy || !instructions.trim()} onClick={() => void generate(true)}>
                {busy ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
                {busy ? "Revising…" : "Submit revision"}
              </Button>
            </div>
          </div>
        )}
      </section>
      {guide && (
        <Dialog open={preview} onOpenChange={setPreview}>
          <DialogContent className="guide-preview flex h-[100dvh] w-screen max-w-none flex-col gap-0 rounded-none border-0 p-0 sm:max-w-none sm:rounded-none">
            <div className="guide-preview-bar">
              <div className="min-w-0">
                <DialogTitle className="truncate">{guide.title}</DialogTitle>
                <DialogDescription>
                  Final page breaks are shown in the print window when you download.
                </DialogDescription>
              </div>
              <div className="guide-preview-actions">
                {approveButton}
                {downloadButton}
                <Button variant="ghost" onClick={() => setPreview(false)}>
                  Close
                </Button>
              </div>
            </div>
            {confirmsLeft && <p className="doc-warning guide-preview-warning">{confirmNote}</p>}
            <div className="guide-preview-scroll">
              <div className="guide-paper">
                <GuideDocument guide={guide} />
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
      {mounted &&
        guide &&
        createPortal(
          <div className="guide-print-root">
            <GuideDocument guide={guide} />
          </div>,
          document.body,
        )}
    </div>
  );
}
