import { useSyncExternalStore } from 'react';

/** Pesan singkat di bawah layar, opsional dengan satu aksi (mis. "Urungkan"). */
export type Toast = {
  id: number;
  message: string;
  action?: { label: string; run: () => void | Promise<void> };
};

let current: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let seq = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function showToast(message: string, action?: Toast['action'], ms = 5000) {
  if (timer) clearTimeout(timer);
  current = { id: ++seq, message, action };
  emit();
  timer = setTimeout(hideToast, ms);
}

export function hideToast() {
  if (timer) clearTimeout(timer);
  timer = null;
  if (!current) return;
  current = null;
  emit();
}

export function useToast() {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => { listeners.delete(l); }; },
    () => current,
    () => current,
  );
}
