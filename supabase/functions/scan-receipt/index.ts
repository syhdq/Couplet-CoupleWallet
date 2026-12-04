// Supabase Edge Function: scan-receipt
// Foto struk (JPEG base64) → nama toko, total bayar, tanggal, kategori. Gambar tidak disimpan.
//
// Deploy:   supabase functions deploy scan-receipt
// Secrets:  sama dengan parse-expense (GEMINI_API_KEY, opsional GEMINI_MODEL)
import {
  aiErrorResponse, authorize, callGemini, CATEGORIES, CATEGORY_GUIDE, HEAVY_MODELS, isCategory, json, preflight,
} from '../_shared/ai.ts';

const MAX_BASE64 = 2_500_000; // ±1,8 MB gambar; aplikasi mengecilkan foto ke lebar 1280 px
const MIME = ['image/jpeg', 'image/png', 'image/webp'];
// Satu scan dihitung 3 pemakaian AI (gambar jauh lebih berat daripada teks)
const SCAN_COST = 3;

const SYSTEM_PROMPT = `Kamu membaca foto struk belanja/nota/bukti bayar dari Indonesia.
Kembalikan SATU transaksi pengeluaran.
Aturan:
- is_receipt: false jika gambar bukan struk, nota, invoice, atau bukti pembayaran.
- merchant: nama toko/merchant yang singkat dan rapi (mis. "Indomaret", "Kopi Kenangan", "Shell"),
  tanpa alamat, cabang, atau PT. Jika tidak terbaca, isi "".
- total: total yang benar-benar dibayar dalam Rupiah (integer), sudah termasuk pajak/servis dan
  dikurangi diskon. BUKAN subtotal, BUKAN uang tunai yang diserahkan, BUKAN kembalian.
  Titik dan koma pada angka Indonesia biasanya pemisah ribuan. Jika tidak terbaca, total = 0.
- date: tanggal transaksi format YYYY-MM-DD jika tercetak di struk, jika tidak ada isi "".
- category: pilih salah satu: ${CATEGORIES.filter((c) => c !== 'pemasukan').join(', ')}.
  ${CATEGORY_GUIDE}`;

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    is_receipt: { type: 'BOOLEAN' },
    merchant: { type: 'STRING' },
    total: { type: 'INTEGER' },
    date: { type: 'STRING' },
    category: { type: 'STRING', enum: CATEGORIES.filter((c) => c !== 'pemasukan') },
  },
  required: ['is_receipt', 'merchant', 'total', 'date', 'category'],
};

type Out = { is_receipt: boolean; merchant: string; total: number; date: string; category: string };

/** Tanggal struk dipakai hanya jika masuk akal: tidak di masa depan dan paling lama 90 hari lalu. */
function sanitizeDate(raw: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const d = new Date(`${raw}T12:00:00+07:00`);
  if (Number.isNaN(d.getTime())) return null;
  const now = Date.now();
  if (d.getTime() > now + 36 * 3600_000 || d.getTime() < now - 90 * 86400_000) return null;
  return raw;
}

Deno.serve(async (req) => {
  const early = preflight(req);
  if (early) return early;

  let image = '';
  let mimeType = 'image/jpeg';
  try {
    const body = await req.json();
    image = String(body?.image ?? '');
    mimeType = String(body?.mimeType ?? 'image/jpeg');
  } catch {
    return json({ error: 'bad_request' }, 400);
  }
  if (!image) return json({ error: 'empty_image' }, 400);
  if (image.length > MAX_BASE64) return json({ error: 'image_too_large' }, 413);
  if (!MIME.includes(mimeType)) return json({ error: 'unsupported_image' }, 415);

  const denied = await authorize(req, SCAN_COST);
  if (denied) return denied;

  try {
    const out = await callGemini<Out>({
      system: SYSTEM_PROMPT,
      parts: [{ inlineData: { mimeType, data: image } }, { text: 'Baca struk ini.' }],
      schema: RESPONSE_SCHEMA,
      models: HEAVY_MODELS(),
      timeoutMs: 30000,
    });
    const total = Number.isFinite(out.total) && out.total > 0 ? Math.round(out.total) : null;
    return json({
      isReceipt: out.is_receipt !== false,
      merchant: typeof out.merchant === 'string' ? out.merchant.trim().slice(0, 40) : '',
      total,
      date: typeof out.date === 'string' ? sanitizeDate(out.date) : null,
      categorySlug: isCategory(out.category) && out.category !== 'pemasukan' ? out.category : 'lainnya',
    });
  } catch (e) {
    return aiErrorResponse(e);
  }
});
