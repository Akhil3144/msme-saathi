"use client";
type L = (m: string | null) => void;
const ls = new Set<L>();
let t: ReturnType<typeof setTimeout> | null = null;
export function toast(m: string) {
  ls.forEach((f) => f(m));
  if (t) clearTimeout(t);
  t = setTimeout(() => ls.forEach((f) => f(null)), 3600);
}
export function onToast(f: L) {
  ls.add(f);
  return () => {
    ls.delete(f);
  };
}
