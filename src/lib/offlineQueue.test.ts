import { describe, expect, it } from 'vitest';
import { isDuplicateKey, mergePending, newId } from './offlineQueue';

describe('offlineQueue', () => {
  it('newId berbentuk uuid v4 dan unik', () => {
    const a = newId();
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(newId()).not.toBe(a);
  });

  it('duplikat dari Postgres dianggap sudah terkirim', () => {
    expect(isDuplicateKey({ code: '23505', message: 'duplicate key value violates unique constraint' })).toBe(true);
    expect(isDuplicateKey({ code: '42501', message: 'new row violates row-level security' })).toBe(false);
    expect(isDuplicateKey(null)).toBe(false);
  });

  it('mergePending: urut terbaru, tanpa dobel, ikut filter', () => {
    const s = [{ id: 'a', occurred_at: '2026-12-03T10:00:00Z' }, { id: 'b', occurred_at: '2026-12-01T10:00:00Z' }];
    const p = [{ id: 'c', occurred_at: '2026-12-02T10:00:00Z' }, { id: 'a', occurred_at: '2026-12-03T10:00:00Z' }, { id: 'z', occurred_at: '2026-11-02T10:00:00Z' }];
    expect(mergePending(s, p, (t) => t.occurred_at >= '2026-12').map((t) => t.id)).toEqual(['a', 'c', 'b']);
    expect(mergePending(s, [])).toBe(s);
  });
});
