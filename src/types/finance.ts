export type UserKey = 'A' | 'B';
export type Pemilik = 'all' | 'A' | 'B';
export type UserFilter = 'all' | 'A' | 'B';
export type LapMode = 'gabung' | 'pisah';
export type AkunJenis = 1 | 2 | 3 | 4 | 5;

export interface Akun {
  id: number;
  kode: string;
  nama: string;
  jenis: AkunJenis;
  awal: number;
  pemilik: Pemilik;
}

export interface Orang {
  id: number;
  nama: string;
  pemilik: Pemilik;
}

export interface TrxRow {
  a: number;
  d: number;
  k: number;
}

export interface TrxHP {
  k: 'h' | 'p';
  m: 'b' | 'l';
  no?: string;
  acc: number;
  pay?: Array<{ no: string; amt: number }>;
  fee?: number;
  feeAcc?: number | null;
}

export interface TrxTF {
  fr: number;
  to: number;
  fee: number;
  feeAcc: number | null;
}

export interface Trx {
  id: number;
  tgl: string;
  ket: string;
  jenis: 'u' | 'h' | 'p' | 't' | 's';
  user: UserKey;
  orang: number | null;
  no: string;
  inv?: string;
  ref: string;
  hp?: TrxHP;
  tf?: TrxTF;
  rows: TrxRow[];
}

export interface WishlistItem {
  id: number;
  nama: string;
  target: number;
  ket: string;
}

export interface UserWishlistItem {
  id: number;
  user: UserKey;
  nama: string;
  link: string;
  target: number;
  ket: string;
}

export interface TrxTemplateRow {
  akunId: number;
  side: 'd' | 'k';
}

export interface TrxTemplate {
  id: number;
  user: UserKey;
  nama: string;
  ket: string;
  rows: TrxTemplateRow[];
}

export interface Kriteria {
  kas: number[];
  hutang: number[];
  piutang: number[];
  tabungan: number[];
  anggaran: number[];
  modalAwal: number[];
}

export interface AnggaranItem {
  A: number;
  B: number;
}

export type AutoDebitFreq = 'daily' | 'weekly' | 'monthly';

export interface AutoDebitRule {
  id: number;
  nama: string;
  freq?: AutoDebitFreq; // defaults to 'monthly' for backward compatibility
  day: number; // 1..31 for monthly
  weekday?: number; // 0 (Minggu) .. 6 (Sabtu) for weekly
  user: UserKey;
  ket: string;
  rows: TrxRow[];
  active: boolean;
  startDate?: string; // 'YYYY-MM-DD'
  lastPostedDate?: string; // 'YYYY-MM-DD'
  lastPostedMonth?: string; // 'YYYY-MM'
}

export interface QuickNote {
  id: number;
  user: UserKey;
  tgl: string;
  ket: string;
  nominal: number;
  createdAt: string;
}

export interface FinanceState {
  akun: Akun[];
  orang: Orang[];
  trx: Trx[];
  pins: number[];
  pinsU: { A: number[]; B: number[] };
  wishlist: WishlistItem[];
  userWishlist: UserWishlistItem[];
  templates: TrxTemplate[];
  seq: number;
  users: { A: string; B: string };
  krit: Kriteria;
  anggaran: Record<number, AnggaranItem>;
  autoDebits: AutoDebitRule[];
  quickNotes: QuickNote[];
}

export interface ThemeConfig {
  bg1: string;
  bg2: string;
  card: string;
  ink: string;
  h1: string;
  h2: string;
  gold: string;
  ang: number;
}

export type ViewName =
  | 'home'
  | 'bb'
  | 'bb_detail'
  | 'jurnal'
  | 'tabungan'
  | 'wishlist'
  | 'hp'
  | 'lap'
  | 'dh'
  | 'bn'
  | 'anggaran';

export interface PeriodRange {
  a: string;
  b: string;
}
