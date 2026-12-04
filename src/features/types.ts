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
  /** true = Dompet Pribadi/Bersama utama; false = dompet tambahan (GoPay, DANA, bank, …) */
  is_main: boolean;
  provider: string;
  opening_balance: number;
  archived: boolean;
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
  source: 'chat' | 'manual' | 'receipt' | 'transfer' | 'bill';
  transfer_id: string | null;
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

export type Goal = {
  id: string;
  type: WalletType;
  owner_id: string | null;
  couple_id: string | null;
  name: string;
  emoji: string;
  target: number;
  target_date: string | null;
  archived: boolean;
  created_by: string;
  created_at: string;
};

export type GoalEntry = {
  id: string;
  goal_id: string;
  created_by: string;
  amount: number;
  note: string;
  occurred_at: string;
};

export type Bill = {
  id: string;
  wallet_id: string;
  created_by: string;
  name: string;
  amount: number;
  category_slug: string;
  day_of_month: number;
  next_due: string;
  auto_record: boolean;
  active: boolean;
};
