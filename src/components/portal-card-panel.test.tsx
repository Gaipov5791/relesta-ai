import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PortalCardPanel } from "./portal-card-panel";
import { writeStorefront, type CatalogRow } from "@/lib/storefront";

const object: CatalogRow = {
  id: "12345678-aaaa-bbbb-cccc-ddddeeee0001",
  title: "Aura Park",
  city: "Paje",
  location: "Zanzibar",
  developer: "Aura",
  currency: "USD",
  price: 85000,
  completion: "2027",
  installment: "",
  photo_urls: ["/__l5e/assets-v1/abc123/apartment.jpeg"],
  video_urls: [],
  source_notes: writeStorefront("", {
    priceAsOf: "2026-11-19",
    registry: "verified",
    listed: true,
    photoConsent: true,
  }),
  country_code: "TZ",
  status: "active",
};

describe("portal card panel", () => {
  it("explains why a card is not ready", () => {
    render(<PortalCardPanel object={{ ...object, source_notes: "" }} locale="ru" />);
    expect(screen.getByText(/Автоматическая выгрузка выключена/)).toBeInTheDocument();
    expect(screen.getByText(/дата прайса/)).toBeInTheDocument();
    expect(screen.getByText(/письменного согласия/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Текст карточки портала")).not.toBeInTheDocument();
  });

  it("copies a ready card without sending it", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    render(<PortalCardPanel object={object} locale="ru" />);
    fireEvent.click(screen.getByRole("button", { name: "Скопировать карточку" }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("Aura Park"));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("utm_source=portal"));
    expect(writeText).toHaveBeenCalledWith(expect.not.stringContaining("Доходность"));
  });
});
