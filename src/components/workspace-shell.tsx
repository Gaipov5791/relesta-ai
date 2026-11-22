import { Outlet, Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Menu, PanelLeftClose, PanelLeftOpen, LogOut, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Brand } from "@/components/brand";
import { workspaceNav } from "@/lib/workspace-nav";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";

export function WorkspaceShell() {
  const { locale, setLocale, t } = useI18n();
  const ix = locale === "ru" ? 0 : 1;
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  useEffect(() => {
    setCollapsed(localStorage.getItem("relesta-sidebar") === "collapsed");
  }, []);
  const current = workspaceNav.flatMap((g) => [...g.items]).find((i) => i.to === location.pathname);
  const nav = (small: boolean) => (
    <>
      <div className={cn("flex h-24 items-center border-b px-5", small && "justify-center px-0")}>
        <Brand compact={small} />
      </div>
      <nav
        aria-label={locale === "ru" ? "Основная навигация" : "Main navigation"}
        className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-5"
      >
        {workspaceNav.map((g) => (
          <div key={g.group[1]}>
            {!small && (
              <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-normal text-muted-foreground">
                {g.group[ix]}
              </p>
            )}
            <div className="space-y-1">
              {g.items.map((item) => (
                <Button
                  key={item.to}
                  variant="ghost"
                  asChild
                  className={cn(
                    "h-10 w-full justify-start px-3 text-[12px]",
                    small && "justify-center px-0",
                    location.pathname === item.to && "bg-accent text-primary",
                  )}
                >
                  <Link
                    to={item.to}
                    onClick={() => setMobile(false)}
                    title={item.label[ix]}
                    aria-label={item.label[ix]}
                    aria-current={location.pathname === item.to ? "page" : undefined}
                  >
                    <item.icon className="shrink-0" />
                    {!small && item.label[ix]}
                    {!small && location.pathname === item.to && <ArrowRight className="ml-auto" />}
                  </Link>
                </Button>
              ))}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t p-3">
        <Button
          variant="ghost"
          asChild
          className={cn("w-full justify-start text-xs", small && "justify-center px-0")}
        >
          <Link to="/pipeline" title={locale === "ru" ? "Конвейер" : "Pipeline"}>
            <PanelLeftOpen />
            {!small && (locale === "ru" ? "Конвейер" : "Pipeline")}
          </Link>
        </Button>
      </div>
    </>
  );
  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", search: { next: undefined }, replace: true });
  };
  return (
    <div className="min-h-screen bg-background text-foreground">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden flex-col border-r bg-surface md:flex",
          collapsed ? "w-[72px]" : "w-[248px]",
        )}
      >
        {nav(collapsed)}
      </aside>
      <Sheet open={mobile} onOpenChange={setMobile}>
        <SheetContent
          side="left"
          className="flex w-[min(288px,85vw)] flex-col gap-0 bg-surface p-0"
          aria-describedby={undefined}
        >
          <SheetTitle className="sr-only">RELESTA AI</SheetTitle>
          {nav(false)}
        </SheetContent>
      </Sheet>
      <div className={cn("min-w-0", collapsed ? "md:ml-[72px]" : "md:ml-[248px]")}>
        <header className="grid h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b bg-surface px-4 md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="shrink-0 md:hidden"
              onClick={() => setMobile(true)}
              aria-label={locale === "ru" ? "Открыть меню" : "Open menu"}
            >
              <Menu />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="hidden shrink-0 md:inline-flex"
              title={locale === "ru" ? "Свернуть / развернуть меню" : "Collapse / expand sidebar"}
              onClick={() => {
                setCollapsed(!collapsed);
                localStorage.setItem("relesta-sidebar", collapsed ? "expanded" : "collapsed");
              }}
              aria-label={locale === "ru" ? "Переключить меню" : "Toggle sidebar"}
            >
              {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
            </Button>
            <span className="truncate text-xs text-muted-foreground">
              Relesta AI <span className="mx-2">/</span>{" "}
              {current?.label[ix] ?? (locale === "ru" ? "Конвейер" : "Pipeline")}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <div className="flex rounded-lg border p-0.5">
              {(["ru", "en"] as const).map((l) => (
                <Button
                  key={l}
                  size="sm"
                  variant="ghost"
                  onClick={() => setLocale(l)}
                  className={cn(
                    "h-7 px-2 font-mono text-[10px]",
                    locale === l && "bg-accent text-primary",
                  )}
                >
                  {l.toUpperCase()}
                </Button>
              ))}
            </div>
            <Button
              variant="ghost"
              size="icon"
              title={t("signOut")}
              aria-label={t("signOut")}
              onClick={signOut}
            >
              <LogOut />
            </Button>
          </div>
        </header>
        <div className="mx-auto w-full max-w-[1280px]">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
