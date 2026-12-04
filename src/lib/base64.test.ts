import { describe, expect, it } from 'vitest';

import { bytesToBase64 } from './base64';

const enc = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));

describe('bytesToBase64', () => {
  it('vektor uji RFC 4648', () => {
    const cases: [string, string][] = [
      ['', ''], ['f', 'Zg=='], ['fo', 'Zm8='], ['foo', 'Zm9v'], ['foob', 'Zm9vYg=='], ['fooba', 'Zm9vYmE='], ['foobar', 'Zm9vYmFy'],
    ];
    for (const [raw, b64] of cases) expect(bytesToBase64(enc(raw))).toBe(b64);
  });
  it('byte di atas 127', () => {
    expect(bytesToBase64(Uint8Array.from([255, 254, 253, 0, 128]))).toBe('//79AIA=');
  });
});
