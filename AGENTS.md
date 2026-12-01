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

- Board data is read/written from the browser via the Cloud client under team-wide authenticated RLS; only AI generation and Telegram publishing run in server functions (`src/lib/posts.functions.ts`) — keeps secrets server-side with a simple client.
- Lead attribution uses the deep link `t.me/<bot>?start=p{postNumber}_{locale}` (helpers in `src/lib/format.ts`); the bot webhook at `/api/public/telegram/webhook` creates leads from it.
- Data access is gated by membership in a team member list checked by a database function, not by being signed in — new sign-ups get no data until added.
- Await browser session restoration in the root beforeLoad without changing the managed authenticated gate; asynchronous preview storage must hydrate before child navigation.
- Property and review galleries share PhotoGallery and use every linked object photo; no independent post-media state is needed.
- Telegram publishes linked object photos through the tested sendPublication helper using multipart downloads; albums keep full text and tracking buttons in a following message because Telegram albums cannot carry inline keyboards.
- Authenticated pages share WorkspaceShell and WorkspacePage with section-specific route leaves; reuse existing browser/RLS workflows without schema changes during the shell transition.
- Imported developer resources use CDN asset pointers alongside existing private storage paths; resolve only the app's asset prefix server-side to avoid arbitrary remote downloads.
- Import source inventories retain unassigned regional media until a team member links them to a project; prices and availability must retain source dates and never be inferred from promotional ranges.
- Content routes use a shared ContentWorkspace and PostEditor; team-scoped database transactions save both languages and validate approval/scheduling atomically, and Telegram delivery requires an approved scheduled post to prevent bypassing human review.
- Keep the managed public connection settings available to published builds; repair managed bindings through Lovable and never put private credentials in repository files.
- WhatsApp Cloud API: webhook at /api/public/whatsapp/webhook (Meta HMAC verified), admin-only send via whatsappSend server fn; whatsapp_* tables readable only by team admins — server routes replace edge functions on this stack.
- WhatsApp dialogs read existing tables under admin RLS; text replies use the existing authenticated send function with server-side window/opt-out checks and store request text alongside the send response, avoiding a separate chat schema.
