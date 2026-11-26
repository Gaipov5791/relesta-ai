/**
 * Единственный переключатель сбора заявок.
 * Остаётся выключенным, пока нет заключения юриста и договора с партнёром.
 * Включение снова разрешает боту создавать лид по ссылке поста и просить телефон.
 * Ссылки с лендинга лид не создают.
 */
export const leadsCaptureEnabled = false;

export function holdReply(locale: "ru" | "en") {
  return locale === "en"
    ? "Write your question in this chat. We do not collect phone numbers until the partner agreement is signed."
    : "Напишите вопрос сообщением в этот чат. Номера телефонов мы не собираем, пока договор с партнёром не подписан.";
}
