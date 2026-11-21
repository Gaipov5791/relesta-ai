import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const TYPE_BRIEF = {
  tips: "Пост-совет инвестору в зарубежную недвижимость (список из 3–5 пунктов).",
  market: "Короткий обзор рынка недвижимости в локации объекта или стране, с цифрами-ориентирами.",
  listing: "Пост-листинг объекта: цена, локация, доходность, главные преимущества, призыв узнать цену.",
} as const;

export const generatePosts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        type: z.enum(["tips", "market", "listing"]),
        objectId: z.string().uuid().nullable(),
        count: z.number().int().min(1).max(3),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const db = context.supabase;
    const { generateBilingualPost } = await import("./ai/generate.server");
    const [{ data: obj }, { data: tpl }, { data: channels }] = await Promise.all([
      data.objectId
        ? db.from("objects").select("*").eq("id", data.objectId).single()
        : Promise.resolve({ data: null }),
      db.from("templates").select("*").eq("type", data.type).eq("locale", "ru").maybeSingle(),
      db.from("channels").select("*").eq("is_active", true),
    ]);
    const cc = obj?.country_code ?? "GE";
    const channel =
      channels?.find((c) => (cc === "TH" ? c.name.includes("phuket") : c.name.includes("batumi"))) ?? channels?.[0];

    const objectInfo = obj
      ? `Объект: ${obj.title}. Страна: ${obj.country_code}. Локация: ${obj.location}. Цена: ${obj.price} ${obj.currency}. Доходность: ${obj.yield_pct ?? "н/д"}%. Заметки риелтора: ${obj.source_notes}`
      : "Объекта нет — общая тема про недвижимость в Грузии (Батуми, Тбилиси) или Таиланде (Пхукет).";

    const created: number[] = [];
    for (let i = 0; i < data.count; i++) {
      const prompt = `${TYPE_BRIEF[data.type]}\n${objectInfo}\nВариант №${i + 1}, сделай его отличным от других.\nНе обещай гарантированную доходность. До 700 знаков на язык, без хэштегов.\nОтветь ТОЛЬКО JSON: {"ru":{"title":"...","body":"..."},"en":{"title":"...","body":"..."}}`;
      const post = await generateBilingualPost(prompt, tpl?.system_prompt ?? "Ты редактор канала о зарубежной недвижимости.");
      const { data: row, error } = await db
        .from("posts")
        .insert({
          type: data.type,
          object_id: obj?.id ?? null,
          status: "review",
          channel_id: channel?.id ?? null,
          review_started_at: new Date().toISOString(),
        })
        .select("id, number")
        .single();
      if (error || !row) throw new Error(error?.message ?? "Insert failed");
      await db.from("post_translations").insert([
        { post_id: row.id, locale: "ru", title: post.ru.title, body: post.ru.body },
        { post_id: row.id, locale: "en", title: post.en.title, body: post.en.body },
      ]);
      created.push(row.number);
    }
    if (obj && obj.status === "new") await db.from("objects").update({ status: "done" }).eq("id", obj.id);
    return { created };
  });

export const publishNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ postId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { publishPost, telegramConfigured } = await import("./telegram.server");
    if (!telegramConfigured()) return { ok: false as const, reason: "not_connected" as const };
    try {
      await publishPost(context.supabase, data.postId);
      return { ok: true as const };
    } catch (e) {
      console.error(e);
      return { ok: false as const, reason: "failed" as const, message: e instanceof Error ? e.message : "" };
    }
  });
