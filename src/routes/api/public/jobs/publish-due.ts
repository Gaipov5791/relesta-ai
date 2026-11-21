import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

export const Route = createFileRoute("/api/public/jobs/publish-due")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { publishPost, telegramConfigured } = await import("@/lib/telegram.server");
        if (!telegramConfigured()) return Response.json({ skipped: "telegram_not_connected" });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: due } = await supabaseAdmin
          .from("posts")
          .select("id")
          .eq("status", "scheduled")
          .lte("scheduled_at", new Date().toISOString())
          .limit(20);
        const results = [];
        for (const p of due ?? []) {
          try {
            await publishPost(supabaseAdmin, p.id);
            results.push({ id: p.id, ok: true });
          } catch (e) {
            console.error("publish failed", p.id, e);
            results.push({ id: p.id, ok: false });
          }
        }
        return Response.json({ published: results });
      },
    },
  },
});
