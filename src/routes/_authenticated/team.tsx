import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { grantAccess, listTeam, revokeAccess } from "@/lib/team.functions";

export const Route = createFileRoute("/_authenticated/team")({
  head: () => ({
    meta: [
      { title: "Команда и доступ — Relesta AI" },
      { name: "description", content: "Выдача и отзыв доступа участникам команды Relesta AI." },
      { property: "og:title", content: "Команда и доступ — Relesta AI" },
      {
        property: "og:description",
        content: "Выдача и отзыв доступа участникам команды Relesta AI.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TeamPage,
});

const S = {
  ru: {
    title: "Команда и доступ",
    back: "К конвейеру",
    add: "Выдать доступ",
    ph: "email зарегистрированного пользователя",
    members: "Участники команды",
    pending: "Ждут доступа",
    revoke: "Отозвать",
    grant: "Выдать",
    you: "вы",
    none: "Никого нет",
    notFound: "Пользователь с таким email не найден. Пусть сначала зарегистрируется.",
    granted: "Доступ выдан",
    revoked: "Доступ отозван",
    self: "Нельзя отозвать доступ у себя",
    confirm: "Отозвать доступ у",
    error: "Не удалось загрузить",
    forbidden: "Управлять командой могут только её участники.",
    since: "с",
  },
  en: {
    title: "Team & access",
    back: "Back to pipeline",
    add: "Grant access",
    ph: "email of a registered user",
    members: "Team members",
    pending: "Waiting for access",
    revoke: "Revoke",
    grant: "Grant",
    you: "you",
    none: "Nobody here",
    notFound: "No user with this email. Ask them to sign up first.",
    granted: "Access granted",
    revoked: "Access revoked",
    self: "You can't revoke your own access",
    confirm: "Revoke access for",
    error: "Couldn't load",
    forbidden: "Only team members can manage the team.",
    since: "since",
  },
};

function TeamPage() {
  const { locale } = useI18n();
  const s = S[locale];
  const qc = useQueryClient();
  const list = useServerFn(listTeam);
  const grant = useServerFn(grantAccess);
  const revoke = useServerFn(revokeAccess);
  const [email, setEmail] = useState("");
  const q = useQuery({ queryKey: ["team"], queryFn: () => list(), retry: false });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["team"] });
  };

  const grantM = useMutation({
    mutationFn: (e: string) => grant({ data: { email: e } }),
    onSuccess: (r) => {
      if (!r.ok) {
        toast.error(s.notFound);
        return;
      }
      toast.success(s.granted);
      setEmail("");
      refresh();
    },
    onError: () => toast.error(s.error),
  });
  const revokeM = useMutation({
    mutationFn: (id: string) => revoke({ data: { userId: id } }),
    onSuccess: (r) => {
      if (!r.ok) {
        toast.error(s.self);
        return;
      }
      toast.success(s.revoked);
      refresh();
    },
    onError: () => toast.error(s.error),
  });

  const fmt = (d: string | null) =>
    d ? new Date(d).toLocaleDateString(locale === "ru" ? "ru-RU" : "en-GB") : "";
  const members = q.data?.users.filter((u) => u.member) ?? [];
  const pending = q.data?.users.filter((u) => !u.member) ?? [];

  return (
    <div className="min-h-screen bg-background text-[13px] text-foreground">
      <header className="px-4 pb-2 pt-8 md:px-8">
        <h1 className="font-display text-3xl md:text-4xl">{s.title}</h1>
      </header>
      <main className="max-w-3xl space-y-6 p-4 md:p-8">
        <form
          className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            if (email.trim()) grantM.mutate(email.trim());
          }}
        >
          <Input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={s.ph}
            className="h-9"
          />
          <Button type="submit" className="h-9" disabled={grantM.isPending}>
            {s.add}
          </Button>
        </form>

        {q.isLoading ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />
            ))}
          </div>
        ) : q.isError ? (
          <div className="rounded-xl border bg-card p-4 text-muted-foreground">
            {String(q.error?.message).includes("forbidden") ? s.forbidden : s.error}
          </div>
        ) : (
          <>
            <Section title={s.members} count={members.length} empty={s.none}>
              {members.map((u) => (
                <Row
                  key={u.id}
                  email={u.email}
                  meta={`${s.since} ${fmt(u.member_since)}`}
                  tag={u.id === q.data?.me ? s.you : undefined}
                >
                  {u.id !== q.data?.me && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={revokeM.isPending}
                      onClick={() => {
                        if (confirm(`${s.confirm} ${u.email}?`)) revokeM.mutate(u.id);
                      }}
                    >
                      {s.revoke}
                    </Button>
                  )}
                </Row>
              ))}
            </Section>
            <Section title={s.pending} count={pending.length} empty={s.none}>
              {pending.map((u) => (
                <Row key={u.id} email={u.email} meta={fmt(u.created_at)}>
                  <Button
                    size="sm"
                    disabled={grantM.isPending}
                    onClick={() => grantM.mutate(u.email)}
                  >
                    {s.grant}
                  </Button>
                </Row>
              ))}
            </Section>
          </>
        )}
      </main>
    </div>
  );
}

function Section({
  title,
  count,
  empty,
  children,
}: {
  title: string;
  count: number;
  empty: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="mb-2 flex items-center gap-2 font-semibold">
        {title}
        <span className="font-mono text-[11px] text-muted-foreground">{count}</span>
      </h2>
      <div className="divide-y rounded-xl border bg-card">
        {count ? children : <p className="p-3 text-muted-foreground">{empty}</p>}
      </div>
    </section>
  );
}

function Row({
  email,
  meta,
  tag,
  children,
}: {
  email: string;
  meta: string;
  tag?: string | undefined;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">
          {email}
          {tag && (
            <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
              {tag}
            </span>
          )}
        </div>
        <div className="font-mono text-[11px] text-muted-foreground">{meta}</div>
      </div>
      {children}
    </div>
  );
}
