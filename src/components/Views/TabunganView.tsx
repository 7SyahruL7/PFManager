import React from 'react';
import { motion } from 'motion/react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import type { FinanceState, WishlistItem } from '../../types/finance';
import {
  getAkun,
  lbl,
  ledger,
  pemilikLabel,
  rp,
  tabunganUserBreakdown,
  uName,
} from '../../utils/accounting';
import { AnimNominal, MotionCard, ScrollRevealWords } from '../Animations';

interface TabunganViewProps {
  S: FinanceState;
  onOpenSetor: () => void;
  onOpenAddWishlist: () => void;
  onEditWishlist: (item: WishlistItem) => void;
  onDeleteWishlist: (id: number) => void;
}

interface CircleChartProps {
  totalTabungan: number;
  totalWishlist: number;
}

const TabunganCircleChart: React.FC<CircleChartProps> = ({
  totalTabungan,
  totalWishlist,
}) => {
  const rawPct = totalWishlist > 0 ? (totalTabungan / totalWishlist) * 100 : 0;
  const clampedPct = Math.min(100, Math.max(0, rawPct));

  const size = 196;
  const cx = size / 2;
  const cy = size / 2;
  const strokeWidth = 18;
  const r = (size - strokeWidth) / 2 - 4;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - clampedPct / 100);

  const ringColor =
    totalWishlist <= 0
      ? 'var(--mut)'
      : clampedPct >= 100
        ? 'var(--in)'
        : clampedPct >= 40
          ? 'var(--gold)'
          : 'var(--out)';

  return (
    <div className="relative w-[196px] h-[196px] mx-auto shrink-0 select-none">
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full -rotate-90">
        {/* Slow rotating outer orbital accent ring */}
        <motion.circle
          cx={cx}
          cy={cy}
          r={r + 10}
          fill="none"
          stroke="var(--gold)"
          strokeWidth={1.6}
          strokeDasharray="6 8"
          strokeLinecap="round"
          opacity={0.55}
          animate={{ rotate: 360 }}
          transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}
          style={{ transformOrigin: `${cx}px ${cy}px` }}
        />

        {/* Background ring */}
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="var(--line)"
          strokeWidth={strokeWidth}
        />

        {/* Filled progress ring */}
        <motion.circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={ringColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: dashOffset }}
          transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>

      {/* Center Digital Percentage */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-6 text-center">
        <div
          className="font-num font-bold text-[26px] leading-none tabular-nums"
          style={{ color: 'var(--ink)' }}
        >
          {rawPct >= 100 ? `${rawPct.toFixed(0)}%` : `${rawPct.toFixed(1)}%`}
        </div>
        <div
          className="text-[11.5px] font-semibold mt-1.5"
          style={{ color: 'var(--mut)' }}
        >
          {totalWishlist > 0 ? 'Tabungan / Wishlist' : 'Belum ada target'}
        </div>
      </div>
    </div>
  );
};

export const TabunganView: React.FC<TabunganViewProps> = ({
  S,
  onOpenSetor,
  onOpenAddWishlist,
  onEditWishlist,
  onDeleteWishlist,
}) => {
  const tabStat = tabunganUserBreakdown(S);
  const totTab = tabStat.total;
  const tabAccs = S.krit.tabungan
    .map((id) => getAkun(S, id))
    .filter((a): a is NonNullable<typeof a> => Boolean(a));

  const posA = Math.max(0, tabStat.A);
  const posB = Math.max(0, tabStat.B);
  const posSum = posA + posB;
  const shareA = posSum > 0 ? (posA / posSum) * 100 : 0;
  const shareB = posSum > 0 ? (posB / posSum) * 100 : 0;

  const totalWishlistTarget = S.wishlist.reduce((s, w) => s + (+w.target || 0), 0);
  const rawPct = totalWishlistTarget > 0 ? (totTab / totalWishlistTarget) * 100 : 0;
  const sisaTarget = Math.max(0, totalWishlistTarget - totTab);
  const surplusTarget = Math.max(0, totTab - totalWishlistTarget);

  return (
    <div>
      {/* Vault Showcase with Clean Circular Progress Chart */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="rounded-[32px] p-5 sm:p-7 mb-4 relative overflow-hidden border"
        style={{
          backgroundColor: 'var(--card)',
          borderColor: 'var(--line)',
          boxShadow: '0 14px 34px rgba(16,32,61,0.09)',
        }}
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          {/* Circular Chart */}
          <div className="md:col-span-5 flex flex-col items-center">
            <TabunganCircleChart
              totalTabungan={totTab}
              totalWishlist={totalWishlistTarget}
            />
          </div>

          {/* Summary Totals & Setor Action */}
          <div className="md:col-span-7 text-center md:text-left">
            <div
              className="text-[12.5px] font-semibold tracking-wide mb-1"
              style={{ color: 'var(--mut)' }}
            >
              <ScrollRevealWords text="Total Saldo Tabungan Bersama" immediate />
            </div>

            <div
              className="text-[30px] sm:text-[36px] font-bold font-num tracking-tight leading-tight mb-3 tabular-nums"
              style={{ color: 'var(--ink)' }}
            >
              <AnimNominal text={rp(totTab)} delay={40} stepMs={28} />
            </div>

            <div
              className="grid grid-cols-2 gap-2.5 rounded-2xl p-3 mb-4 border text-left"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}
            >
              <div>
                <div className="text-[11.5px]" style={{ color: 'var(--mut)' }}>
                  Total Tabungan
                </div>
                <div
                  className="font-num font-bold text-[14px] sm:text-[15px] mt-0.5 tabular-nums"
                  style={{ color: 'var(--in)' }}
                >
                  <AnimNominal text={rp(totTab)} delay={70} stepMs={24} />
                </div>
              </div>
              <div>
                <div className="text-[11.5px]" style={{ color: 'var(--mut)' }}>
                  Wishlist Bersama ({S.wishlist.length})
                </div>
                <div
                  className="font-num font-bold text-[14px] sm:text-[15px] mt-0.5 tabular-nums"
                  style={{ color: 'var(--ink)' }}
                >
                  <AnimNominal text={rp(totalWishlistTarget)} delay={95} stepMs={24} />
                </div>
              </div>
              {/* Per-User Contribution Breakdown: User A vs User B */}
              <div
                className="col-span-2 pt-2.5 border-t space-y-2"
                style={{ borderColor: 'var(--line)' }}
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div
                    className="rounded-xl border px-3 py-2"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
                  >
                    <div className="flex items-center justify-between gap-1 text-[11.5px]" style={{ color: 'var(--mut)' }}>
                      <span className="inline-flex items-center gap-1.5 font-semibold truncate">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: 'var(--in)' }}
                        />
                        <span className="truncate">Menabung {uName(S, 'A')}</span>
                      </span>
                      {posSum > 0 && (
                        <span className="font-num font-bold shrink-0" style={{ color: 'var(--in)' }}>
                          {shareA.toFixed(1)}%
                        </span>
                      )}
                    </div>
                    <div
                      className="font-num font-bold text-[14px] sm:text-[15px] mt-0.5 tabular-nums"
                      style={{ color: tabStat.A < 0 ? 'var(--out)' : 'var(--ink)' }}
                    >
                      <AnimNominal text={rp(tabStat.A)} delay={80} stepMs={22} />
                    </div>
                  </div>

                  <div
                    className="rounded-xl border px-3 py-2"
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
                  >
                    <div className="flex items-center justify-between gap-1 text-[11.5px]" style={{ color: 'var(--mut)' }}>
                      <span className="inline-flex items-center gap-1.5 font-semibold truncate">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: 'var(--gold)' }}
                        />
                        <span className="truncate">Menabung {uName(S, 'B')}</span>
                      </span>
                      {posSum > 0 && (
                        <span className="font-num font-bold shrink-0" style={{ color: 'var(--acc)' }}>
                          {shareB.toFixed(1)}%
                        </span>
                      )}
                    </div>
                    <div
                      className="font-num font-bold text-[14px] sm:text-[15px] mt-0.5 tabular-nums"
                      style={{ color: tabStat.B < 0 ? 'var(--out)' : 'var(--ink)' }}
                    >
                      <AnimNominal text={rp(tabStat.B)} delay={100} stepMs={22} />
                    </div>
                  </div>
                </div>

                {posSum > 0 && (
                  <div
                    className="h-2 rounded-full overflow-hidden flex"
                    style={{ backgroundColor: 'var(--line)' }}
                    aria-label={`Proporsi tabungan ${uName(S, 'A')} ${shareA.toFixed(1)}% dan ${uName(S, 'B')} ${shareB.toFixed(1)}%`}
                  >
                    <div
                      className="h-full transition-all duration-500"
                      style={{ width: `${shareA}%`, backgroundColor: 'var(--in)' }}
                    />
                    <div
                      className="h-full transition-all duration-500"
                      style={{ width: `${shareB}%`, backgroundColor: 'var(--gold)' }}
                    />
                  </div>
                )}

                {tabStat.saldoAwal !== 0 && (
                  <div className="flex justify-between items-center text-[11.5px]" style={{ color: 'var(--mut)' }}>
                    <span>Saldo awal akun tabungan</span>
                    <span className="font-num font-semibold tabular-nums">{rp(tabStat.saldoAwal)}</span>
                  </div>
                )}
              </div>

              <div
                className="col-span-2 pt-2 border-t flex justify-between items-center text-[12.5px]"
                style={{ borderColor: 'var(--line)' }}
              >
                <span style={{ color: 'var(--mut)' }}>
                  {totalWishlistTarget > 0
                    ? sisaTarget > 0
                      ? 'Sisa kekurangan target'
                      : 'Target tercapai penuh'
                    : 'Tambahkan target wishlist bersama untuk memantau progres'}
                </span>
                {totalWishlistTarget > 0 && (
                  <span
                    className="font-num font-bold tabular-nums"
                    style={{ color: sisaTarget > 0 ? 'var(--out)' : 'var(--in)' }}
                  >
                    <AnimNominal
                      text={
                        sisaTarget > 0
                          ? rp(sisaTarget)
                          : `+${rp(surplusTarget)} (${rawPct.toFixed(0)}%)`
                      }
                      delay={110}
                      stepMs={22}
                    />
                  </span>
                )}
              </div>
            </div>

            {/* Single Primary Action: Setor Tabungan Bersama */}
            <div className="flex justify-center md:justify-start">
              <button
                type="button"
                onClick={onOpenSetor}
                className="inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-[14px] font-bold cursor-pointer transition-transform active:scale-[0.97] whitespace-nowrap"
                style={{ backgroundColor: 'var(--hero)', color: 'var(--gold)' }}
              >
                <Plus size={16} />
                <span>Setor Tabungan Bersama</span>
              </button>
            </div>
          </div>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
        {/* Left Column: Akun Tabungan Bersama */}
        <div className="lg:col-span-5">
          <MotionCard className="!mb-0" delay={0.05}>
            <h2 className="text-[16px] font-bold mb-2">
              <ScrollRevealWords text="Akun Tabungan Bersama" />
            </h2>
            {tabAccs.length ? (
              <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
                {tabAccs.map((a) => {
                  const sA = ledger(S, a.id, 'A').saldo;
                  const sB = ledger(S, a.id, 'B').saldo;
                  const sTot = ledger(S, a.id, 'all').saldo;
                  return (
                    <div
                      key={a.id}
                      className="flex justify-between items-center gap-2 py-2.5 first:pt-1 last:pb-1"
                      style={{ borderColor: 'var(--line)' }}
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[14px] truncate">{lbl(a)}</div>
                        <div className="text-[12px]" style={{ color: 'var(--mut)' }}>
                          Pemilik: {pemilikLabel(S, a.pemilik)}
                        </div>
                        <div className="text-[11.5px] mt-0.5 font-num tabular-nums" style={{ color: 'var(--mut)' }}>
                          {uName(S, 'A')}: <b style={{ color: 'var(--ink)' }}>{rp(sA)}</b> · {uName(S, 'B')}:{' '}
                          <b style={{ color: 'var(--ink)' }}>{rp(sB)}</b>
                        </div>
                      </div>
                      <div className="font-num font-bold text-[14px] shrink-0 tabular-nums">
                        <AnimNominal text={rp(sTot)} stepMs={22} />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-[13px] m-0" style={{ color: 'var(--mut)' }}>
                Belum ada akun yang ditandai sebagai <b>Akun Tabungan</b>. Atur melalui menu titik tiga → <b>Kriteria Akun</b>.
              </p>
            )}
          </MotionCard>
        </div>

        {/* Right Column: Shared Wishlist Progress */}
        <div className="lg:col-span-7">
          <MotionCard className="!mb-0" delay={0.08}>
            <div className="flex justify-between items-center gap-2 mb-3">
              <h2 className="text-[17px] font-bold m-0">
                <ScrollRevealWords
                  text={`Progres Target Wishlist Bersama (${S.wishlist.length})`}
                />
              </h2>
              <button
                type="button"
                onClick={onOpenAddWishlist}
                className="rounded-full border px-3 py-1 text-[12px] font-bold cursor-pointer hover:bg-[var(--bg)] whitespace-nowrap"
                style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
              >
                + Tambah
              </button>
            </div>

            {S.wishlist.length ? (
              <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
                {S.wishlist.map((w) => {
                  const target = Math.max(1, +w.target || 1);
                  const pct = Math.min(100, Math.max(0, (totTab / target) * 100));
                  const kurang = Math.max(0, target - totTab);
                  const pctKurang = Math.max(0, 100 - pct);
                  return (
                    <div
                      key={w.id}
                      className="py-3 first:pt-1 last:pb-1"
                      style={{ borderColor: 'var(--line)' }}
                    >
                      <div className="flex justify-between items-start gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-[15px]">{w.nama}</div>
                          <div
                            className="text-[12.5px]"
                            style={{ color: 'var(--mut)' }}
                          >
                            {w.ket || 'Tanpa keterangan'}
                          </div>
                        </div>
                        <div className="text-right shrink-0 flex items-center gap-1.5">
                          <span className="font-num font-bold text-[15px] mr-0.5 tabular-nums">
                            <AnimNominal text={rp(w.target)} stepMs={22} />
                          </span>
                          <button
                            type="button"
                            onClick={() => onEditWishlist(w)}
                            className="p-1.5 rounded-lg border cursor-pointer hover:opacity-80"
                            style={{
                              borderColor: 'var(--line)',
                              color: 'var(--acc)',
                            }}
                            aria-label={`Edit target ${w.nama}`}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteWishlist(w.id)}
                            className="p-1.5 rounded-lg border cursor-pointer hover:opacity-80"
                            style={{
                              borderColor: 'var(--line)',
                              color: 'var(--out)',
                            }}
                            aria-label={`Hapus target ${w.nama}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      <div className="flex justify-between text-[12.5px] mt-2 font-num">
                        <span className="font-bold" style={{ color: 'var(--in)' }}>
                          Tercapai {pct.toFixed(1)}% (<AnimNominal text={rp(Math.min(totTab, target))} stepMs={20} />)
                        </span>
                        <span
                          className="font-bold"
                          style={{
                            color: kurang > 0 ? 'var(--out)' : 'var(--in)',
                          }}
                        >
                          Kurang {pctKurang.toFixed(1)}% (<AnimNominal text={rp(kurang)} stepMs={20} />)
                        </span>
                      </div>

                      <div
                        className="h-3 rounded-full mt-1.5 overflow-hidden"
                        style={{ backgroundColor: 'var(--line)' }}
                      >
                        <div
                          className="h-full rounded-full transition-all duration-500 bar-shimmer"
                          style={{
                            width: `${pct}%`,
                            backgroundColor:
                              pct >= 100 ? 'var(--in)' : 'var(--gold)',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-[13px] m-0" style={{ color: 'var(--mut)' }}>
                Belum ada target wishlist bersama. Tekan tombol <b>+ Tambah</b> untuk menambahkan target.
              </p>
            )}
          </MotionCard>
        </div>
      </div>
    </div>
  );
};
