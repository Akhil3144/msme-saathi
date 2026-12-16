"use client";
import { useEffect, useRef } from "react";

/** Subscribe to server topics over SSE; falls back to polling every 2 s if the stream fails. */
export function useLive(topics: string[], onChange: () => void, enabled = true) {
  const cb = useRef(onChange);
  cb.current = onChange;
  const key = topics.join(",");
  useEffect(() => {
    if (!enabled) return;
    let es: EventSource | null = null;
    let poll: ReturnType<typeof setInterval> | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const fire = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        cb.current();
      }, 250);
    };
    try {
      es = new EventSource(`/api/stream?topics=${key}`);
      es.onmessage = fire;
      es.onerror = () => {
        es?.close();
        if (!poll) poll = setInterval(() => cb.current(), 2000);
      };
    } catch {
      poll = setInterval(() => cb.current(), 2000);
    }
    return () => {
      es?.close();
      if (poll) clearInterval(poll);
      if (timer) clearTimeout(timer);
    };
  }, [key, enabled]);
}
