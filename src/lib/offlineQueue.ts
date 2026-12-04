/** Bagian murni antrean offline (bisa diuji tanpa Supabase/AsyncStorage). */

export type QueuedTx = {
  id: string;
  wallet_id: string;
  amount: number;
  kind: 'expense' | 'income';
  category_slug: string;
  note: string;
  raw_input?: string;
  source?: 'chat' | 'manual' | 'receipt';
  occurred_at: string;
};

/** uuid v4. Pakai crypto bila ada; kalau tidak (Hermes lama), Math.random cukup untuk id baris. */
export function newId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** Baris sudah ada di server (kiriman sebelumnya ternyata sampai): anggap terkirim. */
export function isDuplicateKey(e: unknown): boolean {
  const o = e as { code?: unknown; message?: unknown } | null;
  return o?.code === '23505' || /duplicate key/i.test(String(o?.message ?? ''));
}

/**
 * Gabungkan catatan yang masih antre ke daftar dari server (atau cache), tanpa dobel,
 * terbaru di atas seperti urutan query.
 */
export function mergePending<T extends { id: string; occurred_at: string }>(
  server: T[], pending: T[], keep: (t: T) => boolean = () => true,
): T[] {
  const extra = pending.filter((p) => keep(p) && !server.some((s) => s.id === p.id));
  if (!extra.length) return server;
  return [...extra, ...server].sort((a, b) => (a.occurred_at < b.occurred_at ? 1 : a.occurred_at > b.occurred_at ? -1 : 0));
}
