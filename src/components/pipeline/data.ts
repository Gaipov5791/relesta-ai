import { queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import av1 from "@/assets/avatar-1.jpg";
import av2 from "@/assets/avatar-2.jpg";
import av3 from "@/assets/avatar-3.jpg";
import { isAssetPath, storagePaths } from "@/lib/media";

type T = Database["public"]["Tables"];
export type ObjectRow = T["objects"]["Row"];
export type Channel = T["channels"]["Row"];
export type Template = T["templates"]["Row"];
export type Translation = T["post_translations"]["Row"];
export type PostRow = T["posts"]["Row"] & {
  post_translations: Translation[];
  channels: Pick<Channel, "name"> | null;
  objects: Pick<ObjectRow, "country_code" | "title" | "photo_urls"> | null;
};
export type LeadRow = T["leads"]["Row"] & {
  posts: { number: number } | null;
  channels: { name: string } | null;
  objects: { country_code: string; title: string } | null;
};
export type DealRow = {
  id: string;
  created_at: string;
  fee_amount: number | null;
  country_code: string | null;
};
export type PostType = import("@/lib/content").ContentFormat | "tips" | "market" | "listing";
export type CountryFilter = "all" | "GE" | "TZ" | "TH";

export const boardQuery = queryOptions({
  queryKey: ["board"],
  queryFn: async () => {
    const [objects, posts, leads, channels, templates, deals] = await Promise.all([
      supabase.from("objects").select("*").order("created_at", { ascending: false }),
      supabase
        .from("posts")
        .select("*, post_translations(*), channels(name), objects(country_code, title, photo_urls)")
        .order("created_at", { ascending: false }),
      supabase
        .from("leads")
        .select("*, posts(number), channels(name), objects(country_code, title)")
        .order("created_at", { ascending: false }),
      supabase.from("channels").select("*").order("name"),
      supabase.from("templates").select("*"),
      supabase.from("deals").select("id, created_at, fee_amount, object_id"),
    ]);
    const err = objects.error || posts.error || leads.error || channels.error || templates.error;
    if (err) throw err;
    const countries = new Map(
      (objects.data ?? []).map((object) => [object.id, object.country_code]),
    );
    return {
      objects: objects.data ?? [],
      posts: (posts.data ?? []) as PostRow[],
      leads: (leads.data ?? []) as LeadRow[],
      channels: channels.data ?? [],
      templates: templates.data ?? [],
      deals: deals.error
        ? null
        : ((deals.data ?? []).map((deal) => ({
            id: deal.id,
            created_at: deal.created_at,
            fee_amount: deal.fee_amount,
            country_code: deal.object_id ? (countries.get(deal.object_id) ?? null) : null,
          })) satisfies DealRow[]),
    };
  },
  refetchInterval: 30_000,
});

export const useBoard = () => useQuery(boardQuery);

export function photoUrl(path: string | undefined, signed: Record<string, string>) {
  if (!path || path.startsWith("seed:")) return undefined;
  return isAssetPath(path) ? path : signed[path];
}

const AVATARS: Record<string, string> = { "Анна К.": av1, "Mark D.": av2, "Ирина С.": av3 };
export const avatarFor = (name: string) => AVATARS[name];

export function useSignedUrls(paths: string[]) {
  const real = storagePaths(paths);
  return (
    useQuery({
      queryKey: ["signed", real],
      enabled: real.length > 0,
      staleTime: 50 * 60_000,
      queryFn: async () => {
        const { data, error } = await supabase.storage
          .from("object-files")
          .createSignedUrls(real, 3600);
        if (error) throw error;
        const map: Record<string, string> = {};
        data?.forEach((d) => d.path && d.signedUrl && (map[d.path] = d.signedUrl));
        return map;
      },
    }).data ?? {}
  );
}

export const postCountry = (p: PostRow) => p.objects?.country_code ?? null;
export const passes = (filter: CountryFilter, cc: string | null | undefined) =>
  filter === "all" || Boolean(cc && cc === filter);

export function useIsTeamMember() {
  return useQuery({
    queryKey: ["team-member"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return false;
      const { data, error } = await supabase
        .from("team_members")
        .select("user_id")
        .eq("user_id", u.user.id)
        .maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
  });
}
