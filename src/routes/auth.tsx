import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Brand } from "@/components/brand";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/auth")({
  validateSearch: z.object({ next: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Вход · Sign in — Relesta AI" },
      { name: "description", content: "Войдите в рабочее пространство Relesta AI. Sign in to the Relesta AI workspace." },
      { property: "og:title", content: "Вход · Sign in — Relesta AI" },
      { property: "og:description", content: "Войдите в рабочее пространство Relesta AI. Sign in to the Relesta AI workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const safeNext = (n?: string) => (n && n.startsWith("/") && !n.startsWith("//") ? n : "/dashboard");

function GoogleG() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

function AuthPage() {
  const { next } = Route.useSearch();
  const navigate = useNavigate();
  const { locale, setLocale, t } = useI18n();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: safeNext(sessionStorage.getItem("relesta-next") ?? next) });
    });
  }, [navigate, next]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate({ to: safeNext(next) });
      } else {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}${safeNext(next)}` },
        });
        if (error) throw error;
        if (data.session) navigate({ to: safeNext(next) });
        else toast.success(t("checkEmail"));
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("authFailed"));
    } finally {
      setBusy(false);
    }
  };

  const social = async (provider: "google" | "lovable") => {
    if (next) sessionStorage.setItem("relesta-next", safeNext(next));
    const r = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: `${window.location.origin}/auth`,
    });
    if (r.error) {
      toast.error(t("socialFailed"));
      return;
    }
    if (r.redirected) return;
    navigate({ to: safeNext(sessionStorage.getItem("relesta-next") ?? next) });
  };

  return (
    <div className="grid min-h-screen place-items-center bg-background px-4">
      <div className="w-full max-w-sm rounded-xl border bg-card p-6">
        <div className="mb-6 flex items-center justify-between gap-2">
          <Brand />
          <div className="flex rounded-lg border p-0.5">
            {(["ru", "en"] as const).map((l) => (
              <Button
                key={l}
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setLocale(l)}
                className={cn("h-7 px-2 font-mono text-[10px]", locale === l && "bg-accent text-primary")}
              >
                {l.toUpperCase()}
              </Button>
            ))}
          </div>
        </div>
        <h1 className="text-[17px] font-semibold">{mode === "in" ? t("authSignInTitle") : t("authSignUpTitle")}</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">{t("title")}</p>
        <div className="mt-5 grid gap-2">
          <Button type="button" variant="outline" onClick={() => social("google")}>
            <GoogleG /> Continue with Google
          </Button>
          <Button type="button" variant="outline" onClick={() => social("lovable")}>
            <LovableMark /> Continue with Lovable
          </Button>
        </div>
        <div className="my-4 h-px bg-border" />
        <form onSubmit={onSubmit} className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="pw">{t("password")}</Label>
            <Input
              id="pw"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <Button type="submit" disabled={busy}>
            {busy ? "…" : mode === "in" ? t("signIn") : t("createAccount")}
          </Button>
        </form>
        <button
          className="mt-4 text-[12px] text-muted-foreground underline"
          onClick={() => setMode(mode === "in" ? "up" : "in")}
        >
          {mode === "in" ? t("noAccount") : t("hasAccount")}
        </button>
      </div>
    </div>
  );
}
