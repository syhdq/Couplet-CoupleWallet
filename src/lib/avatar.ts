/**
 * Avatar profil: ikon minimalis tanpa wajah. Disimpan di kolom profiles.avatar_emoji sebagai "ph:<nama>".
 * Nilai lama berupa emoji tetap terbaca: yang punya padanan ikon dipetakan, sisanya jadi ikon orang.
 */

export const AVATAR_KEYS = [
  'user', 'leaf', 'flower-lotus', 'sun', 'moon', 'star', 'mountains', 'planet', 'butterfly', 'anchor', 'paw-print', 'coffee',
] as const;
export type AvatarKey = (typeof AVATAR_KEYS)[number];

export const DEFAULT_AVATAR = 'ph:user';

const LEGACY: Record<string, AvatarKey> = {
  '🌻': 'flower-lotus', '☀️': 'sun', '🌙': 'moon', '🍵': 'coffee', '🍓': 'leaf',
  '🐻': 'paw-print', '🐱': 'paw-print', '🦊': 'paw-print',
};

export const toAvatarValue = (k: AvatarKey) => `ph:${k}`;

/** Nilai tersimpan (ikon baru, emoji lama, atau kosong) → ikon yang ditampilkan. */
export function avatarKey(value: string | null | undefined): AvatarKey {
  if (!value) return 'user';
  if (value.startsWith('ph:')) {
    const k = value.slice(3);
    return (AVATAR_KEYS as readonly string[]).includes(k) ? (k as AvatarKey) : 'user';
  }
  return LEGACY[value] ?? 'user';
}
