// Supabase Edge Function: ask-couplet
// Ringkasan bulanan & tanya-jawab keuangan. Aplikasi mengirim RINGKASAN angka (sudah dijumlah di HP,
// hanya dari data yang boleh dilihat pengguna itu sendiri lewat RLS), bukan isi database. Tidak disimpan.
//
// Deploy:   supabase functions deploy ask-couplet
// Secrets:  sama dengan parse-expense (GEMINI_API_KEY, opsional GEMINI_MODEL)
import { aiErrorResponse, authorize, callGemini, json, preflight } from '../_shared/ai.ts';

const MAX_CONTEXT = 20_000;
const MAX_QUESTION = 300;
const COST = { summary: 2, question: 1 } as const;

const SYSTEM_PROMPT = `Kamu "Couplet", asisten keuangan untuk pasangan suami-istri di Indonesia.
Gaya: hangat, santai, singkat, pakai "kamu"/"kalian", tidak menggurui, tanpa emoji berlebihan (maks 1 per poin).
Aturan:
- Jawab HANYA dari data JSON yang diberikan. Jangan mengarang transaksi, angka, atau nama.
- Angka di data sudah dijumlah; pakai apa adanya. Jika perlu menghitung (selisih, persen, rata-rata), hitung dengan teliti.
- Tulis Rupiah seperti "Rp35.000" atau "Rp1,2 juta".
- "per_orang" berisi nama orang; "Kamu" = pengguna yang bertanya.
- Kategori "Pindah saldo" bukan pengeluaran.
- Jika data tidak cukup untuk menjawab, katakan terus terang apa yang kurang.
- Jangan memberi saran investasi spesifik (saham, kripto, produk tertentu).
- Bahasa Indonesia.`;

const SUMMARY_TASK = `Buat ringkasan bulan ini:
- answer: satu kalimat pembuka yang paling penting (mis. total & arah dibanding bulan lalu di tanggal yang sama).
- points: 3-4 poin pendek (maks 22 kata), berisi: kategori terbesar/yang naik, kebiasaan yang sering muncul,
  status budget/tabungan/tagihan bila ada, dan SATU saran praktis yang spesifik dari data.`;

const QUESTION_TASK = `Jawab pertanyaan pengguna.
- answer: jawaban langsung 1-3 kalimat, sebut angkanya.
- points: 0-3 poin rincian bila membantu (boleh kosong).`;

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    answer: { type: 'STRING' },
    points: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['answer', 'points'],
};

type Out = { answer: string; points: string[] };

Deno.serve(async (req) => {
  const early = preflight(req);
  if (early) return early;

  let mode: 'summary' | 'question' = 'question';
  let question = '';
  let context = '';
  try {
    const body = await req.json();
    mode = body?.mode === 'summary' ? 'summary' : 'question';
    question = String(body?.question ?? '').trim().slice(0, MAX_QUESTION);
    context = JSON.stringify(body?.context ?? null);
  } catch {
    return json({ error: 'bad_request' }, 400);
  }
  if (context === 'null' || context.length > MAX_CONTEXT) return json({ error: 'bad_context' }, 400);
  if (mode === 'question' && !question) return json({ error: 'empty_question' }, 400);

  const denied = await authorize(req, COST[mode]);
  if (denied) return denied;

  try {
    const out = await callGemini<Out>({
      system: SYSTEM_PROMPT,
      parts: [
        { text: `DATA:\n${context}` },
        { text: mode === 'summary' ? SUMMARY_TASK : `${QUESTION_TASK}\n\nPERTANYAAN: ${question}` },
      ],
      schema: RESPONSE_SCHEMA,
      timeoutMs: 20000,
    });
    return json({
      answer: typeof out.answer === 'string' ? out.answer.trim().slice(0, 600) : '',
      points: Array.isArray(out.points)
        ? out.points.filter((p) => typeof p === 'string' && p.trim()).map((p) => p.trim().slice(0, 240)).slice(0, 4)
        : [],
    });
  } catch (e) {
    return aiErrorResponse(e);
  }
});
