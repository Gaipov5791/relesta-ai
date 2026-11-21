type Sender = (method: string, payload: unknown) => Promise<{ message_id: number }>;

// Albums do not support inline keyboards. Keep the full text + tracking CTA
// in a following message; never truncate text to Telegram's caption limit.
export async function sendPublication(send: Sender, chatId: string, text: string, replyMarkup: unknown, photos: Blob[]) {
  if (photos.length === 1 && text.length <= 1024) {
    const photo = photos[0];
    if (!photo) throw new Error("Missing photo");
    const form = new FormData();
    form.set("chat_id", chatId);
    form.set("photo", photo, "photo.jpg");
    form.set("caption", text);
    form.set("parse_mode", "HTML");
    form.set("reply_markup", JSON.stringify(replyMarkup));
    return send("sendPhoto", form);
  }
  for (let start = 0; start < photos.length; start += 10) {
    const batch = photos.slice(start, start + 10);
    const form = new FormData();
    form.set("chat_id", chatId);
    if (batch.length === 1) {
      const photo = batch[0];
      if (!photo) throw new Error("Missing photo");
      form.set("photo", photo, "photo.jpg");
      await send("sendPhoto", form);
    } else {
      const media = batch.map((photo, i) => {
        form.set(`photo${i}`, photo, `photo${i}.jpg`);
        return { type: "photo", media: `attach://photo${i}` };
      });
      form.set("media", JSON.stringify(media));
      await send("sendMediaGroup", form);
    }
  }
  return send("sendMessage", { chat_id: chatId, text, parse_mode: "HTML", reply_markup: replyMarkup });
}