import { CATEGORIES, type CategorySlug } from './categories';
import {
  CATEGORY_KEYWORDS, INCOME_KEYWORDS, PRIVATE_HINTS, SHARED_HINTS, SLANG_AMOUNTS,
} from './keywords';

// Catatan: hindari regex lookbehind & \p{..} agar aman di semua engine JS (Hermes).

export type WalletType = 'private' | 'shared';
export type TxKind = 'expense' | 'income';

export type ParsedInput = {
  amount: number | null;
  kind: TxKind;
  categorySlug: CategorySlug;
  note: string;
  walletHint: WalletType | null;
  /** high = cukup yakin untuk langsung dikonfirmasi; low = sebaiknya minta bantuan AI */
  confidence: 'high' | 'low';
  assumedThousands: boolean;
};

type Span = [number, number];
type AmountToken = { start: number; end: number; value: number; strong: boolean };

const isWordChar = (ch: string | undefined) => !!ch && /[a-z0-9]/i.test(ch);

/** Cari kemunculan kata/frasa utuh (bukan bagian dari kata lain). */
function findPhrase(haystack: string, phrase: string): number {
  let from = 0;
  while (true) {
    const i = haystack.indexOf(phrase, from);
    if (i === -1) return -1;
    if (!isWordChar(haystack[i - 1]) && !isWordChar(haystack[i + phrase.length])) return i;
    from = i + 1;
  }
}

const THOUSANDS_SEP = /^\d{1,3}([.,]\d{3})+$/;
const MULTIPLIER: Record<string, number> = { rb: 1e3, ribu: 1e3, k: 1e3, jt: 1e6, juta: 1e6 };

function toNumber(raw: string, suffix: string | undefined): number {
  const mult = suffix ? MULTIPLIER[suffix.toLowerCase()] : 1;
  if (THOUSANDS_SEP.test(raw)) return Number(raw.replace(/[.,]/g, '')) * mult;
  return Math.round(parseFloat(raw.replace(',', '.')) * mult);
}

function tokenize(text: string): AmountToken[] {
  const tokens: AmountToken[] = [];
  const re = /(^|[^\w.,])(rp\.?\s*)?(\d+(?:[.,]\d+)*)\s*(rb|ribu|k|jt|juta)?(?!\w)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const [full, prefix, rp, raw, suffix] = m;
    const value = toNumber(raw, suffix);
    if (!Number.isFinite(value) || value <= 0) continue;
    const strong = !!suffix || !!rp || /[.,]/.test(raw) || value >= 1000;
    tokens.push({ start: m.index + prefix.length, end: m.index + full.length, value, strong });
  }
  const slang = new RegExp(`(^|[^\\w])(?:(\\d+)\\s*)?(${Object.keys(SLANG_AMOUNTS).join('|')})(?!\\w)`, 'gi');
  while ((m = slang.exec(text))) {
    const [full, prefix, qty, word] = m;
    const start = m.index + prefix.length;
    // angka di depan slang ("2 ceban") milik slang ini, bukan token sendiri
    for (let i = tokens.length - 1; i >= 0; i--) {
      if (tokens[i].start >= start && tokens[i].end <= m.index + full.length) tokens.splice(i, 1);
    }
    tokens.push({
      start, end: m.index + full.length, strong: true,
      value: (qty ? Number(qty) : 1) * SLANG_AMOUNTS[word.toLowerCase()],
    });
  }
  return tokens.sort((a, b) => a.start - b.start);
}

export function parseAmount(text: string): { amount: number; assumedThousands: boolean; spans: Span[] } | null {
  const tokens = tokenize(text);
  const strong = tokens.filter((t) => t.strong);

  if (strong.length > 0) {
    // Gabungkan token yang bersebelahan ("1jt 250rb"), lalu ambil grup terbesar.
    const groups: AmountToken[][] = [];
    for (const t of strong) {
      const last = groups[groups.length - 1];
      const prev = last?.[last.length - 1];
      if (prev && /^\s*$/.test(text.slice(prev.end, t.start))) last.push(t);
      else groups.push([t]);
    }
    const best = groups.reduce((a, b) => (sum(b) > sum(a) ? b : a));
    return { amount: sum(best), assumedThousands: false, spans: best.map((t) => [t.start, t.end]) };
  }

  const small = tokens[tokens.length - 1];
  if (!small) return null;
  return { amount: small.value * 1000, assumedThousands: true, spans: [[small.start, small.end]] };
}

const sum = (ts: AmountToken[]) => ts.reduce((s, t) => s + t.value, 0);

function findCategory(lower: string): CategorySlug {
  let best: { pos: number; len: number; order: number; slug: CategorySlug } | null = null;
  CATEGORY_KEYWORDS.forEach(([slug, words], order) => {
    for (const w of words) {
      const pos = findPhrase(lower, w);
      if (pos === -1) continue;
      const better = !best || pos < best.pos || (pos === best.pos && w.length > best.len) ||
        (pos === best.pos && w.length === best.len && order < best.order);
      if (better) best = { pos, len: w.length, order, slug };
    }
  });
  return (best as { slug: CategorySlug } | null)?.slug ?? 'lainnya';
}

function findHint(lower: string): { hint: WalletType | null; spans: Span[] } {
  for (const [hint, phrases] of [['private', PRIVATE_HINTS], ['shared', SHARED_HINTS]] as const) {
    for (const p of phrases) {
      const pos = findPhrase(lower, p);
      if (pos !== -1) return { hint, spans: [[pos, pos + p.length]] };
    }
  }
  return { hint: null, spans: [] };
}

const TRAILING_FILLERS = new Set(['pakai', 'pake', 'dari', 'ke', 'di', 'dompet', 'uang', 'yang', 'buat', 'untuk', 'rp']);

function buildNote(text: string, remove: Span[]): string {
  let out = '';
  let cursor = 0;
  for (const [s, e] of [...remove].sort((a, b) => a[0] - b[0])) {
    if (s < cursor) continue;
    out += text.slice(cursor, s) + ' ';
    cursor = e;
  }
  out += text.slice(cursor);
  const words = out.replace(/^\s*\+/, '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  while (words.length && TRAILING_FILLERS.has(words[words.length - 1].toLowerCase())) words.pop();
  const note = words.join(' ').replace(/^[\s,.\-:;]+|[\s,.\-:;]+$/g, '');
  return note ? note.charAt(0).toUpperCase() + note.slice(1) : '';
}

export function parseQuickInput(input: string): ParsedInput {
  const text = input.trim();
  const lower = text.toLowerCase();

  const amount = parseAmount(text);
  const { hint, spans: hintSpans } = findHint(lower);
  const isIncome = text.startsWith('+') || INCOME_KEYWORDS.some((w) => findPhrase(lower, w) !== -1);
  const categorySlug: CategorySlug = isIncome ? 'pemasukan' : findCategory(lower);

  return {
    amount: amount?.amount ?? null,
    kind: isIncome ? 'income' : 'expense',
    categorySlug,
    note: buildNote(text, [...(amount?.spans ?? []), ...hintSpans]),
    walletHint: hint,
    confidence: amount && !amount.assumedThousands && categorySlug !== 'lainnya' ? 'high' : 'low',
    assumedThousands: amount?.assumedThousands ?? false,
  };
}

export const CATEGORY_SLUGS = CATEGORIES.map((c) => c.slug);
