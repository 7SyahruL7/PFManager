import React, { useMemo, useState } from 'react';
import { BarChart3, PlusCircle, SlidersHorizontal } from 'lucide-react';
import type {
  Akun,
  AnggaranItem,
  FinanceState,
  PeriodRange,
  UserFilter,
} from '../../types/finance';
import {
  byKode,
  fmt,
  getAccountBudgetForPeriod,
  getAkun,
  getBudgetPeriodFactor,
  isAccountAllowedForUser,
  lbl,
  mut,
  parseDigits,
  pemilikLabel,
  rp,
  tgl,
  uName,
} from '../../utils/accounting';
import { AnimNominal, MotionCard, NominalAnimScope, NumericInput } from '../Animations';

export interface AnggaranRow {
  akun: Akun;
  budget: number;
  spent: number;
  remaining: number;
  pct: number;
}

export function computeAnggaranSummary(
  S: FinanceState,
  per: PeriodRange,
  uf: UserFilter
): {
  rows: AnggaranRow[];
  eligibleCount: number;
  totalBudget: number;
  totalSpent: number;
  totalRemaining: number;
  overallPct: number;
  periodLabel: string;
} {
  const { label: periodLabel } = getBudgetPeriodFactor(per);
  const ids = S.krit.anggaran || [];
  const eligibleAccounts = ids
    .map((id) => getAkun(S, id))
    .filter((a): a is Akun => Boolean(a && a.jenis === 5))
    .filter((a) => (uf === 'all' ? true : isAccountAllowedForUser(a, uf)))
    .sort(byKode);

  // Hanya tampilkan akun dari kriteria yang benar-benar diberi nominal anggaran (> 0)
  const rows: AnggaranRow[] = eligibleAccounts
    .map((akun) => {
      const budget = getAccountBudgetForPeriod(S, akun, per, uf);
      if (budget <= 0) return null;
      const spent = Math.max(0, mut(S, akun, per, uf));
      const remaining = budget - spent;
      const pct = (spent / budget) * 100;
      return { akun, budget, spent, remaining, pct };
    })
    .filter((x): x is AnggaranRow => Boolean(x));

  const totalBudget = rows.reduce((s, r) => s + r.budget, 0);
  const totalSpent = rows.reduce((s, r) => s + r.spent, 0);
  const totalRemaining = totalBudget - totalSpent;
  const overallPct = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;

  return {
    rows,
    eligibleCount: eligibleAccounts.length,
    totalBudget,
    totalSpent,
    totalRemaining,
    overallPct,
    periodLabel,
  };
}

export const InputAnggaranModal: React.FC<{
  S: FinanceState;
  onSaveAnggaran: (nextAnggaran: Record<number, AnggaranItem>) => void;
  onOpenKritEdit: () => void;
  onClose: () => void;
}> = ({ S, onSaveAnggaran, onOpenKritEdit, onClose }) => {
  const eligibleAccounts = useMemo(() => {
    const ids = S.krit.anggaran || [];
    return ids
      .map((id) => getAkun(S, id))
      .filter((a): a is Akun => Boolean(a && a.jenis === 5))
      .sort(byKode);
  }, [S]);

  const [draftAnggaran, setDraftAnggaran] = useState<Record<number, AnggaranItem>>(() => {
    const out: Record<number, AnggaranItem> = {};
    for (const [k, v] of Object.entries(S.anggaran || {})) {
      out[Number(k)] = { A: Number(v.A) || 0, B: Number(v.B) || 0 };
    }
    return out;
  });

  const setBudgetVal = (id: number, u: 'A' | 'B', val: number) => {
    setDraftAnggaran((prev) => ({
      ...prev,
      [id]: {
        A: u === 'A' ? val : prev[id]?.A || 0,
        B: u === 'B' ? val : prev[id]?.B || 0,
      },
    }));
  };

  const clearAccountBudget = (id: number) => {
    setDraftAnggaran((prev) => ({
      ...prev,
      [id]: { A: 0, B: 0 },
    }));
  };

  return (
    <div data-lenis-prevent>
      <div className="flex justify-between items-center gap-2 mb-3">
        <div>
          <h2 className="font-display text-[19px] font-bold m-0">
            Input Nominal Anggaran
          </h2>
          <p className="text-[12.5px] m-0 mt-0.5" style={{ color: 'var(--mut)' }}>
            Isi nominal bulanan hanya pada akun yang ingin dianggarkan. Biarkan kosong/0 jika tidak dianggarkan.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full border px-3 py-1.5 text-[12.5px] font-bold cursor-pointer shrink-0"
          style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
        >
          Batal
        </button>
      </div>

      {eligibleAccounts.length ? (
        <div
          className="atelier-card p-4 mb-3 divide-y"
          style={{ borderColor: 'var(--line)' }}
        >
          {eligibleAccounts.map((a) => {
            const p = a.pemilik || 'all';
            const bItem = draftAnggaran[a.id] || { A: 0, B: 0 };
            const active = bItem.A > 0 || bItem.B > 0;

            return (
              <div
                key={a.id}
                className="py-3 first:pt-1 last:pb-1"
                style={{ borderColor: 'var(--line)' }}
              >
                <div className="flex justify-between items-center gap-2 mb-2">
                  <div className="min-w-0">
                    <div className="font-bold text-[14.5px] truncate">{lbl(a)}</div>
                    <div className="text-[12px]" style={{ color: 'var(--mut)' }}>
                      Pemilik: {pemilikLabel(S, a.pemilik)}
                      {active ? ' · Dianggarkan' : ' · Tidak dianggarkan'}
                    </div>
                  </div>
                  {active && (
                    <button
                      type="button"
                      onClick={() => clearAccountBudget(a.id)}
                      className="rounded-full border px-2.5 py-1 text-[11.5px] font-bold cursor-pointer shrink-0"
                      style={{ borderColor: 'var(--line)', color: 'var(--out)' }}
                    >
                      Kosongkan
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(p === 'all' || p === 'A') && (
                    <div>
                      <label
                        className="block text-[11.5px] mb-1 font-medium"
                        style={{ color: 'var(--mut)' }}
                      >
                        Anggaran / bulan ({uName(S, 'A')})
                      </label>
                      <NumericInput
                        value={bItem.A ? String(Math.round(bItem.A)) : ''}
                        onChangeDigits={(d) => setBudgetVal(a.id, 'A', parseDigits(d))}
                        placeholder="0 (tidak dianggarkan)"
                        className="!py-2 !text-[13.5px]"
                      />
                    </div>
                  )}
                  {(p === 'all' || p === 'B') && (
                    <div>
                      <label
                        className="block text-[11.5px] mb-1 font-medium"
                        style={{ color: 'var(--mut)' }}
                      >
                        Anggaran / bulan ({uName(S, 'B')})
                      </label>
                      <NumericInput
                        value={bItem.B ? String(Math.round(bItem.B)) : ''}
                        onChangeDigits={(d) => setBudgetVal(a.id, 'B', parseDigits(d))}
                        placeholder="0 (tidak dianggarkan)"
                        className="!py-2 !text-[13.5px]"
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div
          className="atelier-card p-5 mb-3 text-center"
          style={{ borderColor: 'var(--line)' }}
        >
          <p className="text-[13.5px] mb-3" style={{ color: 'var(--mut)' }}>
            Belum ada akun beban yang dipilih di Kriteria Akun Anggaran.
          </p>
          <button
            type="button"
            onClick={onOpenKritEdit}
            className="rounded-full border px-4 py-2 text-[13px] font-bold cursor-pointer"
            style={{ borderColor: 'var(--acc)', color: 'var(--acc)' }}
          >
            Pilih Akun di Kriteria Akun
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-2">
        <button
          type="button"
          onClick={onOpenKritEdit}
          className="sm:w-auto rounded-full border px-4 py-3 font-bold text-[13.5px] cursor-pointer whitespace-nowrap"
          style={{ borderColor: 'var(--line)', color: 'var(--acc)', backgroundColor: 'var(--card)' }}
        >
          Pilih Akun Kriteria
        </button>
        <button
          type="button"
          onClick={() => onSaveAnggaran(draftAnggaran)}
          className="flex-1 rounded-full py-3 font-bold text-[15px] cursor-pointer"
          style={{ backgroundColor: 'var(--acc)', color: 'var(--onacc)' }}
        >
          Simpan Anggaran
        </button>
      </div>
    </div>
  );
};

export const GrafikAnggaranContent: React.FC<{
  S: FinanceState;
  per: PeriodRange;
  uf: UserFilter;
}> = ({ S, per, uf }) => {
  const summary = useMemo(() => computeAnggaranSummary(S, per, uf), [S, per, uf]);
  const { rows, totalBudget, totalSpent, totalRemaining, overallPct, periodLabel } =
    summary;

  const size = 164;
  const stroke = 16;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, overallPct));
  const dashOffset = c * (1 - clamped / 100);
  const overBudget = totalBudget > 0 ? totalSpent > totalBudget : totalSpent > 0;
  const ringColor = overBudget
    ? 'var(--out)'
    : clamped >= 85
      ? '#D97706'
      : 'var(--in)';

  const maxBarVal = Math.max(
    1,
    ...rows.map((row) => Math.max(row.budget, row.spent))
  );

  return (
    <div>
      {/* Ring Overview + Totals */}
      <div
        className="atelier-card p-4 sm:p-5 mb-3 flex flex-col sm:flex-row items-center gap-5"
        style={{ borderColor: 'var(--line)' }}
      >
        <div className="relative shrink-0" style={{ width: size, height: size }}>
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke="var(--line)"
              strokeWidth={stroke}
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={ringColor}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={c}
              strokeDashoffset={dashOffset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              style={{ transition: 'stroke-dashoffset 0.55s ease, stroke 0.3s ease' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
            <div className="text-[11px] font-medium" style={{ color: 'var(--mut)' }}>
              Terpakai
            </div>
            <div
              className="text-[24px] font-bold font-num tabular-nums leading-tight"
              style={{ color: ringColor }}
            >
              {Math.round(overallPct)}%
            </div>
            <div className="text-[11px]" style={{ color: 'var(--mut)' }}>
              {periodLabel}
            </div>
          </div>
        </div>

        <div className="flex-1 w-full space-y-2 text-[13.5px]">
          <div className="flex justify-between items-center gap-2">
            <span style={{ color: 'var(--mut)' }}>Total Anggaran</span>
            <span className="font-num font-bold tabular-nums">{rp(totalBudget)}</span>
          </div>
          <div className="flex justify-between items-center gap-2">
            <span style={{ color: 'var(--mut)' }}>Total Pemakaian</span>
            <span
              className="font-num font-bold tabular-nums"
              style={{ color: 'var(--out)' }}
            >
              {rp(totalSpent)}
            </span>
          </div>
          <div
            className="flex justify-between items-center gap-2 pt-2 border-t"
            style={{ borderColor: 'var(--line)' }}
          >
            <span className="font-semibold">
              {totalRemaining < 0 ? 'Melebihi Anggaran' : 'Sisa Anggaran'}
            </span>
            <span
              className="font-num font-bold tabular-nums"
              style={{ color: totalRemaining < 0 ? 'var(--out)' : 'var(--in)' }}
            >
              {rp(Math.abs(totalRemaining))}
            </span>
          </div>
          <div className="text-[12px]" style={{ color: 'var(--mut)' }}>
            Periode {tgl(per.a)} – {tgl(per.b)} · {uf === 'all' ? 'Gabungan' : uName(S, uf)}
          </div>
        </div>
      </div>

      {/* Grouped Bar Comparison per Account */}
      <div className="atelier-card p-4 sm:p-5" style={{ borderColor: 'var(--line)' }}>
        <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
          <h3 className="font-display text-[16px] font-bold m-0">
            Perbandingan Anggaran vs Pemakaian
          </h3>
          <div className="flex items-center gap-3 text-[11.5px]" style={{ color: 'var(--mut)' }}>
            <span className="flex items-center gap-1.5">
              <i
                className="inline-block w-2.5 h-2.5 rounded-[2px]"
                style={{ backgroundColor: 'var(--acc)' }}
              />
              Anggaran
            </span>
            <span className="flex items-center gap-1.5">
              <i
                className="inline-block w-2.5 h-2.5 rounded-[2px]"
                style={{ backgroundColor: 'var(--in)' }}
              />
              Pemakaian
            </span>
          </div>
        </div>

        {rows.length ? (
          <div className="space-y-3.5">
            {rows.map((row) => {
              const budgetW = (row.budget / maxBarVal) * 100;
              const spentW = (row.spent / maxBarVal) * 100;
              const isOver = row.budget > 0 ? row.spent > row.budget : row.spent > 0;
              const spentColor = isOver
                ? 'var(--out)'
                : row.pct >= 85
                  ? '#D97706'
                  : 'var(--in)';
              return (
                <div key={row.akun.id} className="space-y-1.5">
                  <div className="flex justify-between items-baseline gap-2">
                    <span className="text-[13.5px] font-semibold truncate">
                      {row.akun.nama}{' '}
                      <span className="text-[11.5px] font-normal" style={{ color: 'var(--mut)' }}>
                        [{row.akun.kode}]
                      </span>
                    </span>
                    <span
                      className="text-[12.5px] font-bold font-num tabular-nums shrink-0"
                      style={{ color: spentColor }}
                    >
                      {Math.round(row.pct)}%
                    </span>
                  </div>

                  {/* Bar Anggaran */}
                  <div className="flex items-center gap-2">
                    <div
                      className="flex-1 h-2.5 rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--line)' }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-500 bar-shimmer"
                        style={{
                          width: `${row.budget > 0 ? Math.max(2, budgetW) : 0}%`,
                          backgroundColor: 'var(--acc)',
                        }}
                      />
                    </div>
                    <span className="w-[96px] text-right font-num text-[11.5px] tabular-nums shrink-0">
                      {fmt(row.budget)}
                    </span>
                  </div>

                  {/* Bar Pemakaian */}
                  <div className="flex items-center gap-2">
                    <div
                      className="flex-1 h-2.5 rounded-full overflow-hidden"
                      style={{ backgroundColor: 'var(--line)' }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-500 bar-shimmer"
                        style={{
                          width: `${row.spent > 0 ? Math.max(2, spentW) : 0}%`,
                          backgroundColor: spentColor,
                        }}
                      />
                    </div>
                    <span
                      className="w-[96px] text-right font-num text-[11.5px] font-bold tabular-nums shrink-0"
                      style={{ color: spentColor }}
                    >
                      {fmt(row.spent)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="m-0 text-[13px]" style={{ color: 'var(--mut)' }}>
            Belum ada akun yang diberi nominal anggaran untuk filter ini.
          </p>
        )}
      </div>
    </div>
  );
};

interface AnggaranViewProps {
  S: FinanceState;
  per: PeriodRange;
  setPer: (p: PeriodRange) => void;
  setPerPreset: (k: 'w' | 'm' | 'l' | 'y') => void;
  onOpenBB: (id: number) => void;
  onOpenInputAnggaran: () => void;
  onOpenKritEdit: () => void;
}

export const AnggaranView: React.FC<AnggaranViewProps> = ({
  S,
  per,
  setPer,
  setPerPreset,
  onOpenBB,
  onOpenInputAnggaran,
  onOpenKritEdit,
}) => {
  const [uf, setUf] = useState<UserFilter>('all');
  const [showChart, setShowChart] = useState(false);

  const summary = useMemo(() => computeAnggaranSummary(S, per, uf), [S, per, uf]);
  const {
    rows,
    eligibleCount,
    totalBudget,
    totalSpent,
    totalRemaining,
    overallPct,
    periodLabel,
  } = summary;

  return (
    <NominalAnimScope scope={`${uf}-${showChart ? 'chart' : 'list'}`}>
    <div>
      {/* Period Controls */}
      <MotionCard className="!p-4 mb-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                ['w', '7 hari'],
                ['m', 'Bulan ini'],
                ['l', 'Bulan lalu'],
                ['y', 'Tahun ini'],
              ] as Array<['w' | 'm' | 'l' | 'y', string]>
            ).map(([c, t]) => (
              <button
                key={c}
                type="button"
                onClick={() => setPerPreset(c)}
                className="shrink-0 rounded-xl border px-3.5 py-2 text-[12.5px] font-semibold cursor-pointer whitespace-nowrap transition-colors hover:bg-[var(--bg)]"
                style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11.5px] mb-1" style={{ color: 'var(--mut)' }}>
                Dari tanggal
              </label>
              <input
                type="date"
                value={per.a}
                onChange={(e) => setPer({ ...per, a: e.target.value })}
                className="w-full rounded-xl border px-3 py-1.5 text-[13px]"
                style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
              />
            </div>
            <div>
              <label className="block text-[11.5px] mb-1" style={{ color: 'var(--mut)' }}>
                Sampai tanggal
              </label>
              <input
                type="date"
                value={per.b}
                onChange={(e) => setPer({ ...per, b: e.target.value })}
                className="w-full rounded-xl border px-3 py-1.5 text-[13px]"
                style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
              />
            </div>
          </div>
        </div>
      </MotionCard>

      {/* Toolbar: User Filter + Cek Grafik & Input Nominal Anggaran side-by-side */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 mb-4">
        <div
          className="inline-flex p-1 rounded-2xl border gap-1"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
        >
          {(
            [
              ['all', 'Gabungan'],
              ['A', uName(S, 'A')],
              ['B', uName(S, 'B')],
            ] as Array<[UserFilter, string]>
          ).map(([val, label]) => {
            const on = uf === val;
            return (
              <button
                key={val}
                type="button"
                onClick={() => setUf(val)}
                className="rounded-xl px-3.5 py-1.5 text-[12.5px] cursor-pointer whitespace-nowrap transition-colors"
                style={{
                  backgroundColor: on ? 'var(--hero)' : 'transparent',
                  color: on ? 'var(--gold)' : 'var(--mut)',
                  fontWeight: on ? 700 : 600,
                }}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Nominal Input Button right beside Cek Grafik */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenInputAnggaran}
            className="moving-border-tile rounded-xl border px-3.5 py-2 text-[12.5px] font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-transform active:scale-95"
            style={{
              backgroundColor: 'var(--gold)',
              borderColor: 'var(--gold)',
              color: 'var(--hero)',
            }}
          >
            <PlusCircle size={15} />
            <span>Atur Nominal Anggaran</span>
          </button>

          <button
            type="button"
            onClick={() => setShowChart((v) => !v)}
            className="rounded-xl border px-3.5 py-2 text-[12.5px] font-bold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            style={{
              backgroundColor: showChart ? 'var(--hero)' : 'var(--card)',
              borderColor: showChart ? 'var(--hero)' : 'var(--line)',
              color: showChart ? 'var(--gold)' : 'var(--acc)',
            }}
          >
            <BarChart3 size={15} />
            <span>{showChart ? 'Tutup Grafik' : 'Cek Grafik'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenKritEdit}
            title="Pilih akun beban di Kriteria Akun"
            className="rounded-xl border px-3 py-2 text-[12.5px] font-semibold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
            style={{
              borderColor: 'var(--line)',
              color: 'var(--mut)',
              backgroundColor: 'var(--card)',
            }}
          >
            <SlidersHorizontal size={14} />
            <span>Kriteria</span>
          </button>
        </div>
      </div>

      {/* Collapsible Chart */}
      {showChart && (
        <div className="mb-4">
          <GrafikAnggaranContent S={S} per={per} uf={uf} />
        </div>
      )}

      {/* Main Responsive Grid: Hero Summary + Account Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div
          className="lg:col-span-5 atelier-hero moving-border-hero p-5"
          style={{ background: 'var(--herog)', color: 'var(--ht)' }}
        >
          <div className="relative z-10">
            <div className="flex justify-between items-center text-[12px] opacity-85">
              <span className="inline-flex items-center gap-2">
                <span className="pulse-dot" style={{ backgroundColor: 'var(--gold)' }} />
                Anggaran ({uf === 'all' ? 'Gabungan' : uName(S, uf)}) · {periodLabel}
              </span>
              <span className="font-num font-bold tabular-nums">
                {Math.round(overallPct)}% terpakai
              </span>
            </div>

            <div
              className="font-display text-[26px] sm:text-[28px] font-bold font-num mt-2 tabular-nums leading-tight"
              style={{ color: totalRemaining < 0 ? '#FCA5A5' : 'var(--gold)' }}
            >
              <AnimNominal
                text={
                  totalRemaining < 0
                    ? `Lebih ${rp(Math.abs(totalRemaining))}`
                    : `Sisa ${rp(totalRemaining)}`
                }
                delay={40}
                stepMs={28}
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 mt-4">
              <div className="atelier-subtile p-3">
                <div className="text-[11.5px] opacity-80">Total Anggaran</div>
                <div className="text-[15px] font-bold font-num tabular-nums mt-0.5">
                  <AnimNominal text={rp(totalBudget)} delay={70} stepMs={24} />
                </div>
              </div>
              <div className="atelier-subtile p-3">
                <div className="text-[11.5px] opacity-80">Total Terpakai</div>
                <div className="text-[15px] font-bold font-num tabular-nums mt-0.5">
                  <AnimNominal text={rp(totalSpent)} delay={95} stepMs={24} />
                </div>
              </div>
            </div>

            <div className="text-[12px] opacity-75 mt-3">
              Periode {tgl(per.a)} s/d {tgl(per.b)} · {rows.length} akun aktif
            </div>
          </div>
        </div>

        <MotionCard className="lg:col-span-7 !mb-0">
          <div className="flex justify-between items-center gap-2 mb-3">
            <h3 className="font-display text-[17px] font-bold m-0">
              Rincian Anggaran per Akun
            </h3>
            <span className="text-[12px] font-num tabular-nums" style={{ color: 'var(--mut)' }}>
              {rows.length} dianggarkan
            </span>
          </div>

          {rows.length ? (
            <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
              {rows.map((row) => {
                const isOver = row.spent > row.budget;
                const barColor = isOver
                  ? 'var(--out)'
                  : row.pct >= 85
                    ? '#D97706'
                    : 'var(--in)';
                const clampedW = Math.min(100, Math.max(row.spent > 0 ? 3 : 0, row.pct));

                return (
                  <div
                    key={row.akun.id}
                    onClick={() => onOpenBB(row.akun.id)}
                    className="py-3 first:pt-1 last:pb-1 cursor-pointer hover:opacity-85"
                    style={{ borderColor: 'var(--line)' }}
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-[14.5px] truncate">
                          {lbl(row.akun)}
                        </div>
                        <div className="text-[12px]" style={{ color: 'var(--mut)' }}>
                          Pemilik: {pemilikLabel(S, row.akun.pemilik)}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div
                          className="font-num font-bold text-[14px] tabular-nums"
                          style={{ color: row.remaining < 0 ? 'var(--out)' : 'var(--in)' }}
                        >
                          <AnimNominal
                            text={
                              row.remaining < 0
                                ? `Lebih ${rp(Math.abs(row.remaining))}`
                                : `Sisa ${rp(row.remaining)}`
                            }
                            stepMs={22}
                          />
                        </div>
                        <div className="text-[11.5px] font-num tabular-nums" style={{ color: 'var(--mut)' }}>
                          {Math.round(row.pct)}% terpakai
                        </div>
                      </div>
                    </div>

                    <div
                      className="h-2.5 rounded-full mt-2 overflow-hidden"
                      style={{ backgroundColor: 'var(--line)' }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-500 bar-shimmer"
                        style={{
                          width: `${clampedW}%`,
                          backgroundColor: barColor,
                        }}
                      />
                    </div>

                    <div
                      className="flex justify-between text-[12px] font-num tabular-nums mt-1.5"
                      style={{ color: 'var(--mut)' }}
                    >
                      <span>Anggaran: <AnimNominal text={rp(row.budget)} stepMs={20} /></span>
                      <span>Terpakai: <AnimNominal text={rp(row.spent)} stepMs={20} /></span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-5">
              <p className="text-[13.5px] mb-3" style={{ color: 'var(--mut)' }}>
                {eligibleCount > 0
                  ? `Ada ${eligibleCount} akun di kriteria yang siap dianggarkan. Masukkan nominal hanya pada akun yang dibutuhkan.`
                  : 'Belum ada akun beban yang dipilih di Kriteria Akun Anggaran.'}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {eligibleCount > 0 ? (
                  <button
                    type="button"
                    onClick={onOpenInputAnggaran}
                    className="rounded-full px-4 py-2 text-[13px] font-bold cursor-pointer"
                    style={{ backgroundColor: 'var(--acc)', color: 'var(--onacc)' }}
                  >
                    Atur Nominal Anggaran
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenKritEdit}
                    className="rounded-full px-4 py-2 text-[13px] font-bold cursor-pointer"
                    style={{ backgroundColor: 'var(--acc)', color: 'var(--onacc)' }}
                  >
                    Pilih Akun di Kriteria Akun
                  </button>
                )}
              </div>
            </div>
          )}
        </MotionCard>
      </div>
    </div>
    </NominalAnimScope>
  );
};
