import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { BookOpen, ClipboardList, Mail, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MessageWorkspace } from "@/components/message-workspace";
import { DocumentationWorkspace } from "@/components/documentation-workspace";
import type { MessageTab } from "@/lib/message-rules";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "PayPro Message Enhancer and Standard Document Generator" },
      {
        name: "description",
        content:
          "Enhance payroll client emails, follow-ups, and meeting action items with professional, warm messages.",
      },
      { property: "og:title", content: "PayPro Message Enhancer and Standard Document Generator" },
      {
        property: "og:description",
        content: "Thoughtful emails, follow-ups, and meeting notes for payroll consultants.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});
const tabs = [
  { id: "concerns", label: "Email Concerns", icon: Mail },
  { id: "followups", label: "Email Follow-Ups", icon: Send },
  { id: "minutes", label: "Minutes & Action Items", icon: ClipboardList },
  { id: "documentation", label: "Documentation", icon: BookOpen },
] as const;

function Index() {
  const [tab, setTab] = useState<MessageTab | "documentation">("concerns");
  return (
    <main className="app-shell">
      <header className="page-header">
        <div className="brand-eyebrow">PAYPRO · CLIENT COMMUNICATIONS</div>
        <h1>PayPro Message Enhancer and Standard Document Generator</h1>
        <p>Clear, thoughtful messages. The same facts, a better way to say them.</p>
      </header>
      <nav className="tab-bar" role="tablist" aria-label="Message type">
        {tabs.map(({ id, label, icon: Icon }, index) => (
          <Button
            key={id}
            variant="ghost"
            className="tab"
            role="tab"
            id={`tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                e.preventDefault();
                const next = tabs[(index + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
                if (next) {
                  setTab(next.id);
                  document.getElementById(`tab-${next.id}`)?.focus();
                }
              }
            }}
          >
            <Icon />
            {label}
          </Button>
        ))}
      </nav>
      {tabs.map(({ id }) => (
        <div key={id} hidden={id !== tab}>
          {id === "documentation" ? <DocumentationWorkspace /> : <MessageWorkspace tab={id} />}
        </div>
      ))}
      <footer className="footer">PayPro Message Enhancer</footer>
    </main>
  );
}
