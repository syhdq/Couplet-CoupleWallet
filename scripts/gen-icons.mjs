// Membuat src/components/phosphor.generated.ts dari paket @phosphor-icons/core (MIT).
// Hanya ikon yang tercantum di bawah yang ikut ke app, jadi bundel tetap kecil.
// Tambah ikon: tulis namanya (lihat phosphoricons.com), lalu jalankan `npm run icons`.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const assets = join(root, 'node_modules/@phosphor-icons/core/assets');
const WEIGHTS = ['regular', 'bold', 'fill'];

const NAMES = [
  // kategori
  'bowl-food', 'coffee', 'shopping-cart', 'house', 'moped', 'receipt', 'pill', 'film-slate', 'dress',
  'baby', 'gift', 'hand-coins', 'sparkle', 'arrows-left-right',
  // dompet
  'heart', 'lock-simple', 'device-mobile', 'bank', 'money', 'coins', 'wallet',
  // target tabungan
  'lifebuoy', 'airplane-tilt', 'house-line', 'graduation-cap', 'diamond', 'target', 'car', 'laptop', 'mosque', 'umbrella-simple',
  // avatar profil (tanpa wajah)
  'user', 'leaf', 'flower-lotus', 'moon', 'star', 'mountains', 'planet', 'butterfly', 'anchor', 'paw-print',
  // layar & status
  'chat-circle-text', 'calculator', 'key', 'envelope-simple', 'magnifying-glass', 'calendar-blank', 'plant',
  'check-circle', 'confetti', 'users-three', 'cloud-arrow-up', 'cloud-slash', 'info', 'warning-circle',
  // navigasi & aksi
  'flag', 'chart-pie', 'plus', 'trash', 'microphone', 'camera', 'stop', 'backspace', 'x', 'x-circle', 'check',
  'pencil-simple', 'caret-left', 'caret-right', 'caret-down', 'caret-up', 'arrow-up', 'arrow-down', 'arrow-counter-clockwise',
  'arrow-right', 'trend-up', 'trend-down', 'dots-three', 'list-bullets', 'skip-forward', 'lightning', 'lightning-slash', 'clock', 'tag', 'bell', 'gear-six', 'sun', 'moon', 'shield-check', 'eye', 'eye-slash',
];

const out = {};
for (const name of NAMES) {
  out[name] = {};
  for (const w of WEIGHTS) {
    const file = w === 'regular' ? `${name}.svg` : `${name}-${w}.svg`;
    const svg = readFileSync(join(assets, w, file), 'utf8');
    const ds = [...svg.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map((m) => m[1]);
    if (!ds.length || /<(circle|rect|line|polyline|ellipse|polygon)\b/.test(svg)) {
      throw new Error(`${w}/${file}: bentuk selain <path> belum didukung`);
    }
    out[name][w] = ds;
  }
}

const body = `// DIBUAT OTOMATIS oleh scripts/gen-icons.mjs — jangan diedit tangan.
// Ikon: Phosphor Icons (MIT), https://phosphoricons.com. viewBox 256×256.
export type PhWeight = 'regular' | 'bold' | 'fill';
export const PH_PATHS = ${JSON.stringify(out)} as const satisfies Record<string, Record<PhWeight, readonly string[]>>;
export type PhName = keyof typeof PH_PATHS;
`;
writeFileSync(join(root, 'src/components/phosphor.generated.ts'), body);
console.log(`${NAMES.length} ikon × ${WEIGHTS.length} bobot, ${(body.length / 1024).toFixed(0)} KB`);
