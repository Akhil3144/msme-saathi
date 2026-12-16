/** In-process pub/sub used by the SSE stream (single Node process for the demo; swap for Redis/pg NOTIFY at scale). */
import { EventEmitter } from "events";

const g = globalThis as unknown as { __bus?: EventEmitter };
export const bus = g.__bus ?? new EventEmitter();
bus.setMaxListeners(200);
g.__bus = bus;

export type Topic = "events" | "cases" | `case:${string}` | "kb";
export function publish(topic: Topic, data: Record<string, unknown> = {}) {
  bus.emit("msg", { topic, ...data, at: Date.now() });
}
