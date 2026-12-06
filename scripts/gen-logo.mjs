// Membuat logo Couplet ("Split C") dan semua aset ikon/splash dari satu geometri.
// Jalankan: npm run logo
//
// Huruf C tebal yang dibelah satu celah diagonal tipis: busur atas krem (Bersama), busur bawah baja (Pribadi).
// Tanpa teks, gradasi, atau bayangan. Warna diambil dari palet Slate & Krem (src/theme/tokens.ts).
import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const IMG = join(ROOT, 'assets/images');
const COMPOSER = join(ROOT, 'assets/expo.icon/Assets');

export const SLATE = '#1C252F';
export const KREM = '#E3CB92';
export const BAJA = '#A9C1DB';

/** Geometri dasar pada kanvas 1024. Sudut dalam derajat matematika (berlawanan arah jarum jam, y ke atas). */
export const BASE = {
  R: 290,      // jari-jari luar
  T: 132,      // tebal huruf
  OPEN: 30,    // setengah sudut bukaan C (di sisi kanan); makin kecil makin rapat antar ujungnya
  AT: 180,     // di sudut mana celah memotong lengkung C
  TILT: 35,    // kemiringan celah terhadap arah radial (0 = lurus ke pusat, makin besar makin diagonal)
  GAP: 22,     // lebar celah
};

const f = (n) => Math.round(n * 100) / 100;
const rad = (a) => (a * Math.PI) / 180;
const deg = (a) => (a * 180) / Math.PI;

/**
 * Dua keping C sebagai path murni (tanpa clipPath), supaya aman dipakai di Icon Composer juga.
 * Celah = pita lurus selebar GAP, miring TILT derajat dari arah radial, memotong lengkung di sudut AT.
 */
export function pieces({ R, T, OPEN, AT, TILT, GAP }, size = 1024) {
  const r = R - T;
  // Geser ke kanan supaya kotak pembatas C (bukan lingkaran penuhnya) berada di tengah kanvas
  const cx = size / 2 - (R * Math.cos(rad(OPEN)) - R) / 2;
  const cy = size / 2;
  const P = (x, y) => `${f(x)} ${f(y)}`;
  const polar = (rr, a) => [cx + rr * Math.cos(rad(a)), cy - rr * Math.sin(rad(a))];
  const angleOf = ([x, y]) => deg(Math.atan2(cy - y, x - cx));

  // Garis tengah celah: lewat titik tengah ketebalan C di sudut AT, arah = radial + TILT
  const M = polar((R + r) / 2, AT);
  const dir = rad(AT + TILT);
  const u = [Math.cos(dir), -Math.sin(dir)];          // arah garis (koordinat layar)
  const n = [-u[1], u[0]];                            // normal garis
  // Sisi atas (A) berada di arah normal yang searah dengan menaiknya sudut; pilih tanda lewat uji titik
  const probe = polar((R + r) / 2, AT - 8);
  const sideA = Math.sign((probe[0] - M[0]) * n[0] + (probe[1] - M[1]) * n[1]);

  /** Titik potong garis (digeser `off` sepanjang normal) dengan lingkaran jari-jari rr, yang terdekat ke M. */
  const hit = (rr, off) => {
    const p0 = [M[0] + n[0] * off - cx, M[1] + n[1] * off - cy];
    const b = p0[0] * u[0] + p0[1] * u[1];
    const disc = b * b - (p0[0] ** 2 + p0[1] ** 2 - rr * rr);
    if (disc < 0) throw new Error('Celah tidak memotong cincin; ubah AT/TILT');
    const pts = [-1, 1].map((k) => { const t = -b + k * Math.sqrt(disc); return [cx + p0[0] + u[0] * t, cy + p0[1] + u[1] * t]; });
    return pts.sort((q1, q2) => Math.hypot(q1[0] - M[0], q1[1] - M[1]) - Math.hypot(q2[0] - M[0], q2[1] - M[1]))[0];
  };
  const d = GAP / 2;
  const aOut = hit(R, sideA * d), aIn = hit(r, sideA * d);
  const bOut = hit(R, -sideA * d), bIn = hit(r, -sideA * d);

  const arc = (rr, from, to, sweep) => `A${rr} ${rr} 0 ${Math.abs(to - from) > 180 ? 1 : 0} ${sweep} `;
  const ang = (pt) => { const a = angleOf(pt); return a < 0 ? a + 360 : a; };
  const top = `M${P(...polar(R, OPEN))}${arc(R, OPEN, ang(aOut), 0)}${P(...aOut)}L${P(...aIn)}`
    + `${arc(r, ang(aIn), OPEN, 1)}${P(...polar(r, OPEN))}Z`;
  const bottom = `M${P(...bOut)}${arc(R, ang(bOut), 360 - OPEN, 0)}${P(...polar(R, 360 - OPEN))}L${P(...polar(r, 360 - OPEN))}`
    + `${arc(r, 360 - OPEN, ang(bIn), 1)}${P(...bIn)}Z`;

  // Titik terjauh dari pusat kanvas, untuk uji zona aman adaptive icon
  const far = Math.max(
    ...[OPEN, 360 - OPEN, 180].map((a) => { const [x, y] = polar(R, a); return Math.hypot(x - size / 2, y - size / 2); }),
  );
  return { top, bottom, far, cx, cy };
}

/** SVG lengkap. `scale` mengecilkan/membesarkan logo di sekitar tengah kanvas; `bg` null = transparan. */
export function svg({ geo = BASE, scale = 1, bg = null, round = 0, mono = null, size = 1024 }) {
  const { top, bottom } = pieces(geo);
  const g = `<g transform="translate(512 512) scale(${scale}) translate(-512 -512)">`
    + `<path fill="${mono ?? KREM}" d="${top}"/><path fill="${mono ?? BAJA}" d="${bottom}"/></g>`;
  const back = bg ? `<rect width="1024" height="1024" rx="${round}" fill="${bg}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">${back}${g}</svg>\n`;
}

function png(name, source, px) {
  const out = new Resvg(source, { fitTo: { mode: 'width', value: px } }).render().asPng();
  writeFileSync(join(IMG, name), out);
  console.log(`${name.padEnd(32)} ${px}×${px}  ${(out.length / 1024).toFixed(1)} KB`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();

function main() {
  mkdirSync(IMG, { recursive: true });
  mkdirSync(COMPOSER, { recursive: true });

  const { far, top: topPath, bottom: bottomPath, cx, cy } = pieces(BASE);
  // Zona aman Android adaptive icon: lingkaran berdiameter 66% kanvas
  if (far > 0.33 * 1024) throw new Error(`Logo keluar dari zona aman Android (${f(far)} > ${f(0.33 * 1024)})`);

  // Sumber vektor (transparan). iOS tidak punya zona aman selebar Android, jadi lapisan ikon iOS dibuat sedikit lebih besar.
  const logo = svg({});
  const IOS = 1.12;
  writeFileSync(join(IMG, 'logo.svg'), logo);
  writeFileSync(join(COMPOSER, 'logo.svg'), svg({ scale: IOS }));
  console.log(`logo.svg                         vektor, titik terjauh ${f(far)} dari pusat (batas aman ${f(0.33 * 1024)})`);

  // Tanda logo di dalam app (react-native-svg): path yang sama, viewBox dipangkas rapat ke huruf C
  const rad = (a) => (a * Math.PI) / 180;
  const box = { x: cx - BASE.R, y: cy - BASE.R, w: BASE.R + BASE.R * Math.cos(rad(BASE.OPEN)), h: 2 * BASE.R };
  writeFileSync(join(ROOT, 'src/components/logo.generated.ts'),
    `// Dibuat otomatis oleh scripts/gen-logo.mjs (npm run logo). Jangan diedit tangan.\n`
    + `export const LOGO = {\n  viewBox: '${f(box.x)} ${f(box.y)} ${f(box.w)} ${f(box.h)}',\n  aspect: ${f(box.w / box.h)},\n`
    + `  top: '${topPath}',\n  bottom: '${bottomPath}',\n} as const;\n`);
  console.log('logo.generated.ts                tanda logo untuk di dalam app');

  png('icon.png', svg({ bg: SLATE, scale: IOS }), 1024);
  png('android-icon-background.png', `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><rect width="1024" height="1024" fill="${SLATE}"/></svg>`, 1024);
  png('android-icon-foreground.png', svg({}), 1024);
  png('android-icon-monochrome.png', svg({ mono: '#FFFFFF' }), 1024);
  png('splash-icon.png', svg({}), 1024);
  // Favicon kecil: logo dibesarkan dan celahnya dilebarkan supaya tetap terbaca di 64px
  png('favicon.png', svg({ geo: { ...BASE, GAP: 38 }, scale: 1.3, bg: SLATE, round: 200 }), 64);
}
