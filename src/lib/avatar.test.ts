import { describe, expect, it } from 'vitest';
import { avatarKey, AVATAR_KEYS, DEFAULT_AVATAR, toAvatarValue } from './avatar';

describe('avatar', () => {
  it('nilai baru dibaca apa adanya', () => {
    for (const k of AVATAR_KEYS) expect(avatarKey(toAvatarValue(k))).toBe(k);
  });
  it('emoji lama dipetakan, wajah dan orang jadi ikon orang', () => {
    expect(avatarKey('🌻')).toBe('flower-lotus');
    expect(avatarKey('🌙')).toBe('moon');
    expect(avatarKey('😎')).toBe('user');
    expect(avatarKey('🙂')).toBe('user');
    expect(avatarKey('👩‍🦱')).toBe('user');
  });
  it('kosong atau tak dikenal aman', () => {
    expect(avatarKey(null)).toBe('user');
    expect(avatarKey('')).toBe('user');
    expect(avatarKey('ph:tidak-ada')).toBe('user');
    expect(avatarKey(DEFAULT_AVATAR)).toBe('user');
  });
});
