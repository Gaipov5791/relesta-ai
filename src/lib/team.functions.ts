import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertMember(ctx: { supabase: any; userId: string }) {
  const { data } = await ctx.supabase.rpc("is_team_member", { _user_id: ctx.userId });
  if (!data) throw new Error("forbidden");
}

async function allUsers() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const users: { id: string; email: string; created_at: string; last_sign_in_at: string | null }[] = [];
  for (let page = 1; page < 50; page++) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error(error.message);
    for (const u of data.users) users.push({ id: u.id, email: u.email ?? "", created_at: u.created_at, last_sign_in_at: u.last_sign_in_at ?? null });
    if (data.users.length < 200) break;
  }
  return { supabaseAdmin, users };
}

export const listTeam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertMember(context);
    const { supabaseAdmin, users } = await allUsers();
    const { data: rows } = await supabaseAdmin.from("team_members").select("user_id, created_at");
    const since = new Map((rows ?? []).map((r) => [r.user_id, r.created_at]));
    return {
      me: context.userId,
      users: users.map((u) => ({ ...u, member: since.has(u.id), member_since: since.get(u.id) ?? null })),
    };
  });

export const grantAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ email: z.string().trim().email().max(255) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertMember(context);
    const { supabaseAdmin, users } = await allUsers();
    const u = users.find((x) => x.email.toLowerCase() === data.email.toLowerCase());
    if (!u) return { ok: false as const, reason: "not_found" as const };
    const { error } = await supabaseAdmin.from("team_members").upsert({ user_id: u.id }, { onConflict: "user_id" });
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const revokeAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertMember(context);
    if (data.userId === context.userId) return { ok: false as const, reason: "self" as const };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("team_members").delete().eq("user_id", data.userId);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });
