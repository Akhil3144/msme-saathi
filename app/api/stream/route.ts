import { bus } from "@/lib/server/bus";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Server-Sent Events: clients subscribe to topics and refetch on a ping. Clients fall back to 2 s polling. */
export async function GET(req: Request) {
  const topics = (new URL(req.url).searchParams.get("topics") || "").split(",").filter((t) => /^(events|cases|kb|case:SAA-2026-\d{5})$/.test(t));
  const encoder = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream({
    start(ctrl) {
      const send = (s: string) => {
        try {
          ctrl.enqueue(encoder.encode(s));
        } catch {
          cleanup();
        }
      };
      const onMsg = (m: { topic: string }) => {
        if (topics.includes(m.topic)) send(`data: ${JSON.stringify(m)}\n\n`);
      };
      bus.on("msg", onMsg);
      const ka = setInterval(() => send(": keep-alive\n\n"), 15000);
      send(`data: {"topic":"hello"}\n\n`);
      cleanup = () => {
        clearInterval(ka);
        bus.off("msg", onMsg);
      };
      req.signal.addEventListener("abort", () => {
        cleanup();
        try {
          ctrl.close();
        } catch {}
      });
    },
    cancel() {
      cleanup();
    },
  });
  return new Response(stream, { headers: { "content-type": "text/event-stream", "cache-control": "no-cache, no-transform", connection: "keep-alive" } });
}
