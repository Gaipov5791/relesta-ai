import { autopostConnected } from "./compliance";

export function autopostNotice(locale: "ru" | "en") {
  if (autopostConnected) return null;
  return locale === "ru"
    ? "Сервис автопостинга не подключён. Соцсеть публикуете вы сами."
    : "The scheduling service is not connected. You publish the social post yourself.";
}
