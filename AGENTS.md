<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## App architecture
- Keep message drafts and approval state in React memory only; this app intentionally has no user accounts or persisted messages.
- Use one shared message workspace for all three tabs; each tab retains its state during switching.
- Route AI generation and revision through one public POST TanStack server function with validated inputs; this is the supported edge-runtime equivalent of the requested single edge function.
- Keep deterministic message rules, mode-specific bold parsing, and safe email clipboard formatting in a browser-safe shared module so rendering and copying share testable formatting rules.
- Keep Minutes-specific list parsing shared between React rendering and rich clipboard HTML; semantic paragraphs and flat lists must stay consistent without affecting other tabs.
- Documentation uses a separate in-memory workspace and browser text extraction, but the same public AI server function and model; this keeps the existing message rules isolated.
- Use one GuideDocument renderer for preview and printing, with repeating table header/footer and a direct-body print portal; this prevents preview/print drift and hides the rest of the app when printing.
- Validate guide JSON and retry malformed responses only once; require approval and no confirmation markers before printing so unresolved guides cannot be exported.
