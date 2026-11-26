import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DealRow, LeadRow, ObjectRow, PostRow } from "@/components/pipeline/data";
import { PublicationPackPanel } from "./publication-pack-panel";
import { WeekSummary } from "@/components/week-summary";

const post = {
  status: "scheduled",
  type: "listing",
  number: 7,
  object_id: "obj",
  disclaimer: "Это не инвестиционная рекомендация.",
  post_translations: [
    {
      locale: "ru",
      title: "Sea Tower",
      body: "Вид на море. Доходность 8% годовых.",
      review_status: "approved",
    },
  ],
  objects: { photo_urls: ["objects/private.jpg"], country_code: "GE", title: "Sea Tower" },
} as unknown as PostRow;

const property = {
  id: "obj",
  title: "Sea Tower",
  country_code: "GE",
  city: "Batumi",
  location: "Batumi",
  developer: "Tower",
  currency: "USD",
  price: 100000,
  completion: "2027",
  installment: "",
  photo_urls: ["objects/private.jpg"],
  video_urls: [],
  source_notes: "",
  status: "active",
} as unknown as ObjectRow;

describe("manual publication pack panel", () => {
  it("keeps an approved property post educational on social", () => {
    render(<PublicationPackPanel post={post} object={property} locale="ru" />);
    fireEvent.click(screen.getByRole("button", { name: "Соцсеть" }));
    const text = screen.getByLabelText("Текст пакета") as HTMLTextAreaElement;
    expect(text.value).toContain("нет конкретного объекта");
    expect(text.value).not.toContain("Sea Tower");
    expect(text.value).not.toContain("Доходность");
    expect(
      screen.getByText("Текст объекта остаётся для Telegram и лендинга. Здесь учебная версия."),
    ).toBeInTheDocument();
    expect(screen.getByText("Сервис автопостинга не подключён. Соцсеть публикуете вы сами.")).toBeInTheDocument();
  });

  it("does not prepare a draft", () => {
    render(
      <PublicationPackPanel post={{ ...post, status: "review" }} object={property} locale="ru" />,
    );
    expect(
      screen.getByText("Пакет появится после одобрения этой версии. Черновик наружу не готовим."),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Текст пакета")).not.toBeInTheDocument();
  });

  it("copies the approved Telegram text", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    render(<PublicationPackPanel post={post} object={property} locale="ru" />);
    fireEvent.click(screen.getByRole("button", { name: "Скопировать пакет" }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("Вид на море."));
    expect(writeText).toHaveBeenCalledWith(expect.not.stringContaining("Доходность"));
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining("https://t.me/relesta_bot?start=p7_ru"),
    );
  });
});

describe("week summary", () => {
  it("counts stored Telegram records and leaves unconnected reach blank", () => {
    const lead = {
      created_at: new Date().toISOString(),
      phone: "+995555",
      source_cta: null,
      telegram_user_id: 5,
      source_post_id: "post",
      objects: { country_code: "GE", title: "Sea Tower" },
    } as unknown as LeadRow;
    render(<WeekSummary leads={[lead]} deals={null} locale="ru" />);
    expect(screen.getByText("Переходы из Telegram").parentElement).toHaveTextContent("1");
    expect(screen.getByText("Обращения из Telegram").parentElement).toHaveTextContent("1");
    expect(screen.getByText("Сделки").parentElement).toHaveTextContent("Нет данных");
    expect(screen.getByText("Охват соцсетей").parentElement).toHaveTextContent("Нет данных");
    expect(screen.getByText("Охват соцсетей").parentElement?.textContent).not.toContain("0");
  });

  it("shows zero deals when the table was read and is empty", () => {
    render(<WeekSummary leads={[]} deals={[] as DealRow[]} locale="ru" />);
    expect(screen.getByText("Сделки").parentElement).toHaveTextContent("0");
    expect(screen.getByText("Охват соцсетей").parentElement).toHaveTextContent("Нет данных");
  });
});
