import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { buildPortalCard, type PortalGap } from "@/lib/portal-card";
import type { CatalogRow } from "@/lib/storefront";

const gapCopy: Record<PortalGap, { ru: string; en: string }> = {
  country: {
    ru: "На порталы выходят только Грузия и Занзибар. Таиланд остаётся внутри.",
    en: "Only Georgia and Zanzibar can go to the portals. Thailand stays internal.",
  },
  catalog: {
    ru: "Нужны дата прайса, статус «проверен» или «риск», цена и показ на лендинге.",
    en: "It needs a price-list date, a check status, a price and a place on the landing page.",
  },
  consent: {
    ru: "Нет письменного согласия застройщика на фото и рендеры.",
    en: "There is no written consent from the developer for photos and renders.",
  },
  photo: {
    ru: "Нет публичного фото. Закрытые файлы на портал не кладём.",
    en: "There is no public photo. Private files stay off the portal card.",
  },
  claim: {
    ru: "В названии или адресе есть обещание доходности. Сначала уберите его из карточки.",
    en: "The name or address states a return. Remove that from the card first.",
  },
};

export function PortalCardPanel({ object, locale }: { object: CatalogRow; locale: "ru" | "en" }) {
  const ru = locale === "ru";
  const card = buildPortalCard(
    object,
    typeof window === "undefined" ? "https://relesta-ai.lovable.app" : window.location.origin,
  );
  const copyCard = async () => {
    if (!card.ready) return;
    try {
      await navigator.clipboard.writeText(card.clipboard);
      toast.success(ru ? "Карточка скопирована" : "Card copied");
    } catch {
      toast.error(ru ? "Скопируйте текст из поля ниже." : "Copy the text from the field below.");
    }
  };
  return (
    <section className="mt-8 min-w-0 border-t pt-5" aria-label={ru ? "Карточка для порталов" : "Portal card"}>
      <h2 className="font-display text-2xl">{ru ? "Карточка для порталов" : "Portal card"}</h2>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
        {ru
          ? "Realting, Prian и Homesoverseas. Автоматическая выгрузка выключена: тарифы и договор ещё не закрыты. Карточку сверяете и вносите вы."
          : "Realting, Prian and Homesoverseas. The automatic feed is off until the tariffs and the agreement are in place. You check the card and enter it yourself."}
      </p>
      {card.ready ? (
        <div className="mt-3 space-y-3">
          <Textarea readOnly rows={10} value={card.clipboard} aria-label={ru ? "Текст карточки портала" : "Portal card text"} className="text-xs leading-relaxed" />
          <Button variant="outline" onClick={copyCard}>
            <Copy />
            {ru ? "Скопировать карточку" : "Copy card"}
          </Button>
        </div>
      ) : (
        <ul className="mt-3 list-disc space-y-1 pl-4 text-sm text-muted-foreground">
          {card.gaps.map((gap) => (
            <li key={gap}>{gapCopy[gap][locale]}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
