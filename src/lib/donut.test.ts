import { describe, expect, it } from 'vitest';

import { donutArcs, placeLabels } from './donut';

const opts = { cx: 100, cy: 100, r: 70, thickness: 20, gap: 4 };

describe('donutArcs', () => {
  it('irisan besar jadi busur, irisan sangat kecil jadi titik', () => {
    const arcs = donutArcs([60, 38, 2], opts);
    expect(arcs.map((a) => a.kind)).toEqual(['arc', 'arc', 'dot']);
  });
  it('panjang busur + ujung bulat + celah = keliling', () => {
    const arcs = donutArcs([1, 1], opts);
    const c = 2 * Math.PI * opts.r;
    const used = arcs.reduce((s, a) => s + (a.kind === 'arc' ? a.dash + opts.thickness + opts.gap : 0), 0);
    expect(used).toBeCloseTo(c, 5);
  });
  it('satu kategori = cincin penuh tanpa celah', () => {
    const arcs = donutArcs([5, 0], opts);
    expect(arcs).toHaveLength(1);
    expect(arcs[0].kind === 'arc' && arcs[0].dash).toBeCloseTo(2 * Math.PI * opts.r, 5);
  });
  it('sudut tengah irisan pertama di kanan atas', () => {
    const [a] = donutArcs([1, 3], opts);
    expect(a.mid).toBeCloseTo(Math.PI / 4, 5);
  });
  it('kosong kalau total nol', () => {
    expect(donutArcs([0, 0], opts)).toEqual([]);
  });
});

describe('placeLabels', () => {
  it('label bersebelahan tidak bertumpuk dan tetap di kanvas', () => {
    const mids = [0.5, 0.55, 0.6, 0.65].map((mid, index) => ({ index, mid }));
    const spots = placeLabels(mids, { cx: 150, cy: 120, radius: 100, height: 240, rowGap: 26 });
    const ys = spots.map((s) => s.y).sort((a, b) => a - b);
    for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(26 - 1e-9);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(13);
    expect(Math.max(...ys)).toBeLessThanOrEqual(240 - 13);
  });
  it('sisi label mengikuti posisinya', () => {
    const spots = placeLabels([{ index: 0, mid: 0 }, { index: 1, mid: Math.PI / 2 }, { index: 2, mid: (3 * Math.PI) / 2 }],
      { cx: 150, cy: 120, radius: 100, height: 240, rowGap: 26 });
    expect(spots.map((s) => s.side)).toEqual(['center', 'right', 'left']);
  });
});
