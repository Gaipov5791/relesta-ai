import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  allowed: true,
  optedOut: false,
  lastInbound: "2026-12-01T05:38:28Z" as string | null,
  insert: vi.fn(),
  upsert: vi.fn(),
  fetch: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validator: ((input: unknown) => unknown) | undefined;
    const chain = {
      middleware: () => chain,
      inputValidator: (fn: (input: unknown) => unknown) => {
        validator = fn;
        return chain;
      },
      handler: (fn: (args: unknown) => unknown) => (args: { data: unknown }) =>
        fn({
          data: validator ? validator(args.data) : args.data,
          context: {
            userId: "test-admin",
            supabase: { rpc: async () => ({ data: mocks.allowed, error: null }) },
          },
        }),
    };
    return chain;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: { opted_out: mocks.optedOut, last_inbound_at: mocks.lastInbound },
            error: null,
          }),
        }),
      }),
      insert: mocks.insert,
      upsert: mocks.upsert,
    }),
  },
}));
import { whatsappSend } from "./whatsapp.functions";

const reply = () =>
  whatsappSend({
    data: {
      type: "text",
      to: "375333032571",
      text: "Test from Relesta: WhatsApp integration works!",
    },
  });

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-01T05:50:00Z"));
  mocks.allowed = true;
  mocks.optedOut = false;
  mocks.lastInbound = "2026-12-01T05:38:28Z";
  mocks.insert.mockResolvedValue({ error: null });
  mocks.upsert.mockResolvedValue({ error: null });
  vi.stubEnv("WHATSAPP_ACCESS_TOKEN", "test-token");
  vi.stubEnv("WHATSAPP_PHONE_NUMBER_ID", "test-number");
  mocks.fetch.mockResolvedValue(
    new Response(JSON.stringify({ messages: [{ id: "wamid.test" }] }), { status: 200 }),
  );
  vi.stubGlobal("fetch", mocks.fetch);
});

describe("admin text reply sending", () => {
  it("sends type text and stores text with the accepted message id", async () => {
    expect(await reply()).toEqual({ ok: true, wamid: "wamid.test" });
    const init = mocks.fetch.mock.calls[0]?.[1] as RequestInit;
    expect(JSON.parse(String(init.body))).toEqual({
      messaging_product: "whatsapp",
      to: "375333032571",
      type: "text",
      text: { body: "Test from Relesta: WhatsApp integration works!" },
    });
    expect(mocks.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        wamid: "wamid.test",
        template_name: null,
        payload: expect.objectContaining({ request: expect.objectContaining({ type: "text" }) }),
      }),
      { onConflict: "wamid" },
    );
  });
  it("denies non-admin callers before accessing send credentials", async () => {
    mocks.allowed = false;
    await expect(reply()).rejects.toThrow("Admin access required");
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it("blocks opted-out contacts without sending", async () => {
    mocks.optedOut = true;
    expect(await reply()).toMatchObject({ ok: false, skipped: true });
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it("enforces the 24-hour window on the server", async () => {
    vi.setSystemTime(new Date("2026-12-02T05:38:28Z"));
    expect(await reply()).toMatchObject({ ok: false, skipped: true });
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it("requires an inbound message before allowing plain text", async () => {
    mocks.lastInbound = null;
    expect(await reply()).toMatchObject({ ok: false, skipped: true });
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it("preserves existing template sending without a service window", async () => {
    mocks.lastInbound = null;
    expect(
      await whatsappSend({
        data: {
          to: "375333032571",
          template: "property_offer",
          language: "en",
          params: ["Andrei"],
        },
      }),
    ).toEqual({ ok: true, wamid: "wamid.test" });
    const init = mocks.fetch.mock.calls[0]?.[1] as RequestInit;
    expect(JSON.parse(String(init.body))).toMatchObject({
      type: "template",
      template: { name: "property_offer", language: { code: "en" } },
    });
  });
  it("stores immediate failures and returns the provider error code", async () => {
    mocks.fetch.mockResolvedValue(
      new Response(JSON.stringify({ error: { code: 131047, message: "Window closed" } }), {
        status: 400,
      }),
    );
    expect(await reply()).toMatchObject({ ok: false, errorCode: "131047" });
    expect(mocks.insert).toHaveBeenCalledWith(
      expect.objectContaining({ status: "failed", error_code: "131047" }),
    );
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
