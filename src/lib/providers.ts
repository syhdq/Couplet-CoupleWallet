// Jenis dompet tambahan. Harus sinkron dengan check constraint wallets.provider (migration 0006).
export type Provider = 'gopay' | 'ovo' | 'dana' | 'shopeepay' | 'linkaja' | 'bank' | 'cash' | 'other';

export type ProviderInfo = { id: Provider; name: string; emoji: string; color: string };

export const PROVIDERS: ProviderInfo[] = [
  { id: 'gopay', name: 'GoPay', emoji: '🟢', color: '#00AED6' },
  { id: 'ovo', name: 'OVO', emoji: '🟣', color: '#7B5CC4' },
  { id: 'dana', name: 'DANA', emoji: '🔵', color: '#2F8FEA' },
  { id: 'shopeepay', name: 'ShopeePay', emoji: '🟠', color: '#EE6A3D' },
  { id: 'linkaja', name: 'LinkAja', emoji: '🔴', color: '#E2473F' },
  { id: 'bank', name: 'Rekening bank', emoji: '🏦', color: '#8FA6C8' },
  { id: 'cash', name: 'Tunai', emoji: '💵', color: '#9CCB9F' },
  { id: 'other', name: 'Lainnya', emoji: '👛', color: '#B9A27A' },
];

const BY_ID = new Map(PROVIDERS.map((p) => [p.id, p]));

export function getProvider(id: string | null | undefined): ProviderInfo {
  return BY_ID.get(id as Provider) ?? BY_ID.get('other')!;
}

export const isProvider = (v: unknown): v is Provider => typeof v === 'string' && BY_ID.has(v as Provider);
