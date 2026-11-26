import { createServerFn } from "@tanstack/react-start";
import { countryOf, type DirectionSlug } from "./storefront";

function directionInput(input: unknown): DirectionSlug {
  const slug = (input as { direction?: string } | null)?.direction;
  if (slug !== "georgia" && slug !== "zanzibar") throw new Error("Направление не найдено");
  return slug;
}

export const loadPublicDirection = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => ({ direction: directionInput(input) }))
  .handler(async ({ data }) => {
    const { readPublicDirection } = await import("./storefront.server");
    return readPublicDirection(countryOf(data.direction));
  });

export const loadPublicObject = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => {
    const direction = directionInput(input);
    const slug = (input as { slug?: string } | null)?.slug ?? "";
    if (!/^[a-z0-9-]+$/.test(slug)) throw new Error("Объект не найден");
    return { direction, slug };
  })
  .handler(async ({ data }) => {
    const { readPublicObject } = await import("./storefront.server");
    return readPublicObject(data.direction, data.slug);
  });
