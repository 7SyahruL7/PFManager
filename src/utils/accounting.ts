import * as XLSX from 'xlsx';
import type {
  Akun,
  AkunJenis,
  AutoDebitFreq,
  AutoDebitRule,
  FinanceState,
  Kriteria,
  Orang,
  Pemilik,
  PeriodRange,
  QuickNote,
  ThemeConfig,
  Trx,
  UserFilter,
  UserKey,
} from '../types/finance';

export const JENIS: Record<AkunJenis, string> = {
  1: 'Kas / Aset',
  2: 'Hutang',
  3: 'Modal',
  4: 'Pendapatan',
  5: 'Beban',
};

export const GN: Record<keyof Kriteria, string> = {
  kas: 'Akun Kas',
  hutang: 'Akun Hutang',
  piutang: 'Akun Piutang',
  tabungan: 'Akun Tabungan',
  anggaran: 'Akun Anggaran',
  modalAwal: 'Akun Modal Awal',
};

export const fmt = (n: number): string =>
  new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(n || 0);

export const rp = (n: number): string => 'Rp ' + fmt(n);

export const r2 = (x: number): number => Math.round((+x || 0) * 100) / 100;

export const fmDigits = (digits: string): string => {
  const clean = digits.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  if (!clean) return '';
  // Format with Indonesian dot separators directly on string so arbitrary digit lengths never lose precision
  return clean.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

export const parseDigits = (val: string): number => {
  const clean = String(val || '').replace(/\D/g, '');
  if (!clean) return 0;
  return Number(clean) || 0;
};

export const today = (): string => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 6e4)
    .toISOString()
    .slice(0, 10);
};

export const tgl = (s: string): string => {
  if (!s) return '';
  const [a, b, c] = s.split('-');
  return c && b && a ? `${c}/${b}/${a}` : s;
};

export const addDays = (s: string, n: number): string => {
  const d = new Date(s + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export const byKode = (a: Akun, b: Akun): number => {
  const ka = String(a.kode || '').trim();
  const kb = String(b.kode || '').trim();
  return (
    ka.localeCompare(kb, 'id', { numeric: true, sensitivity: 'base' }) ||
    ka.length - kb.length ||
    a.id - b.id
  );
};

export const sortAkunByKode = (list: Akun[]): Akun[] => [...list].sort(byKode);

export const lbl = (a: Akun): string => `[${a.kode}] ${a.nama}`;

export const debitNormal = (a: Akun): boolean => a.jenis === 1 || a.jenis === 5;

export const uName = (S: FinanceState, u: UserKey | string): string =>
  u === 'B' ? S.users.B || 'User B' : S.users.A || 'User A';

export const pemilikLabel = (S: FinanceState, p: Pemilik | undefined): string =>
  p === 'A'
    ? uName(S, 'A')
    : p === 'B'
      ? uName(S, 'B')
      : `Gabungan (${uName(S, 'A')} & ${uName(S, 'B')})`;

export const isAccountAllowedForUser = (
  akun: Akun,
  pencatatUser: UserKey
): boolean => {
  const p = akun.pemilik || 'all';
  if (p === 'all') return true;
  return p === pencatatUser;
};

export const isOrangAllowedForUser = (
  orang: Orang,
  pencatatUser: UserKey
): boolean => {
  const p = orang.pemilik || 'all';
  if (p === 'all') return true;
  return p === pencatatUser;
};

export const matchUser = (tUser: UserKey | undefined, filterMode: UserFilter): boolean => {
  if (!filterMode || filterMode === 'all') return true;
  return (tUser || 'A') === filterMode;
};

export function createDefaultState(): FinanceState {
  const akun: Akun[] = [
    { id: 1, kode: '101', nama: 'Kas', jenis: 1, awal: 0, pemilik: 'all' },
    { id: 2, kode: '102', nama: 'Piutang Usaha', jenis: 1, awal: 0, pemilik: 'all' },
    { id: 3, kode: '201', nama: 'Hutang Usaha', jenis: 2, awal: 0, pemilik: 'all' },
    { id: 4, kode: '301', nama: 'Modal', jenis: 3, awal: 0, pemilik: 'all' },
    { id: 5, kode: '401', nama: 'Pendapatan', jenis: 4, awal: 0, pemilik: 'all' },
    { id: 6, kode: '501', nama: 'Beban', jenis: 5, awal: 0, pemilik: 'all' },
  ];
  return {
    akun,
    orang: [],
    trx: [],
    pins: [],
    pinsU: { A: [], B: [] },
    wishlist: [],
    userWishlist: [],
    templates: [],
    seq: 20,
    users: { A: 'User A', B: 'User B' },
    krit: {
      kas: [1],
      hutang: [3],
      piutang: [2],
      tabungan: [],
      anggaran: [],
      modalAwal: [4],
    },
    anggaran: {},
    autoDebits: [],
    quickNotes: [],
  };
}

const memStore = new Map<string, string>();

function storageGet(key: string): string | null {
  try {
    const val = localStorage.getItem(key);
    if (val !== null) return val;
  } catch {
    // ignore storage access errors in restricted iframes
  }
  return memStore.get(key) ?? null;
}

function storageSet(key: string, value: string): void {
  memStore.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore storage quota/access errors
  }
}

function storageRemove(key: string): void {
  memStore.delete(key);
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function loadState(): FinanceState {
  let raw: Partial<FinanceState> | null = null;
  try {
    raw = JSON.parse(storageGet('keu1') || 'null');
  } catch {
    raw = null;
  }
  if (!raw || !Array.isArray(raw.akun)) {
    return createDefaultState();
  }
  const akun: Akun[] = sortAkunByKode(
    raw.akun.map((a) => ({
      ...a,
      pemilik: a.pemilik || 'all',
    }))
  );
  const trx: Trx[] = Array.isArray(raw.trx)
    ? raw.trx.map((t) => ({
        ...t,
        user: t.user === 'B' ? 'B' : 'A',
      }))
    : [];
  const krit: Kriteria = raw.krit
    ? {
        kas: Array.isArray(raw.krit.kas) ? raw.krit.kas : [],
        hutang: Array.isArray(raw.krit.hutang) ? raw.krit.hutang : [],
        piutang: Array.isArray(raw.krit.piutang) ? raw.krit.piutang : [],
        tabungan: Array.isArray(raw.krit.tabungan) ? raw.krit.tabungan : [],
        anggaran: Array.isArray(raw.krit.anggaran) ? raw.krit.anggaran : [],
        modalAwal: Array.isArray(raw.krit.modalAwal) ? raw.krit.modalAwal : [],
      }
    : {
        kas: akun
          .filter(
            (a) =>
              a.jenis === 1 &&
              !/piutang/i.test(a.nama) &&
              /kas|bank|dompet|wallet|tunai/i.test(a.nama)
          )
          .map((a) => a.id),
        hutang: akun.filter((a) => a.jenis === 2).map((a) => a.id),
        piutang: akun
          .filter((a) => a.jenis === 1 && /piutang/i.test(a.nama))
          .map((a) => a.id),
        tabungan: [],
        anggaran: [],
        modalAwal: akun.filter((a) => a.jenis === 3).slice(0, 1).map((a) => a.id),
      };
  const anggaran: FinanceState['anggaran'] = {};
  if (raw.anggaran && typeof raw.anggaran === 'object') {
    for (const [k, v] of Object.entries(raw.anggaran)) {
      const id = Number(k);
      if (Number.isFinite(id) && v && typeof v === 'object') {
        anggaran[id] = {
          A: Number((v as { A?: unknown }).A) || 0,
          B: Number((v as { B?: unknown }).B) || 0,
        };
      }
    }
  }
  return {
    akun,
    orang: Array.isArray(raw.orang)
      ? raw.orang.map((o) => ({
          ...o,
          pemilik: o.pemilik || 'all',
        }))
      : [],
    trx,
    pins: Array.isArray(raw.pins) ? raw.pins.filter((id) => akun.some((a) => a.id === id)) : [],
    pinsU: (() => {
      const legacyPins = Array.isArray(raw.pins)
        ? raw.pins.filter((id) => akun.some((a) => a.id === id))
        : [];
      const rawPinsU =
        raw.pinsU && typeof raw.pinsU === 'object' ? raw.pinsU : null;
      const filterIds = (arr: unknown) =>
        (Array.isArray(arr) ? arr : legacyPins).filter((id): id is number =>
          akun.some((a) => a.id === id)
        );
      return {
        A: filterIds(rawPinsU?.A),
        B: filterIds(rawPinsU?.B),
      };
    })(),
    wishlist: Array.isArray(raw.wishlist)
      ? raw.wishlist.map((w) => ({
          id: Number(w.id) || 0,
          nama: String(w.nama || ''),
          target: Number(w.target) || 0,
          ket: typeof w.ket === 'string' ? w.ket : '',
        }))
      : [],
    userWishlist: Array.isArray(raw.userWishlist)
      ? raw.userWishlist.map((w) => ({
          id: Number(w.id) || 0,
          user: w.user === 'B' ? 'B' : 'A',
          nama: String(w.nama || ''),
          link: typeof w.link === 'string' ? w.link : '',
          target: Number(w.target) || 0,
          ket: typeof w.ket === 'string' ? w.ket : '',
        }))
      : [],
    templates: Array.isArray(raw.templates) ? raw.templates : [],
    seq: typeof raw.seq === 'number' ? raw.seq : 20,
    users: raw.users || { A: 'User A', B: 'User B' },
    krit,
    anggaran,
    autoDebits: Array.isArray(raw.autoDebits)
      ? raw.autoDebits.map((r) => {
          const freq: AutoDebitFreq =
            r.freq === 'daily' || r.freq === 'weekly' ? r.freq : 'monthly';
          const rawWd = Number(r.weekday);
          const weekday =
            Number.isFinite(rawWd) && rawWd >= 0 && rawWd <= 6 ? Math.round(rawWd) : 1;
          return {
            ...r,
            freq,
            weekday,
            user: r.user === 'B' ? 'B' : 'A',
            day: Math.min(31, Math.max(1, Number(r.day) || 1)),
            active: r.active !== false,
            rows: Array.isArray(r.rows) ? r.rows : [],
          };
        })
      : [],
    quickNotes: Array.isArray(raw.quickNotes)
      ? raw.quickNotes.map((n) => ({
          ...n,
          user: n.user === 'B' ? 'B' : 'A',
          nominal: Number(n.nominal) || 0,
        }))
      : [],
  };
}

let gasSyncTimer: ReturnType<typeof setTimeout> | null = null;

export function isGasEnvironment(): boolean {
  return typeof window !== 'undefined' && Boolean((window as { google?: { script?: { run?: unknown } } }).google?.script?.run);
}

export function syncToGoogleScript(): void {
  if (!isGasEnvironment()) return;
  if (gasSyncTimer) clearTimeout(gasSyncTimer);
  gasSyncTimer = setTimeout(() => {
    try {
      const payload = JSON.stringify({
        keu1: JSON.parse(storageGet('keu1') || 'null'),
        keu_theme: JSON.parse(storageGet('keu_theme') || 'null'),
        keu_auth_v2: JSON.parse(storageGet('keu_auth_v2') || 'null'),
        keu_auth: JSON.parse(storageGet('keu_auth') || 'null'),
      });
      const g = (window as unknown as {
        google: {
          script: {
            run: {
              withFailureHandler: (cb: () => void) => {
                saveAllData?: (s: string) => void;
              };
            };
          };
        };
      }).google;
      g.script.run.withFailureHandler(() => {}).saveAllData?.(payload);
    } catch {
      // ignore GAS sync errors
    }
  }, 450);
}

export function loadFromGoogleScript(): Promise<{
  hydrated: boolean;
}> {
  return new Promise((resolve) => {
    if (!isGasEnvironment()) {
      resolve({ hydrated: false });
      return;
    }
    try {
      const g = (window as unknown as {
        google: {
          script: {
            run: {
              withSuccessHandler: (cb: (raw: string | null) => void) => {
                withFailureHandler: (cb: () => void) => {
                  loadAllData?: () => void;
                };
              };
            };
          };
        };
      }).google;
      g.script.run
        .withSuccessHandler((raw) => {
          if (!raw) {
            resolve({ hydrated: false });
            return;
          }
          try {
            const parsed = JSON.parse(raw) as {
              keu1?: unknown;
              keu_theme?: unknown;
              keu_auth_v2?: unknown;
              keu_auth?: unknown;
            };
            let changed = false;
            if (parsed.keu1 && !storageGet('keu1')) {
              storageSet('keu1', JSON.stringify(parsed.keu1));
              changed = true;
            } else if (parsed.keu1 && Array.isArray((parsed.keu1 as { trx?: unknown[] }).trx)) {
              const localRaw = JSON.parse(storageGet('keu1') || 'null') as { seq?: number } | null;
              const remoteSeq = Number((parsed.keu1 as { seq?: number }).seq) || 0;
              const localSeq = Number(localRaw?.seq) || 0;
              if (!localRaw || remoteSeq > localSeq) {
                storageSet('keu1', JSON.stringify(parsed.keu1));
                changed = true;
              }
            }
            if (parsed.keu_theme) {
              storageSet('keu_theme', JSON.stringify(parsed.keu_theme));
              changed = true;
            }
            if (parsed.keu_auth_v2) {
              storageSet('keu_auth_v2', JSON.stringify(parsed.keu_auth_v2));
              changed = true;
            }
            if (parsed.keu_auth) {
              storageSet('keu_auth', JSON.stringify(parsed.keu_auth));
            }
            resolve({ hydrated: changed });
          } catch {
            resolve({ hydrated: false });
          }
        })
        .withFailureHandler(() => resolve({ hydrated: false }))
        .loadAllData?.();
    } catch {
      resolve({ hydrated: false });
    }
  });
}

export function saveState(state: FinanceState): void {
  storageSet('keu1', JSON.stringify(state));
  syncToGoogleScript();
}

export function getAkun(S: FinanceState, id: number): Akun | undefined {
  return S.akun.find((a) => a.id === id);
}

const shouldIncludeAwal = (a: Akun, userFilter: UserFilter): boolean =>
  userFilter === 'all' || a.pemilik === userFilter;

export function getModalAwalAccId(S: FinanceState): number | null {
  const list = S.krit?.modalAwal || [];
  for (const id of list) {
    if (S.akun.some((a) => a.id === id)) return id;
  }
  return null;
}

export function getModalAwalAccount(
  S: FinanceState,
  excludeAccId?: number
): Akun | undefined {
  const byKritId = getModalAwalAccId(S);
  if (byKritId && byKritId !== excludeAccId) {
    const acc = getAkun(S, byKritId);
    if (acc) return acc;
  }
  return sortAkunByKode(S.akun).find(
    (a) => a.jenis === 3 && a.id !== excludeAccId
  );
}

export function getModalAwalOffset(
  S: FinanceState,
  targetAcc: Akun,
  userFilter: UserFilter
): number {
  const modalId = getModalAwalAccId(S);
  if (!modalId || targetAcc.id !== modalId) return 0;
  let netCredit = 0;
  for (const other of S.akun) {
    if (other.id === modalId) continue;
    const rawAwal = Number(other.awal) || 0;
    if (!rawAwal) continue;
    if (!shouldIncludeAwal(other, userFilter)) continue;
    netCredit += debitNormal(other) ? rawAwal : -rawAwal;
  }
  return debitNormal(targetAcc) ? -netCredit : netCredit;
}

export function ledger(
  S: FinanceState,
  id: number,
  userFilter: UserFilter = 'all'
): { saldo: number; out: Array<{ t: Trx; r: { a: number; d: number; k: number }; s: number }> } {
  const a = getAkun(S, id);
  if (!a) return { saldo: 0, out: [] };
  let s =
    (shouldIncludeAwal(a, userFilter) ? a.awal || 0 : 0) +
    getModalAwalOffset(S, a, userFilter);
  const out: Array<{ t: Trx; r: { a: number; d: number; k: number }; s: number }> = [];
  [...S.trx]
    .filter((t) => matchUser(t.user, userFilter))
    .sort((x, y) => x.tgl.localeCompare(y.tgl) || x.id - y.id)
    .forEach((t) =>
      t.rows.forEach((r) => {
        if (r.a === id) {
          s += debitNormal(a) ? r.d - r.k : r.k - r.d;
          out.push({ t, r, s });
        }
      })
    );
  return { saldo: s, out };
}

export function saldoAt(
  S: FinanceState,
  a: Akun,
  dt: string,
  userFilter: UserFilter = 'all'
): number {
  let s =
    (shouldIncludeAwal(a, userFilter) ? a.awal || 0 : 0) +
    getModalAwalOffset(S, a, userFilter);
  S.trx.forEach((t) => {
    if (t.tgl <= dt && matchUser(t.user, userFilter)) {
      t.rows.forEach((r) => {
        if (r.a === a.id) {
          s += debitNormal(a) ? r.d - r.k : r.k - r.d;
        }
      });
    }
  });
  return s;
}

export function mut(
  S: FinanceState,
  a: Akun,
  per: PeriodRange,
  userFilter: UserFilter = 'all'
): number {
  let s = 0;
  S.trx.forEach((t) => {
    if (t.tgl >= per.a && t.tgl <= per.b && matchUser(t.user, userFilter)) {
      t.rows.forEach((r) => {
        if (r.a === a.id) {
          s += debitNormal(a) ? r.d - r.k : r.k - r.d;
        }
      });
    }
  });
  return s;
}

export function flow(
  S: FinanceState,
  pid: number,
  kind: 'h' | 'p',
  userFilter: UserFilter = 'all'
) {
  let tot = 0;
  const out: Array<{ t: Trx; d: number; k: number; s: number }> = [];
  [...S.trx]
    .filter((t) => t.orang === pid && matchUser(t.user, userFilter))
    .sort((x, y) => x.tgl.localeCompare(y.tgl) || x.id - y.id)
    .forEach((t) =>
      t.rows.forEach((r) => {
        const a = getAkun(S, r.a);
        if (!a) return;
        if (kind === 'p' && S.krit.piutang.includes(a.id)) {
          tot += r.d - r.k;
          out.push({ t, d: r.d, k: r.k, s: tot });
        }
        if (kind === 'h' && S.krit.hutang.includes(a.id)) {
          tot += r.k - r.d;
          out.push({ t, d: r.d, k: r.k, s: tot });
        }
      })
    );
  return { saldo: tot, out };
}

export interface InvSummary {
  k: 'h' | 'p';
  orang: number;
  inv: string;
  tgl: string;
  ket: string;
  user: UserKey;
  accId: number;
  total: number;
  paid: number;
  saldo: number;
}

export function invs(
  S: FinanceState,
  kind: 'h' | 'p',
  userFilter: UserFilter = 'all'
): InvSummary[] {
  const M: Record<string, InvSummary> = {};
  [...S.trx]
    .filter((t) => matchUser(t.user, userFilter))
    .sort((x, y) => x.tgl.localeCompare(y.tgl) || x.id - y.id)
    .forEach((t) => {
      if (t.hp) {
        if (t.hp.k !== kind) return;
        if (t.hp.m === 'b') {
          const r = t.rows.find((q) => q.a === t.hp!.acc);
          const v = r ? r.d + r.k : 0;
          const invNo = t.hp.no || t.no || '';
          M[t.orang + '|' + invNo] = {
            k: kind,
            orang: t.orang || 0,
            inv: invNo,
            tgl: t.tgl,
            ket: t.ket || '',
            user: t.user || 'A',
            accId: t.hp.acc,
            total: v,
            paid: 0,
            saldo: v,
          };
        } else if (t.hp.pay) {
          t.hp.pay.forEach((p) => {
            const m = M[t.orang + '|' + p.no];
            if (m) {
              m.paid += p.amt;
              m.saldo -= p.amt;
            }
          });
        }
        return;
      }
      if (!t.orang) return;
      t.rows.forEach((r) => {
        const a = getAkun(S, r.a);
        if (!a) return;
        let v = 0;
        if (kind === 'p' && S.krit.piutang.includes(a.id)) v = r.d - r.k;
        else if (kind === 'h' && S.krit.hutang.includes(a.id)) v = r.k - r.d;
        else return;
        const key = t.orang + '|' + (t.inv || '');
        const m =
          M[key] ||
          (M[key] = {
            k: kind,
            orang: t.orang!,
            inv: t.inv || '',
            tgl: t.tgl,
            ket: t.ket || '',
            user: t.user || 'A',
            accId: a.id,
            total: 0,
            paid: 0,
            saldo: 0,
          });
        if (v > 0) m.total += v;
        else m.paid -= v;
        m.saldo += v;
        if (t.tgl < m.tgl) m.tgl = t.tgl;
        if (!m.ket && t.ket) m.ket = t.ket;
      });
    });
  return Object.values(M);
}

export function tabunganUserBreakdown(S: FinanceState): {
  A: number;
  B: number;
  saldoAwal: number;
  total: number;
} {
  if (!S.krit.tabungan.length) {
    return { A: 0, B: 0, saldoAwal: 0, total: 0 };
  }
  const accs = S.krit.tabungan
    .map((id) => getAkun(S, id))
    .filter((a): a is Akun => Boolean(a));
  let A = 0;
  let B = 0;
  let saldoAwal = 0;
  accs.forEach((a) => {
    A += ledger(S, a.id, 'A').saldo;
    B += ledger(S, a.id, 'B').saldo;
    if (!a.pemilik || a.pemilik === 'all') {
      saldoAwal += a.awal || 0;
    }
  });
  return { A, B, saldoAwal, total: A + B + saldoAwal };
}

export function totalTabunganBersama(S: FinanceState): number {
  return tabunganUserBreakdown(S).total;
}

export function nextNo(S: FinanceState, k: 'h' | 'p', d: string): string {
  const p = (k === 'h' ? 'H' : 'P') + '-' + d.slice(5, 7) + d.slice(2, 4) + '-';
  let n = 0;
  S.trx.forEach((t) => {
    const x = t.no;
    if (x && x.startsWith(p)) {
      n = Math.max(n, parseInt(x.slice(p.length), 10) || 0);
    }
  });
  return p + String(n + 1).padStart(4, '0');
}

export function sumJ(S: FinanceState, j: AkunJenis, uf: UserFilter = 'all'): number {
  return S.akun
    .filter((a) => a.jenis === j)
    .reduce((s, a) => s + ledger(S, a.id, uf).saldo, 0);
}

export function netw(S: FinanceState, uf: UserFilter = 'all'): number {
  return sumJ(S, 1, uf) - sumJ(S, 2, uf);
}

export function mk(S: FinanceState, a: string, b: string, uf: UserFilter = 'all') {
  let m = 0;
  let k = 0;
  S.trx.forEach((t) => {
    if (t.tgl >= a && t.tgl <= b && matchUser(t.user, uf)) {
      t.rows.forEach((r) => {
        const x = getAkun(S, r.a);
        if (!x) return;
        if (x.jenis === 4) m += r.k - r.d;
        if (x.jenis === 5) k += r.d - r.k;
      });
    }
  });
  return { m, k };
}

export function getBudgetPeriodFactor(per: PeriodRange): {
  factor: number;
  label: string;
} {
  if (!per.a || !per.b || per.b < per.a) {
    return { factor: 1, label: '1 bulan' };
  }
  const daysN = Math.max(
    1,
    Math.round((new Date(per.b).getTime() - new Date(per.a).getTime()) / 864e5) + 1
  );
  const ymA = per.a.slice(0, 7);
  const ymB = per.b.slice(0, 7);
  if (ymA === ymB) {
    if (per.a.endsWith('-01') || daysN >= 25) {
      return { factor: 1, label: '1 bulan' };
    }
    return { factor: daysN / 30, label: `${daysN} hari (prorata)` };
  }
  if (per.a.endsWith('-01')) {
    const [yA, mA] = ymA.split('-').map(Number);
    const [yB, mB] = ymB.split('-').map(Number);
    const months = Math.max(1, (yB - yA) * 12 + (mB - mA) + 1);
    return { factor: months, label: `${months} bulan` };
  }
  if (daysN <= 20) {
    return { factor: daysN / 30, label: `${daysN} hari (prorata)` };
  }
  const approxMonths = Math.max(0.1, Math.round((daysN / 30) * 10) / 10);
  return { factor: approxMonths, label: `~${approxMonths} bulan` };
}

export function getAccountMonthlyBudget(
  S: FinanceState,
  a: Akun,
  uf: UserFilter
): number {
  const entry = S.anggaran?.[a.id] || { A: 0, B: 0 };
  const p = a.pemilik || 'all';
  if (uf === 'A') return p === 'B' ? 0 : Number(entry.A) || 0;
  if (uf === 'B') return p === 'A' ? 0 : Number(entry.B) || 0;
  if (p === 'A') return Number(entry.A) || 0;
  if (p === 'B') return Number(entry.B) || 0;
  return (Number(entry.A) || 0) + (Number(entry.B) || 0);
}

export function getAccountBudgetForPeriod(
  S: FinanceState,
  a: Akun,
  per: PeriodRange,
  uf: UserFilter
): number {
  const monthly = getAccountMonthlyBudget(S, a, uf);
  if (monthly <= 0) return 0;
  const { factor } = getBudgetPeriodFactor(per);
  return Math.round(monthly * factor);
}

/* Auto Debit helpers */
export const WEEKDAY_NAMES = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

export function getWeekdayOfIso(isoDate: string): number {
  const d = new Date(isoDate + 'T00:00:00Z');
  return Number.isNaN(d.getTime()) ? 1 : d.getUTCDay();
}

export function getAutoDebitFreq(rule: AutoDebitRule): AutoDebitFreq {
  return rule.freq === 'daily' || rule.freq === 'weekly' ? rule.freq : 'monthly';
}

export function formatAutoDebitScheduleLabel(rule: AutoDebitRule): string {
  const freq = getAutoDebitFreq(rule);
  if (freq === 'daily') return 'Setiap hari (Harian)';
  if (freq === 'weekly') {
    const wd = typeof rule.weekday === 'number' && rule.weekday >= 0 && rule.weekday <= 6
      ? rule.weekday
      : 1;
    return `Setiap hari ${WEEKDAY_NAMES[wd]} (Mingguan)`;
  }
  return `Tanggal ${rule.day} tiap bulan`;
}

export function getScheduledDateForMonth(
  year: number,
  month1to12: number,
  day: number
): string {
  const maxDay = new Date(year, month1to12, 0).getDate();
  const clamped = Math.min(Math.max(1, Math.round(day) || 1), maxDay);
  return `${year}-${String(month1to12).padStart(2, '0')}-${String(clamped).padStart(2, '0')}`;
}

export function buildAutoDebitTrx(
  rule: AutoDebitRule,
  tglStr: string,
  id: number
): Trx {
  return {
    id,
    tgl: tglStr,
    ket: rule.ket ? `${rule.nama} · ${rule.ket}` : rule.nama,
    jenis: 'u',
    user: rule.user === 'B' ? 'B' : 'A',
    orang: null,
    no: '',
    ref: 'AUTODEBIT',
    rows: rule.rows.map((r) => ({ a: r.a, d: r.d, k: r.k })),
  };
}

export function processDueAutoDebits(
  S: FinanceState,
  todayStr: string = today()
): { nextState: FinanceState; postedNames: string[] } {
  if (!S.autoDebits || !S.autoDebits.length) {
    return { nextState: S, postedNames: [] };
  }
  const [yStr, mStr] = todayStr.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const currYM = `${yStr}-${mStr}`;
  if (!year || !month) return { nextState: S, postedNames: [] };

  let seq = S.seq;
  const newTrx: Trx[] = [];
  const postedNames: string[] = [];

  const nextRules = S.autoDebits.map((rule) => {
    if (!rule.active) return rule;
    const validRows = rule.rows.filter((r) => getAkun(S, r.a) && (r.d > 0 || r.k > 0));
    const sumD = validRows.reduce((s, r) => s + r.d, 0);
    const sumK = validRows.reduce((s, r) => s + r.k, 0);
    if (validRows.length < 2 || sumD <= 0 || Math.round((sumD - sumK) * 100) !== 0) {
      return rule;
    }

    const freq = getAutoDebitFreq(rule);

    if (freq === 'daily' || freq === 'weekly') {
      const targetWd =
        typeof rule.weekday === 'number' && rule.weekday >= 0 && rule.weekday <= 6
          ? rule.weekday
          : 1;
      let cursor = rule.lastPostedDate
        ? addDays(rule.lastPostedDate, 1)
        : rule.startDate || todayStr;
      if (rule.startDate && cursor < rule.startDate) {
        cursor = rule.startDate;
      }
      if (cursor > todayStr) return rule;

      let count = 0;
      let latestPosted = rule.lastPostedDate;
      let guard = 0;
      while (cursor <= todayStr && guard < 366) {
        guard += 1;
        const shouldPost =
          freq === 'daily' || getWeekdayOfIso(cursor) === targetWd;
        if (shouldPost) {
          seq += 1;
          newTrx.push(buildAutoDebitTrx(rule, cursor, seq));
          latestPosted = cursor;
          count += 1;
        }
        cursor = addDays(cursor, 1);
      }

      if (count === 0) return rule;
      postedNames.push(count > 1 ? `${rule.nama} (${count}x)` : rule.nama);
      return {
        ...rule,
        lastPostedDate: latestPosted,
        lastPostedMonth: latestPosted ? latestPosted.slice(0, 7) : rule.lastPostedMonth,
      };
    }

    // Monthly schedule
    if (
      rule.lastPostedMonth === currYM ||
      (rule.lastPostedDate && rule.lastPostedDate.slice(0, 7) === currYM)
    ) {
      return rule;
    }

    const scheduledDate = getScheduledDateForMonth(year, month, rule.day);
    if (scheduledDate > todayStr) return rule;
    if (rule.startDate && scheduledDate < rule.startDate) return rule;

    seq += 1;
    newTrx.push(buildAutoDebitTrx(rule, scheduledDate, seq));
    postedNames.push(rule.nama);
    return {
      ...rule,
      lastPostedDate: scheduledDate,
      lastPostedMonth: currYM,
    };
  });

  if (!newTrx.length) {
    return { nextState: S, postedNames: [] };
  }

  return {
    nextState: {
      ...S,
      seq,
      trx: [...S.trx, ...newTrx],
      autoDebits: nextRules,
    },
    postedNames,
  };
}

export function createQuickNoteId(seq: number): number {
  return Math.max(seq + 1, Date.now());
}

export function normalizeSafeWishlistUrl(raw: string): { ok: boolean; url: string } {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return { ok: true, url: '' };
  if (/\s/.test(trimmed)) return { ok: false, url: '' };
  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false, url: '' };
    }
    if (!parsed.hostname || (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost')) {
      return { ok: false, url: '' };
    }
    return { ok: true, url: parsed.toString() };
  } catch {
    return { ok: false, url: '' };
  }
}

export function formatWishlistHost(raw: string): string {
  const res = normalizeSafeWishlistUrl(raw);
  if (!res.ok || !res.url) return '';
  try {
    return new URL(res.url).hostname.replace(/^www\./i, '');
  } catch {
    return res.url;
  }
}

export type { QuickNote };

/* Theme helpers */
const TK = 'keu_theme';
export const DEFAULT_THEME: ThemeConfig = {
  bg1: '#F9F5ED',
  bg2: '#F1EADC',
  card: '#FCFAF6',
  ink: '#10203D',
  h1: '#17315C',
  h2: '#0D1F3C',
  gold: '#FFD60A',
  ang: 180,
};

export const THEME_PRESETS: Array<[string, Omit<ThemeConfig, 'ang'>]> = [
  [
    'Navy & Kuning',
    {
      bg1: '#F9F5ED',
      bg2: '#F1EADC',
      card: '#FCFAF6',
      ink: '#10203D',
      h1: '#17315C',
      h2: '#0D1F3C',
      gold: '#FFD60A',
    },
  ],
  [
    'Marun',
    {
      bg1: '#FBF4F2',
      bg2: '#F3E2DD',
      card: '#FFFBFA',
      ink: '#3B0F14',
      h1: '#B02A37',
      h2: '#5C1018',
      gold: '#FFD60A',
    },
  ],
  [
    'Zamrud',
    {
      bg1: '#F3F8F4',
      bg2: '#E2EFE6',
      card: '#FBFDFB',
      ink: '#0F2A1D',
      h1: '#1F7A4D',
      h2: '#0B3D26',
      gold: '#FFD60A',
    },
  ],
  [
    'Samudra',
    {
      bg1: '#F0F8FB',
      bg2: '#DCEEF5',
      card: '#FAFDFE',
      ink: '#0A2A3A',
      h1: '#0E7CA8',
      h2: '#083A52',
      gold: '#FFC800',
    },
  ],
];

export function loadTheme(): ThemeConfig {
  try {
    return Object.assign(
      {},
      DEFAULT_THEME,
      JSON.parse(storageGet(TK) || 'null') || {}
    );
  } catch {
    return { ...DEFAULT_THEME };
  }
}

export function saveTheme(T: ThemeConfig): void {
  storageSet(TK, JSON.stringify(T));
  syncToGoogleScript();
}

const hx = (c: string) =>
  [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) || 0);

const mixc = (a: string, b: string, t: number) => {
  const x = hx(a);
  const y = hx(b);
  return (
    '#' +
    x
      .map((v, i) =>
        Math.round(v + (y[i] - v) * t)
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
  );
};

const lum = (c: string) => {
  const q = hx(c);
  return (0.299 * q[0] + 0.587 * q[1] + 0.114 * q[2]) / 255;
};

export function applyThemeVars(T: ThemeConfig): void {
  const r = document.documentElement.style;
  const set = (k: string, v: string) => r.setProperty(k, v);
  const ht = lum(mixc(T.h1, T.h2, 0.5)) > 0.62 ? '#10203D' : '#FFFFFF';
  set('--bg1', T.bg1);
  set('--bg2', T.bg2);
  set('--bg', mixc(T.bg1, T.bg2, 0.5));
  set('--card', T.card);
  set('--ink', T.ink);
  set('--mut', mixc(T.ink, T.card, 0.42));
  set('--line', mixc(T.card, T.ink, 0.12));
  set('--inp', mixc(T.card, T.ink, 0.05));
  set('--gold', T.gold);
  set('--h1', T.h1);
  set('--h2', T.h2);
  set('--hero', T.h2);
  set('--herog', `linear-gradient(160deg, ${T.h1}, ${T.h2})`);
  set('--ht', ht);
  set('--acc', T.h2);
  set('--onacc', ht);
  document.body.style.background = `linear-gradient(${T.ang}deg, ${T.bg1}, ${T.bg2}) fixed`;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('keu-theme-change', { detail: T }));
  }
}

/* Auth helpers (Dual User A & User B) */
const AU = 'keu_auth';
const AU2 = 'keu_auth_v2';
const ASESS = 'keu_logged_in';

export interface AuthRecord {
  u: string;
  h: string;
}

export interface AuthUsersMap {
  A: AuthRecord;
  B: AuthRecord;
}

export async function shaHash(s: string): Promise<string> {
  try {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return [...new Uint8Array(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    let x = 0;
    for (const c of s) x = (x * 31 + c.charCodeAt(0)) | 0;
    return 'f' + x;
  }
}

export function authGet(): { u: string; h: string } | null {
  try {
    return JSON.parse(storageGet(AU) || 'null');
  } catch {
    return null;
  }
}

export function authUsersGet(): AuthUsersMap | null {
  try {
    const raw = JSON.parse(storageGet(AU2) || 'null');
    if (raw && raw.A?.u && raw.A?.h && raw.B?.u && raw.B?.h) {
      return raw as AuthUsersMap;
    }
    return null;
  } catch {
    return null;
  }
}

export function setAuthUsersCache(map: AuthUsersMap | null): void {
  if (map && map.A?.u && map.A?.h && map.B?.u && map.B?.h) {
    storageSet(AU2, JSON.stringify(map));
  }
}

export function hasAuthConfigured(): boolean {
  return Boolean(authUsersGet() || authGet());
}

export function getLoggedInUser(): UserKey | null {
  const v = storageGet(ASESS);
  if (v === 'A' || v === 'B') return v;
  if (v === '1') return 'A';
  return null;
}

export function isLoggedIn(): boolean {
  return getLoggedInUser() !== null;
}

export function setLoggedInUser(user: UserKey | null): void {
  if (user) storageSet(ASESS, user);
  else storageRemove(ASESS);
}

export function setLoggedIn(v: boolean): void {
  setLoggedInUser(v ? 'A' : null);
}

export async function createInitialDualAuth(
  userA: { u: string; pw: string },
  userB: { u: string; pw: string }
): Promise<{ ok: boolean; user?: UserKey; error?: string }> {
  const uA = userA.u.trim().toLowerCase();
  const uB = userB.u.trim().toLowerCase();
  if (!uA || !userA.pw || !uB || !userB.pw) {
    return { ok: false, error: 'Isi username dan password untuk User A dan User B.' };
  }
  if (uA === uB) {
    return { ok: false, error: 'Username User A dan User B tidak boleh sama.' };
  }
  if (userA.pw.length < 4 || userB.pw.length < 4) {
    return { ok: false, error: 'Password masing-masing minimal 4 karakter.' };
  }
  const hA = await shaHash('keu|' + uA + '|' + userA.pw);
  const hB = await shaHash('keu|' + uB + '|' + userB.pw);
  const map: AuthUsersMap = {
    A: { u: uA, h: hA },
    B: { u: uB, h: hB },
  };
  storageSet(AU2, JSON.stringify(map));
  syncToGoogleScript();
  setLoggedInUser('A');
  return { ok: true, user: 'A' };
}

export async function verifyDualLogin(
  username: string,
  password: string
): Promise<{ ok: boolean; user?: UserKey; error?: string }> {
  const u = username.trim().toLowerCase();
  if (!u || !password) return { ok: false, error: 'Isi username dan password.' };
  const hs = await shaHash('keu|' + u + '|' + password);

  const usersMap = authUsersGet();
  if (usersMap) {
    if (usersMap.A.u === u && usersMap.A.h === hs) {
      setLoggedInUser('A');
      return { ok: true, user: 'A' };
    }
    if (usersMap.B.u === u && usersMap.B.h === hs) {
      setLoggedInUser('B');
      return { ok: true, user: 'B' };
    }
    return { ok: false, error: 'Username atau password salah.' };
  }

  const legacy = authGet();
  if (legacy) {
    if (legacy.u === u && legacy.h === hs) {
      const uB = legacy.u === 'userb' ? 'user_b' : 'userb';
      const hB = await shaHash('keu|' + uB + '|1234');
      storageSet(
        AU2,
        JSON.stringify({ A: legacy, B: { u: uB, h: hB } })
      );
      setLoggedInUser('A');
      return { ok: true, user: 'A' };
    }
    return { ok: false, error: 'Username atau password salah.' };
  }

  return { ok: false, error: 'Akun belum dibuat.' };
}

export async function updateDualAuthCredentials(params: {
  uA: string;
  pwA?: string;
  uB: string;
  pwB?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const uA = params.uA.trim().toLowerCase();
  const uB = params.uB.trim().toLowerCase();
  if (!uA || !uB) {
    return { ok: false, error: 'Username User A dan User B wajib diisi.' };
  }
  if (uA === uB) {
    return { ok: false, error: 'Username User A dan User B tidak boleh sama.' };
  }
  if (params.pwA && params.pwA.length < 4) {
    return { ok: false, error: 'Password baru User A minimal 4 karakter.' };
  }
  if (params.pwB && params.pwB.length < 4) {
    return { ok: false, error: 'Password baru User B minimal 4 karakter.' };
  }

  let existing = authUsersGet();
  if (!existing) {
    const legacy = authGet();
    const defaultHA = await shaHash('keu|' + uA + '|1234');
    const defaultHB = await shaHash('keu|' + uB + '|1234');
    existing = {
      A: legacy || { u: uA, h: defaultHA },
      B: { u: uB, h: defaultHB },
    };
  }

  const nextHA = params.pwA
    ? await shaHash('keu|' + uA + '|' + params.pwA)
    : existing.A.u !== uA
      ? existing.A.h
      : existing.A.h;

  // Note: if username changed without entering a new password, warn user to re-enter password!
  if (!params.pwA && existing.A.u !== uA) {
    return {
      ok: false,
      error: 'Jika mengubah username User A, masukkan juga password barunya.',
    };
  }
  if (!params.pwB && existing.B.u !== uB) {
    return {
      ok: false,
      error: 'Jika mengubah username User B, masukkan juga password barunya.',
    };
  }

  const nextHB = params.pwB
    ? await shaHash('keu|' + uB + '|' + params.pwB)
    : existing.B.h;

  const nextMap: AuthUsersMap = {
    A: { u: uA, h: nextHA },
    B: { u: uB, h: nextHB },
  };
  storageSet(AU2, JSON.stringify(nextMap));
  syncToGoogleScript();
  return { ok: true };
}

/* Excel Export */
export type ExportReportKey =
  | 'trx'
  | 'bb'
  | 'bbd'
  | 'lr'
  | 'nr'
  | 'hp'
  | 'bn'
  | 'anggaran'
  | 'tabungan'
  | 'wishlist';

export const ALL_EXPORT_KEYS: ExportReportKey[] = [
  'trx',
  'bb',
  'bbd',
  'lr',
  'nr',
  'hp',
  'bn',
  'anggaran',
  'tabungan',
  'wishlist',
];

export function exportToExcel(
  S: FinanceState,
  selected: string[],
  per: PeriodRange = { a: today().slice(0, 8) + '01', b: today() },
  fileLabel?: string
): void {
  if (!selected.length) return;
  const wb = XLSX.utils.book_new();
  const names = new Set<string>();
  const add = (n: string, aoa: (string | number)[][]) => {
    const clean = n.replace(/[\[\]:*?\/\\]/g, ' ').trim().slice(0, 31) || 'Sheet';
    let u = clean;
    let i = 2;
    while (names.has(u.toLowerCase())) {
      u = clean.slice(0, 28) + ' ' + i++;
    }
    names.add(u.toLowerCase());
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), u);
  };

  const nameA = uName(S, 'A');
  const nameB = uName(S, 'B');

  // 1. Keseluruhan Jurnal
  if (selected.includes('trx')) {
    const r: (string | number)[][] = [
      ['Tanggal', 'User', 'Jenis', 'No. Bukti', 'Keterangan', 'Kode Akun', 'Nama Akun', 'Debit', 'Kredit'],
    ];
    const jenisLabel = (j: string) =>
      j === 'h'
        ? 'Hutang'
        : j === 'p'
          ? 'Piutang'
          : j === 't'
            ? 'Transfer'
            : j === 's'
              ? 'Tabungan'
              : 'Umum';
    [...S.trx]
      .sort((x, y) => x.tgl.localeCompare(y.tgl) || x.id - y.id)
      .forEach((t) =>
        t.rows.forEach((q) => {
          const a = getAkun(S, q.a);
          r.push([
            tgl(t.tgl),
            uName(S, t.user || 'A'),
            jenisLabel(t.jenis),
            t.no || t.inv || t.ref || '',
            t.ket || '',
            a ? a.kode : '',
            a ? a.nama : '',
            q.d || 0,
            q.k || 0,
          ]);
        })
      );
    add('Jurnal', r);
  }

  // 2. Neraca Saldo (periode)
  if (selected.includes('bb')) {
    const pb = addDays(per.a, -1);
    const r: (string | number)[][] = [
      [`Neraca Saldo (${tgl(per.a)} s/d ${tgl(per.b)})`],
      ['Kode', 'Nama Akun', 'Jenis', 'Pemilik', 'Debit', 'Kredit', 'Saldo ' + nameA, 'Saldo ' + nameB, 'Saldo Gabungan'],
    ];
    let totD = 0;
    let totK = 0;
    S.akun
      .slice()
      .sort((x, y) => x.jenis - y.jenis || byKode(x, y))
      .forEach((a) => {
        const sAll = a.jenis >= 4 ? mut(S, a, per, 'all') : saldoAt(S, a, per.b, 'all');
        const sA = a.jenis >= 4 ? mut(S, a, per, 'A') : saldoAt(S, a, per.b, 'A');
        const sB = a.jenis >= 4 ? mut(S, a, per, 'B') : saldoAt(S, a, per.b, 'B');
        const onD = debitNormal(a) ? sAll >= 0 : sAll < 0;
        const absV = Math.abs(sAll);
        if (onD) totD += absV;
        else totK += absV;
        r.push([
          a.kode,
          a.nama,
          JENIS[a.jenis],
          pemilikLabel(S, a.pemilik),
          onD && absV ? absV : 0,
          !onD && absV ? absV : 0,
          sA,
          sB,
          sAll,
        ]);
      });
    const prior =
      S.akun.filter((a) => a.jenis === 4).reduce((s, a) => s + saldoAt(S, a, pb, 'all'), 0) -
      S.akun.filter((a) => a.jenis === 5).reduce((s, a) => s + saldoAt(S, a, pb, 'all'), 0);
    if (r2(prior) !== 0) {
      const onD = prior < 0;
      const absV = Math.abs(prior);
      if (onD) totD += absV;
      else totK += absV;
      r.push(['', 'Laba (rugi) sebelum periode', 'Laba ditahan', 'Gabungan', onD ? absV : 0, !onD ? absV : 0, 0, 0, prior]);
    }
    r.push(['', 'TOTAL', '', '', totD, totK, '', '', '']);
    add('Neraca Saldo', r);
  }

  // 3. Buku Besar per akun
  if (selected.includes('bbd')) {
    S.akun
      .slice()
      .sort(byKode)
      .forEach((a) => {
        const l = ledger(S, a.id, 'all');
        const r: (string | number)[][] = [
          [`${a.kode} ${a.nama}`, `Pemilik: ${pemilikLabel(S, a.pemilik)}`, `Saldo Awal: ${a.awal || 0}`],
          ['Tanggal', 'User', 'Keterangan', 'Debit', 'Kredit', 'Saldo'],
        ];
        l.out.forEach((x) =>
          r.push([
            tgl(x.t.tgl),
            uName(S, x.t.user || 'A'),
            x.t.ket || '',
            x.r.d || 0,
            x.r.k || 0,
            x.s,
          ])
        );
        r.push(['', '', 'Saldo Akhir', '', '', l.saldo]);
        add('BB ' + a.kode, r);
      });
  }

  // 4. Laporan Laba Rugi
  if (selected.includes('lr')) {
    const P = S.akun.filter((a) => a.jenis === 4).sort(byKode);
    const B = S.akun.filter((a) => a.jenis === 5).sort(byKode);
    const r: (string | number)[][] = [
      [`Laporan Laba Rugi (${tgl(per.a)} s/d ${tgl(per.b)})`],
      ['Kategori', 'Kode', 'Nama Akun', nameA, nameB, 'Gabungan'],
    ];
    let pA = 0, pB = 0, pAll = 0;
    P.forEach((a) => {
      const vA = mut(S, a, per, 'A');
      const vB = mut(S, a, per, 'B');
      const vAll = mut(S, a, per, 'all');
      pA += vA; pB += vB; pAll += vAll;
      r.push(['Pendapatan', a.kode, a.nama, vA, vB, vAll]);
    });
    r.push(['', '', 'Total Pendapatan', pA, pB, pAll]);
    let bA = 0, bB = 0, bAll = 0;
    B.forEach((a) => {
      const vA = mut(S, a, per, 'A');
      const vB = mut(S, a, per, 'B');
      const vAll = mut(S, a, per, 'all');
      bA += vA; bB += vB; bAll += vAll;
      r.push(['Beban', a.kode, a.nama, vA, vB, vAll]);
    });
    r.push(['', '', 'Total Beban', bA, bB, bAll]);
    r.push(['', '', 'Laba (Rugi) Bersih', pA - bA, pB - bB, pAll - bAll]);
    add('Laba Rugi', r);
  }

  // 5. Laporan Neraca
  if (selected.includes('nr')) {
    const dt = per.b;
    const J = (j: 1 | 2 | 3 | 4 | 5) => S.akun.filter((a) => a.jenis === j).sort(byKode);
    const As = J(1), Kw = J(2), Md = J(3);
    const r: (string | number)[][] = [
      [`Laporan Neraca (Per ${tgl(dt)})`],
      ['Kelompok', 'Kode', 'Nama Akun', nameA, nameB, 'Gabungan'],
    ];
    let aA = 0, aB = 0, aAll = 0;
    As.forEach((a) => {
      const vA = saldoAt(S, a, dt, 'A');
      const vB = saldoAt(S, a, dt, 'B');
      const vAll = saldoAt(S, a, dt, 'all');
      aA += vA; aB += vB; aAll += vAll;
      r.push(['Aset', a.kode, a.nama, vA, vB, vAll]);
    });
    r.push(['', '', 'Total Aset', aA, aB, aAll]);

    let kA = 0, kB = 0, kAll = 0;
    Kw.forEach((a) => {
      const vA = saldoAt(S, a, dt, 'A');
      const vB = saldoAt(S, a, dt, 'B');
      const vAll = saldoAt(S, a, dt, 'all');
      kA += vA; kB += vB; kAll += vAll;
      r.push(['Kewajiban', a.kode, a.nama, vA, vB, vAll]);
    });
    r.push(['', '', 'Total Kewajiban', kA, kB, kAll]);

    let mA = 0, mB = 0, mAll = 0;
    Md.forEach((a) => {
      const vA = saldoAt(S, a, dt, 'A');
      const vB = saldoAt(S, a, dt, 'B');
      const vAll = saldoAt(S, a, dt, 'all');
      mA += vA; mB += vB; mAll += vAll;
      r.push(['Ekuitas', a.kode, a.nama, vA, vB, vAll]);
    });
    const laba = (uf: UserFilter) =>
      J(4).reduce((s, a) => s + saldoAt(S, a, dt, uf), 0) -
      J(5).reduce((s, a) => s + saldoAt(S, a, dt, uf), 0);
    const lA = laba('A'), lB = laba('B'), lAll = laba('all');
    r.push(['Ekuitas', '', 'Laba (rugi) berjalan', lA, lB, lAll]);
    r.push(['', '', 'Total Ekuitas', mA + lA, mB + lB, mAll + lAll]);
    r.push(['', '', 'Total Kewajiban + Ekuitas', kA + mA + lA, kB + mB + lB, kAll + mAll + lAll]);
    add('Neraca', r);
  }

  // 6. Laporan Hutang & Piutang (Saldo per Orang + Daftar Transaksi)
  if (selected.includes('hp')) {
    const rSaldo: (string | number)[][] = [
      ['Nama Pihak', 'Pemilik', 'Saldo Piutang', 'Saldo Hutang'],
    ];
    let totP = 0, totH = 0;
    S.orang.forEach((o) => {
      const sp = flow(S, o.id, 'p', 'all').saldo;
      const sh = flow(S, o.id, 'h', 'all').saldo;
      totP += sp;
      totH += sh;
      rSaldo.push([o.nama, pemilikLabel(S, o.pemilik), sp, sh]);
    });
    rSaldo.push(['TOTAL', '', totP, totH]);
    add('Saldo Hutang Piutang', rSaldo);

    const rDaftar: (string | number)[][] = [
      ['Jenis', 'No. Bukti', 'Tanggal', 'Nama Pihak', 'Pemilik', 'Pencatat', 'Keterangan', 'Total', 'Terbayar', 'Sisa', 'Status'],
    ];
    const items = [
      ...invs(S, 'h', 'all').map((m) => ({ ...m, label: 'Hutang' })),
      ...invs(S, 'p', 'all').map((m) => ({ ...m, label: 'Piutang' })),
    ].sort((a, b) => a.tgl.localeCompare(b.tgl));
    items.forEach((m) => {
      const o = S.orang.find((x) => x.id === m.orang);
      rDaftar.push([
        m.label,
        m.inv || '',
        tgl(m.tgl),
        o ? o.nama : '?',
        o ? pemilikLabel(S, o.pemilik) : '',
        uName(S, m.user || 'A'),
        m.ket || '',
        m.total,
        m.paid,
        m.saldo,
        r2(m.saldo) > 0 ? 'Belum lunas' : 'Lunas',
      ]);
    });
    add('Daftar Hutang Piutang', rDaftar);
  }

  // 7. Laporan Beban
  if (selected.includes('bn')) {
    const B = S.akun
      .filter((a) => a.jenis === 5)
      .map((a) => ({
        a,
        vA: Math.max(0, mut(S, a, per, 'A')),
        vB: Math.max(0, mut(S, a, per, 'B')),
        vAll: Math.max(0, mut(S, a, per, 'all')),
      }))
      .sort((x, y) => y.vAll - x.vAll || byKode(x.a, y.a));
    const totAll = B.reduce((s, x) => s + x.vAll, 0);
    const totA = B.reduce((s, x) => s + x.vA, 0);
    const totB = B.reduce((s, x) => s + x.vB, 0);
    const r: (string | number)[][] = [
      [`Laporan Beban (${tgl(per.a)} s/d ${tgl(per.b)})`],
      ['Kode', 'Nama Akun Beban', 'Pemilik', `Beban ${nameA}`, `Beban ${nameB}`, 'Total Gabungan', 'Porsi (%)'],
    ];
    B.forEach((row) => {
      r.push([
        row.a.kode,
        row.a.nama,
        pemilikLabel(S, row.a.pemilik),
        row.vA,
        row.vB,
        row.vAll,
        totAll > 0 ? Number(((row.vAll / totAll) * 100).toFixed(1)) : 0,
      ]);
    });
    r.push(['', 'TOTAL BEBAN', '', totA, totB, totAll, totAll > 0 ? 100 : 0]);
    add('Laporan Beban', r);
  }

  // 8. Laporan Anggaran
  if (selected.includes('anggaran')) {
    const { label: periodLabel } = getBudgetPeriodFactor(per);
    const eligible = (S.krit.anggaran || [])
      .map((id) => getAkun(S, id))
      .filter((a): a is Akun => Boolean(a && a.jenis === 5))
      .sort(byKode);
    const r: (string | number)[][] = [
      [`Laporan Anggaran (${tgl(per.a)} s/d ${tgl(per.b)} · ${periodLabel})`],
      [
        'Kode',
        'Nama Akun',
        'Pemilik',
        `Anggaran ${nameA}`,
        `Terpakai ${nameA}`,
        `Sisa ${nameA}`,
        `Anggaran ${nameB}`,
        `Terpakai ${nameB}`,
        `Sisa ${nameB}`,
        'Anggaran Gabungan',
        'Terpakai Gabungan',
        'Sisa Gabungan',
        'Pemakaian (%)',
      ],
    ];
    let tAngA = 0, tSpA = 0, tAngB = 0, tSpB = 0, tAngAll = 0, tSpAll = 0;
    eligible.forEach((a) => {
      const bA = getAccountBudgetForPeriod(S, a, per, 'A');
      const bB = getAccountBudgetForPeriod(S, a, per, 'B');
      const bAll = getAccountBudgetForPeriod(S, a, per, 'all');
      if (bAll <= 0 && bA <= 0 && bB <= 0) return;
      const sA = Math.max(0, mut(S, a, per, 'A'));
      const sB = Math.max(0, mut(S, a, per, 'B'));
      const sAll = Math.max(0, mut(S, a, per, 'all'));
      tAngA += bA; tSpA += sA;
      tAngB += bB; tSpB += sB;
      tAngAll += bAll; tSpAll += sAll;
      r.push([
        a.kode,
        a.nama,
        pemilikLabel(S, a.pemilik),
        bA, sA, bA - sA,
        bB, sB, bB - sB,
        bAll, sAll, bAll - sAll,
        bAll > 0 ? Number(((sAll / bAll) * 100).toFixed(1)) : 0,
      ]);
    });
    r.push([
      '',
      'TOTAL ANGGARAN',
      '',
      tAngA, tSpA, tAngA - tSpA,
      tAngB, tSpB, tAngB - tSpB,
      tAngAll, tSpAll, tAngAll - tSpAll,
      tAngAll > 0 ? Number(((tSpAll / tAngAll) * 100).toFixed(1)) : 0,
    ]);
    add('Laporan Anggaran', r);
  }

  // 9. Tabungan Bersama & Wishlist
  if (selected.includes('tabungan')) {
    const tabStat = tabunganUserBreakdown(S);
    const totTab = tabStat.total;
    const tabAccs = S.krit.tabungan
      .map((id) => getAkun(S, id))
      .filter((a): a is Akun => Boolean(a))
      .sort(byKode);
    const r: (string | number)[][] = [
      ['TABUNGAN BERSAMA'],
      ['Kode', 'Nama Akun', 'Pemilik', `Tabungan ${nameA}`, `Tabungan ${nameB}`, 'Saldo Awal', 'Total Saldo'],
    ];
    tabAccs.forEach((a) => {
      const sA = ledger(S, a.id, 'A').saldo;
      const sB = ledger(S, a.id, 'B').saldo;
      const sAwal = a.awal || 0;
      r.push([a.kode, a.nama, pemilikLabel(S, a.pemilik), sA, sB, sAwal, sA + sB + sAwal]);
    });
    r.push(['', 'Total Tabungan Bersama', '', tabStat.A, tabStat.B, tabStat.saldoAwal, totTab]);
    r.push([]);
    r.push(['TARGET WISHLIST BERSAMA']);
    r.push(['Nama Target', 'Target Nominal', 'Sudah Tercapai', 'Kekurangan', 'Progres (%)', 'Keterangan']);
    S.wishlist.forEach((w) => {
      const target = Math.max(1, Number(w.target) || 0);
      const tercapai = Math.min(totTab, target);
      const kurang = Math.max(0, target - totTab);
      const pct = Math.min(100, Math.max(0, (totTab / target) * 100));
      r.push([
        w.nama,
        target,
        tercapai,
        kurang,
        Number(pct.toFixed(1)),
        w.ket || '',
      ]);
    });
    add('Tabungan & Wishlist', r);
  }

  // 10. Wishlist Per User (User A & User B)
  if (selected.includes('wishlist')) {
    const r: (string | number)[][] = [
      ['WISHLIST PER USER'],
      ['User', 'Nama Barang', 'Link Barang', 'Nominal', 'Catatan'],
    ];
    (['A', 'B'] as const).forEach((u) => {
      const list = (S.userWishlist || []).filter((w) => (w.user || 'A') === u);
      list.forEach((w) => {
        r.push([uName(S, u), w.nama, w.link || '', Number(w.target) || 0, w.ket || '']);
      });
      const sub = list.reduce((s, w) => s + (Number(w.target) || 0), 0);
      r.push([`Total ${uName(S, u)}`, `${list.length} barang`, '', sub, '']);
    });
    const grand = (S.userWishlist || []).reduce((s, w) => s + (Number(w.target) || 0), 0);
    r.push(['TOTAL GABUNGAN', `${(S.userWishlist || []).length} barang`, '', grand, '']);
    add('Wishlist Per User', r);
  }

  const baseName = fileLabel || 'Laporan-Keuangan-Lengkap';
  XLSX.writeFile(wb, `${baseName}-${today()}.xlsx`);
}

export function downloadAccountsTemplate(): void {
  const wb = XLSX.utils.book_new();
  const rows: (string | number)[][] = [
    ['Kode Akun', 'Nama Akun', 'Saldo Awal', 'Jenis', 'Pemilik'],
    ['103', 'Bank BCA', 5000000, '1 - Kas / Aset', 'A'],
    ['104', 'Tabungan Bersama', 0, 'Kas / Aset', 'Gabungan'],
    ['202', 'Cicilan Kartu Kredit', 0, '2 - Hutang', 'B'],
    ['402', 'Gaji Bulanan', 0, '4 - Pendapatan', 'Gabungan'],
    ['502', 'Listrik & Internet', 0, '5 - Beban', 'Gabungan'],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'Daftar Akun');
  XLSX.writeFile(wb, 'Template-Impor-Akun.xlsx');
}

function normalizeJenis(raw: unknown): AkunJenis | null {
  const s = String(raw ?? '').trim().toLowerCase();
  if (!s) return 1;
  if (s.startsWith('1') || s.includes('kas') || s.includes('aset')) return 1;
  if (s.startsWith('2') || s.includes('hutang') || s.includes('utang') || s.includes('kewajiban')) return 2;
  if (s.startsWith('3') || s.includes('modal') || s.includes('ekuitas')) return 3;
  if (s.startsWith('4') || s.includes('pendapatan') || s.includes('pemasukan')) return 4;
  if (s.startsWith('5') || s.includes('beban') || s.includes('biaya') || s.includes('pengeluaran')) return 5;
  return null;
}

function normalizePemilik(raw: unknown, S: FinanceState): Pemilik {
  const s = String(raw ?? '').trim().toLowerCase();
  const nameA = (S.users.A || 'User A').trim().toLowerCase();
  const nameB = (S.users.B || 'User B').trim().toLowerCase();
  if (s === 'a' || s === 'user a' || (nameA && s === nameA)) return 'A';
  if (s === 'b' || s === 'user b' || (nameB && s === nameB)) return 'B';
  return 'all';
}

function parseSaldoAwal(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  const s = String(raw ?? '').trim();
  if (!s) return 0;
  // Handle Indonesian or standard numeric strings like "5.000.000" or "5000000"
  const clean = s.replace(/[^\d,-]/g, '').replace(/\./g, '').replace(',', '.');
  const num = Number(clean);
  return Number.isFinite(num) ? num : 0;
}

export async function parseAccountsImportFile(
  file: File,
  S: FinanceState
): Promise<{
  accounts: Array<{ kode: string; nama: string; awal: number; jenis: AkunJenis; pemilik: Pemilik }>;
  skipped: number;
  error?: string;
}> {
  try {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const firstSheet = wb.SheetNames[0];
    if (!firstSheet) {
      return { accounts: [], skipped: 0, error: 'File tidak memiliki sheet.' };
    }
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[firstSheet], {
      defval: '',
    });
    if (!rows.length) {
      return { accounts: [], skipped: 0, error: 'File kosong atau tidak ada baris data.' };
    }

    const existingCodes = new Set(S.akun.map((a) => a.kode.trim().toLowerCase()));
    const accounts: Array<{
      kode: string;
      nama: string;
      awal: number;
      jenis: AkunJenis;
      pemilik: Pemilik;
    }> = [];
    let skipped = 0;

    for (const row of rows) {
      // Match keys case-insensitively
      const entries = Object.entries(row);
      const findVal = (patterns: RegExp[]) => {
        const hit = entries.find(([k]) =>
          patterns.some((re) => re.test(k.trim().toLowerCase()))
        );
        return hit ? hit[1] : '';
      };

      const kode = String(findVal([/^kode/, /kode\s*akun/, /^code/])).trim();
      const nama = String(findVal([/^nama/, /nama\s*akun/, /^name/])).trim();
      const awalRaw = findVal([/saldo/, /awal/, /balance/]);
      const jenisRaw = findVal([/jenis/, /tipe/, /type/, /kategori/]);
      const pemilikRaw = findVal([/pemilik/, /owner/, /user/]);

      if (!kode || !nama) {
        skipped++;
        continue;
      }
      const kodeKey = kode.toLowerCase();
      if (existingCodes.has(kodeKey)) {
        skipped++;
        continue;
      }

      const jenis = normalizeJenis(jenisRaw);
      if (!jenis) {
        skipped++;
        continue;
      }

      existingCodes.add(kodeKey);
      accounts.push({
        kode,
        nama,
        awal: parseSaldoAwal(awalRaw),
        jenis,
        pemilik: normalizePemilik(pemilikRaw, S),
      });
    }

    return { accounts, skipped };
  } catch {
    return {
      accounts: [],
      skipped: 0,
      error: 'Gagal membaca file. Pastikan format .xlsx, .xls, atau .csv valid.',
    };
  }
}
