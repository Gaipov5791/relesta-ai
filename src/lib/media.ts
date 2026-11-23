export const isAssetPath = (path: string) => /^\/__l5e\/assets-v1\/[a-zA-Z0-9-]+\/[^?#]+$/.test(path);
export const storagePaths = (paths: string[]) => [...new Set(paths.filter((p) => !p.startsWith("seed:") && !isAssetPath(p)))].sort();
export const videoFormat = (width: number, height: number): "portrait" | "landscape" => height > width ? "portrait" : "landscape";
export function sourceNotes(value: string, locale: "ru" | "en") {
  try {
    const parsed: unknown = JSON.parse(value);
    if (parsed && typeof parsed === "object" && locale in parsed) {
      const text = (parsed as Record<string, unknown>)[locale];
      if (typeof text === "string") return text;
    }
  } catch { /* Existing notes are plain text. */ }
  return value;
}