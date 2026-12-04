// Kenali nama dompet tambahan di kalimat chat, mis. "kopi 25rb pakai gopay".

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** Kata pengantar yang ikut dibuang bersama nama dompet: "pakai gopay", "via dana", "dari ovo". */
const LEAD = ['pakai', 'pake', 'via', 'dari', 'lewat', 'bayar pakai', 'bayar pake', 'bayar via', 'pk'];

type Named = { id: string; name: string };

/** Cari dompet yang namanya disebut utuh di teks. Nama terpanjang menang ("DANA Rumah" > "DANA"). */
export function matchWallet<W extends Named>(text: string, wallets: W[]): W | null {
  const hay = ` ${norm(text)} `;
  let best: W | null = null;
  for (const w of wallets) {
    const name = norm(w.name);
    if (name.length < 2) continue;
    if (hay.includes(` ${name} `) && (!best || name.length > norm(best.name).length)) best = w;
  }
  return best;
}

/** Hapus penyebutan dompet (beserta "pakai/via/…") dari catatan. */
export function stripWalletName(note: string, walletName: string): string {
  const name = norm(walletName).split(' ').map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+');
  if (!name) return note;
  const lead = LEAD.map((l) => l.replace(' ', '\\s+')).join('|');
  const re = new RegExp(`(^|\\s)(?:(?:${lead})\\s+)?${name}(?=\\s|$|[.,!?])`, 'i');
  return note.replace(re, ' ').replace(/\s+/g, ' ').trim();
}
