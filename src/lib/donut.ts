/**
 * Geometri diagram donat bergaya "irisan terpisah": tiap irisan berujung bulat
 * dengan celah di antaranya; irisan yang terlalu pendek untuk ujung bulat jadi titik.
 * Label kategori melayang di luar cincin, di sudut tengah irisannya.
 */

export type DonutArc =
  | { kind: 'arc'; index: number; mid: number; dash: number; offset: number }
  | { kind: 'dot'; index: number; mid: number; x: number; y: number; radius: number };

/** Sudut dalam radian, 0 = jam 12, searah jarum jam. */
const point = (cx: number, cy: number, r: number, angle: number) => ({
  x: cx + r * Math.sin(angle),
  y: cy - r * Math.cos(angle),
});

/**
 * `dash`/`offset` untuk lingkaran SVG yang sudah diputar −90° (mulai jam 12).
 * Ujung bulat menambah thickness/2 di kedua sisi, jadi dash dikurangi selebar itu.
 */
export function donutArcs(values: number[], opts: { cx: number; cy: number; r: number; thickness: number; gap: number }): DonutArc[] {
  const { cx, cy, r, thickness, gap } = opts;
  const total = values.reduce((s, v) => s + Math.max(0, v), 0);
  if (total <= 0) return [];
  const c = 2 * Math.PI * r;
  const many = values.filter((v) => v > 0).length > 1;
  const g = many ? gap : 0;
  const out: DonutArc[] = [];
  let start = 0;
  values.forEach((v, index) => {
    const len = (Math.max(0, v) / total) * c;
    const mid = ((start + len / 2) / c) * 2 * Math.PI;
    if (len > 0) {
      if (!many) {
        out.push({ kind: 'arc', index, mid, dash: c, offset: 0 });
      } else if (len - g >= thickness) {
        // Geser awal dash sebesar setengah ujung bulat + setengah celah
        out.push({ kind: 'arc', index, mid, dash: Math.max(0.01, len - g - thickness), offset: -(start + g / 2 + thickness / 2) });
      } else {
        const p = point(cx, cy, r, mid);
        out.push({ kind: 'dot', index, mid, x: p.x, y: p.y, radius: Math.max(3, Math.min(thickness, len - g) / 2) });
      }
    }
    start += len;
  });
  return out;
}

export type LabelSpot = { index: number; x: number; y: number; side: 'left' | 'right' | 'center' };

/**
 * Posisi label di sekeliling cincin. Label di sisi yang sama didorong supaya tidak
 * bertumpuk (jarak minimal `rowGap`), lalu dijaga tetap di dalam kanvas.
 */
export function placeLabels(
  mids: { index: number; mid: number }[],
  opts: { cx: number; cy: number; radius: number; height: number; rowGap: number },
): LabelSpot[] {
  const { cx, cy, radius, height, rowGap } = opts;
  const spots: LabelSpot[] = mids.map(({ index, mid }) => {
    const p = point(cx, cy, radius, mid);
    const s = Math.sin(mid);
    return { index, x: p.x, y: p.y, side: Math.abs(s) < 0.35 ? 'center' : s > 0 ? 'right' : 'left' };
  });
  const half = rowGap / 2;
  for (const group of [spots.filter((s) => s.x >= cx), spots.filter((s) => s.x < cx)]) {
    group.sort((a, b) => a.y - b.y);
    for (let i = 0; i < group.length; i++) {
      const min = i === 0 ? half : group[i - 1].y + rowGap;
      group[i].y = Math.max(group[i].y, min);
    }
    // Kalau label terbawah keluar kanvas, dorong kembali ke atas
    for (let i = group.length - 1; i >= 0; i--) {
      const max = i === group.length - 1 ? height - half : group[i + 1].y - rowGap;
      group[i].y = Math.min(group[i].y, max);
    }
  }
  return spots;
}
