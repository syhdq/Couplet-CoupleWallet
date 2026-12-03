import type { CategorySlug } from '@/parser/categories';
import type { TxKind, WalletType } from '@/parser/parseQuickInput';

export type { TxKind, WalletType };

export type Profile = {
  id: string;
  display_name: string;
  avatar_emoji: string;
  default_wallet: WalletType;
};

export type Wallet = {
  id: string;
  type: WalletType;
  owner_id: string | null;
  couple_id: string | null;
  name: string;
  emoji: string;
  monthly_budget: number;
};

export type Transaction = {
  id: string;
  wallet_id: string;
  created_by: string;
  kind: TxKind;
  amount: number;
  category_slug: CategorySlug;
  note: string;
  raw_input: string | null;
  source: 'chat' | 'manual' | 'receipt';
  occurred_at: string;
  created_at: string;
};

export type CoupleInfo = {
  coupleId: string;
  inviteCode: string | null;
  inviteExpiresAt: string | null;
  members: Profile[];
  partner: Profile | null;
};
