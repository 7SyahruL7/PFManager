import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowDownLeft, ArrowUpRight, BarChart3, CalendarClock, PiggyBank, Search, Target } from 'lucide-react';
import type { FinanceState, Kriteria, PeriodRange, Trx, UserFilter, ViewName } from '../../types/finance';
import {
  addDays,
  fmt,
  getAkun,
  invs,
  JENIS,
  lbl,
  ledger,
  matchUser,
  mk,
  netw,
  pemilikLabel,
  r2,
  rp,
  sumJ,
  tgl,
  uName,
} from '../../utils/accounting';
import { AmbientIconLoop, AnimNominal, FeatureLottieAnim, MotionCard, NominalAnimScope, ScrollRevealWords } from '../Animations';

interface HomeViewProps {
  S: FinanceState;
  homeSheet: UserFilter;
  setHomeSheet: (u: UserFilter) => void;
  per: PeriodRange;
  setPer: (p: PeriodRange) => void;
  setPerPreset: (k: 'w' | 'm' | 'l' | 'y') => void;
  onNavigate: (v: ViewName) => void;
  onOpenReportHub: () => void;
  onOpenAutoDebit?: () => void;
  onOpenKrit: (g: keyof Kriteria) => void;
  onOpenPinModal: () => void;
  onTogglePin: (id: number) => void;
  onOpenBB: (id: number) => void;
  onOpenDaftar: (k: 'h' | 'p') => void;
  onOpenBeban: () => void;
  onEditTrx: (t: Trx) => void;
  onDeleteTrx: (id: number) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  S,
  homeSheet,
  setHomeSheet,
  per,
  setPer,
  setPerPreset,
  onNavigate,
  onOpenReportHub,
  onOpenAutoDebit,
  onOpenKrit,
  onOpenPinModal,
  onTogglePin,
  onOpenBB,
  onOpenDaftar,
  onOpenBeban,
  onEditTrx,
  onDeleteTrx,
}) => {
  const [search, setSearch] = useState('');
  const uf = homeSheet;

  const {
    L,
    filteredTrx,
    m,
    k,
    sel,
    rasio,
    bm,
    keys,
    B,
    mx,
    kas,
    pt,
    ht,
    kekayaan,
    bl,
    bt,
    il,
    it,
    pv,
    psel,
    pa,
    pb,
    daysN,
    avg,
    run,
    dr,
    hi,
    pi,
    htOpen,
    ptOpen,
  } = useMemo(() => {
    const L = S.trx.filter(
      (t) => matchUser(t.user, uf) && t.tgl >= per.a && t.tgl <= per.b
    );
    const q = search.toLowerCase().trim();
    const filteredTrx = L.filter(
      (t) =>
        !q ||
        (t.ket || '').toLowerCase().includes(q) ||
        t.rows.some((r) => {
          const a = getAkun(S, r.a);
          return a && lbl(a).toLowerCase().includes(q);
        })
    ).sort((x, y) => y.tgl.localeCompare(x.tgl) || y.id - x.id);

    const span = (new Date(per.b).getTime() - new Date(per.a).getTime()) / 864e5;
    const bm = span > 45;
    const B: Record<string, { m: number; k: number }> = {};
    const beban: Record<number, number> = {};
    const inc: Record<number, number> = {};
    let m = 0;
    let k = 0;
    const keyFn = (s: string) => (bm ? s.slice(0, 7) : s);

    L.forEach((t) =>
      t.rows.forEach((r) => {
        const a = getAkun(S, r.a);
        if (!a) return;
        const g = B[keyFn(t.tgl)] || (B[keyFn(t.tgl)] = { m: 0, k: 0 });
        if (a.jenis === 4) {
          const v = r.k - r.d;
          m += v;
          g.m += v;
          inc[a.id] = (inc[a.id] || 0) + v;
        }
        if (a.jenis === 5) {
          const v = r.d - r.k;
          k += v;
          g.k += v;
          beban[a.id] = (beban[a.id] || 0) + v;
        }
      })
    );

    const keys: string[] = [];
    if (span >= 0) {
      if (bm) {
        const c = new Date(per.a.slice(0, 7) + '-01T00:00:00Z');
        while (c.toISOString().slice(0, 7) <= per.b.slice(0, 7)) {
          keys.push(c.toISOString().slice(0, 7));
          c.setUTCMonth(c.getUTCMonth() + 1);
        }
      } else {
        const c = new Date(per.a + 'T00:00:00Z');
        while (c.toISOString().slice(0, 10) <= per.b) {
          keys.push(c.toISOString().slice(0, 10));
          c.setUTCDate(c.getUTCDate() + 1);
        }
      }
    }

    const mx = Math.max(
      1,
      ...keys.map((x) => Math.max(B[x] ? B[x].m : 0, B[x] ? B[x].k : 0))
    );

    const kas = S.akun
      .filter((a) => S.krit.kas.includes(a.id))
      .reduce((s, a) => s + ledger(S, a.id, uf).saldo, 0);
    const pt = S.akun
      .filter((a) => S.krit.piutang.includes(a.id))
      .reduce((s, a) => s + ledger(S, a.id, uf).saldo, 0);
    const ht = S.akun
      .filter((a) => S.krit.hutang.includes(a.id))
      .reduce((s, a) => s + ledger(S, a.id, uf).saldo, 0);
    const kekayaan = netw(S, uf);

    const bl = Object.entries(beban)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const bt = bl.reduce((s, x) => s + x[1], 0) || 1;
    const il = Object.entries(inc)
      .filter((x) => x[1] > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const it = il.reduce((s, x) => s + x[1], 0) || 1;

    const sel = m - k;
    const rasio = m > 0 ? Math.round((sel / m) * 100) : 0;

    const daysN = Math.max(
      1,
      Math.round((new Date(per.b).getTime() - new Date(per.a).getTime()) / 864e5) + 1
    );
    const pb = addDays(per.a, -1);
    const pa = addDays(pb, -(daysN - 1));
    const pv = mk(S, pa, pb, uf);
    const psel = pv.m - pv.k;
    const avg = k / daysN;
    const run = avg > 0 ? Math.floor(kas / avg) : null;
    const ast = sumJ(S, 1, uf);
    const kw = sumJ(S, 2, uf);
    const dr = ast > 0 ? Math.round((kw / ast) * 100) : 0;

    const hi = invs(S, 'h', uf).filter((x) => r2(x.saldo) > 0);
    const pi = invs(S, 'p', uf).filter((x) => r2(x.saldo) > 0);
    const htOpen = hi.reduce((s, x) => s + x.saldo, 0);
    const ptOpen = pi.reduce((s, x) => s + x.saldo, 0);

    return {
      L,
      filteredTrx,
      m,
      k,
      sel,
      rasio,
      bm,
      keys,
      B,
      mx,
      kas,
      pt,
      ht,
      kekayaan,
      bl,
      bt,
      il,
      it,
      pv,
      psel,
      pa,
      pb,
      daysN,
      avg,
      run,
      dr,
      hi,
      pi,
      htOpen,
      ptOpen,
    };
  }, [S, uf, per, search]);

  const W = 420;
  const H = 136;
  const n = Math.max(keys.length, 1);
  const bw = (W - 12) / n;
  const w = Math.max(2, Math.min(bw * 0.36, 16));
  const lab = (x: string) =>
    bm ? x.slice(5) + '/' + x.slice(2, 4) : x.slice(8) + '/' + x.slice(5, 7);

  const renderDelta = (c: number, p: number, good: boolean) => {
    if (!p && !c) return <span style={{ color: 'var(--mut)' }}>—</span>;
    if (!p) return <span style={{ color: 'var(--mut)' }}>baru</span>;
    const v = Math.round(((c - p) / Math.abs(p)) * 100);
    const up = v >= 0;
    return (
      <span
        className="font-bold text-[12px]"
        style={{ color: up === good ? 'var(--in)' : 'var(--out)' }}
      >
        {up ? '▲' : '▼'} {Math.abs(v)}%
      </span>
    );
  };

  return (
    <NominalAnimScope scope={uf}>
    <div className="space-y-4">
      {/* Segmented Sheet Selector */}
      <div
        className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl border"
        style={{
          backgroundColor: 'var(--card)',
          borderColor: 'var(--line)',
          boxShadow: '0 4px 16px rgba(16,32,61,0.05)',
        }}
        role="tablist"
        aria-label="Sheet Menu Utama"
      >
        {(
          [
            ['all', 'Gabungan'],
            ['A', uName(S, 'A')],
            ['B', uName(S, 'B')],
          ] as Array<[UserFilter, string]>
        ).map(([val, label]) => {
          const active = uf === val;
          return (
            <button
              key={val}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setHomeSheet(val)}
              className="relative rounded-xl px-2 py-2.5 text-[12.5px] sm:text-[13px] cursor-pointer truncate whitespace-nowrap transition-colors"
              style={{
                color: active ? 'var(--gold)' : 'var(--mut)',
                fontWeight: active ? 700 : 600,
              }}
            >
              {active && (
                <motion.span
                  layoutId="homeSheetPill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl"
                  style={{ backgroundColor: 'var(--hero)' }}
                />
              )}
              <span className="relative z-10">{label}</span>
            </button>
          );
        })}
      </div>

      {/* Row 1: Asymmetric Hero Vault + Pinned Accounts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Hero Vault */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-7 atelier-hero moving-border-hero p-5 sm:p-6 flex flex-col justify-between"
          style={{ background: 'var(--herog)', color: 'var(--ht)' }}
        >
          <div className="relative z-10">
            <div className="flex justify-between items-center gap-2 text-[12px] opacity-85">
              <span>
                {tgl(per.a)} – {tgl(per.b)}
              </span>
              <span className="font-display font-bold tracking-wide inline-flex items-center gap-2">
                <span className="pulse-dot" style={{ backgroundColor: 'var(--gold)' }} />
                {uf === 'all' ? 'Ringkasan Gabungan' : `Sheet ${uName(S, uf)}`}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onOpenKrit('kas')}
              className="text-left mt-4 block text-[13px] opacity-85 hover:opacity-100 transition-opacity cursor-pointer"
            >
              <ScrollRevealWords text="Total Saldo Kas ›" immediate />
            </button>

            <div
              onClick={() => onOpenKrit('kas')}
              className="font-display text-[32px] sm:text-[38px] font-extrabold tracking-tight font-num cursor-pointer leading-none mt-1.5 tabular-nums"
            >
              <AnimNominal text={rp(kas)} delay={40} stepMs={28} />
            </div>
          </div>

          <div className="relative z-10 mt-5 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => onOpenKrit('piutang')}
                className="atelier-subtile text-left p-3 cursor-pointer transition-transform active:scale-[0.98]"
              >
                <div className="text-[11.5px] opacity-75">Piutang ›</div>
                <div className="text-[14.5px] font-bold font-num tabular-nums mt-0.5">
                  <AnimNominal text={rp(pt)} delay={70} stepMs={24} />
                </div>
              </button>

              <button
                type="button"
                onClick={() => onOpenKrit('hutang')}
                className="atelier-subtile text-left p-3 cursor-pointer transition-transform active:scale-[0.98]"
              >
                <div className="text-[11.5px] opacity-75">Hutang ›</div>
                <div className="text-[14.5px] font-bold font-num tabular-nums mt-0.5">
                  <AnimNominal text={rp(ht)} delay={90} stepMs={24} />
                </div>
              </button>

              <div className="atelier-subtile p-3">
                <div className="text-[11.5px] opacity-75">Kekayaan Bersih</div>
                <div
                  className="text-[14.5px] font-bold font-num tabular-nums mt-0.5"
                  style={{ color: 'var(--gold)' }}
                >
                  <AnimNominal text={rp(kekayaan)} delay={110} stepMs={24} />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1.5 text-[13px] font-bold">
              <button
                type="button"
                onClick={onOpenReportHub}
                className="rounded-xl px-4 py-2.5 cursor-pointer transition-transform active:scale-[0.98] whitespace-nowrap"
                style={{ backgroundColor: 'var(--gold)', color: 'var(--hero)' }}
              >
                Pusat Laporan ›
              </button>
              <button
                type="button"
                onClick={() => onNavigate('tabungan')}
                className="rounded-xl px-4 py-2.5 cursor-pointer opacity-90 hover:opacity-100 transition-opacity whitespace-nowrap border"
                style={{
                  backgroundColor: 'rgba(255,255,255,0.1)',
                  borderColor: 'rgba(255,255,255,0.18)',
                  color: 'var(--ht)',
                }}
              >
                Tabungan Bersama ›
              </button>
            </div>
          </div>
        </motion.div>

        {/* Pinned Accounts Panel */}
        <MotionCard className="lg:col-span-5 !mb-0 flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center gap-2 mb-3">
              <div>
                <h2 className="font-display text-[17px] font-bold m-0">
                  <ScrollRevealWords text="Saldo Akun Pilihan" />
                </h2>
                <div className="text-[11.5px]" style={{ color: 'var(--mut)' }}>
                  Akun yang disematkan di beranda
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenPinModal}
                className="rounded-xl border px-3 py-1.5 text-[12px] font-bold cursor-pointer transition-colors hover:bg-[var(--bg)] whitespace-nowrap"
                style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
              >
                + Tambah
              </button>
            </div>

            {S.pins.length ? (
              <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
                {S.pins.map((id) => {
                  const a = getAkun(S, id);
                  if (!a) return null;
                  const s = ledger(S, id, uf).saldo;
                  return (
                    <div
                      key={id}
                      className="flex justify-between items-center gap-2 py-2.5 first:pt-1 last:pb-1"
                      style={{ borderColor: 'var(--line)' }}
                    >
                      <div
                        onClick={() => onOpenBB(a.id)}
                        className="flex-1 min-w-0 cursor-pointer hover:opacity-80"
                      >
                        <div className="text-[13.5px] truncate font-semibold">
                          {lbl(a)}
                        </div>
                        <div className="text-[11.5px]" style={{ color: 'var(--mut)' }}>
                          {JENIS[a.jenis]} · {pemilikLabel(S, a.pemilik)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <b
                          className="font-num text-[14px] tabular-nums"
                          style={{ color: s < 0 ? 'var(--out)' : 'var(--in)' }}
                        >
                          <AnimNominal text={rp(s)} delay={60} stepMs={24} />
                        </b>
                        <button
                          type="button"
                          onClick={() => onTogglePin(a.id)}
                          className="px-1.5 py-1 text-xs rounded-md cursor-pointer hover:opacity-70"
                          style={{ color: 'var(--mut)' }}
                          title="Hapus dari pilihan"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div
                className="rounded-2xl border border-dashed p-5 text-center"
                style={{ borderColor: 'var(--line)' }}
              >
                <p className="text-[13px] m-0" style={{ color: 'var(--mut)' }}>
                  Belum ada akun pilihan. Tekan <b>+ Tambah</b> untuk menyematkan saldo akun favorit.
                </p>
              </div>
            )}
          </div>
        </MotionCard>
      </div>

      {/* Row 2: Unified Period Bar + 3-Column Cashflow Pulse */}
      <MotionCard className="!mb-0 !p-4">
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
                className="shrink-0 rounded-xl border px-3.5 py-2 text-[12.5px] font-semibold cursor-pointer transition-colors hover:bg-[var(--bg)] whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--inp)',
                  borderColor: 'var(--line)',
                }}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="per-a"
                className="block text-[11.5px] mb-1"
                style={{ color: 'var(--mut)' }}
              >
                Dari tanggal
              </label>
              <input
                id="per-a"
                type="date"
                value={per.a}
                onChange={(e) => setPer({ ...per, a: e.target.value })}
                className="w-full rounded-xl border px-3 py-1.5 text-[13px]"
                style={{
                  backgroundColor: 'var(--inp)',
                  borderColor: 'var(--line)',
                }}
              />
            </div>
            <div>
              <label
                htmlFor="per-b"
                className="block text-[11.5px] mb-1"
                style={{ color: 'var(--mut)' }}
              >
                Sampai tanggal
              </label>
              <input
                id="per-b"
                type="date"
                value={per.b}
                onChange={(e) => setPer({ ...per, b: e.target.value })}
                className="w-full rounded-xl border px-3 py-1.5 text-[13px]"
                style={{
                  backgroundColor: 'var(--inp)',
                  borderColor: 'var(--line)',
                }}
              />
            </div>
          </div>
        </div>
      </MotionCard>

      {/* 3-Metric Pulse Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <MotionCard className="!mb-0 !p-4 overflow-hidden">
          <div className="h-1.5 rounded-full w-12 mb-2.5 bar-shimmer" style={{ backgroundColor: 'var(--in)' }} />
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-medium" style={{ color: 'var(--mut)' }}>
              Pemasukan
            </span>
            <AmbientIconLoop delay={0}>
              <ArrowDownLeft size={15} style={{ color: 'var(--in)' }} />
            </AmbientIconLoop>
          </div>
          <div
            className="font-display font-num text-[20px] sm:text-[22px] font-bold mt-1.5 tabular-nums"
            style={{ color: 'var(--in)' }}
          >
            <AnimNominal text={rp(m)} delay={60} stepMs={26} />
          </div>
        </MotionCard>

        <MotionCard className="!mb-0 !p-4 overflow-hidden" delay={0.04}>
          <div className="h-1.5 rounded-full w-12 mb-2.5 bar-shimmer" style={{ backgroundColor: 'var(--out)' }} />
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-medium" style={{ color: 'var(--mut)' }}>
              Pengeluaran
            </span>
            <AmbientIconLoop delay={0.45}>
              <ArrowUpRight size={15} style={{ color: 'var(--out)' }} />
            </AmbientIconLoop>
          </div>
          <div
            className="font-display font-num text-[20px] sm:text-[22px] font-bold mt-1.5 tabular-nums"
            style={{ color: 'var(--out)' }}
          >
            <AnimNominal text={rp(k)} delay={100} stepMs={26} />
          </div>
        </MotionCard>

        <MotionCard className="!mb-0 !p-4 overflow-hidden" delay={0.08}>
          <div
            className="h-1.5 rounded-full w-12 mb-2.5 bar-shimmer"
            style={{ backgroundColor: sel < 0 ? 'var(--out)' : 'var(--gold)' }}
          />
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-medium" style={{ color: 'var(--mut)' }}>
              Selisih Arus
            </span>
            <span className="text-[12px] font-num font-bold" style={{ color: 'var(--mut)' }}>
              {m > 0 ? `${rasio}%` : '—'}
            </span>
          </div>
          <div
            className="font-display font-num text-[20px] sm:text-[22px] font-bold mt-1.5 tabular-nums"
            style={{ color: sel < 0 ? 'var(--out)' : 'var(--in)' }}
          >
            <AnimNominal text={rp(sel)} delay={140} stepMs={26} />
          </div>
        </MotionCard>
      </div>

      {/* Section Fitur Utama + Lottie Slow Loop */}
      <MotionCard className="!mb-0 !p-4 sm:!p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3.5">
          <div className="flex items-center gap-3.5">
            <FeatureLottieAnim
              className="w-[64px] h-[64px] sm:w-[72px] sm:h-[72px]"
              speed={0.42}
            />
            <div>
              <h2 className="font-display text-[17px] sm:text-[18px] font-bold m-0">
                Fitur Pintar Keuangan
              </h2>
              <p className="text-[12.5px] m-0 mt-1" style={{ color: 'var(--mut)' }}>
                Kelola anggaran, tabungan target, jadwal auto debit, dan laporan lengkap.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('anggaran')}
            className="moving-border-tile rounded-2xl border p-3 text-left cursor-pointer transition-transform active:scale-[0.98] hover:bg-[var(--bg)]"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)' }}
          >
            <div
              className="w-9 h-9 rounded-xl grid place-items-center mb-2"
              style={{ backgroundColor: 'var(--hero)', color: 'var(--gold)' }}
            >
              <AmbientIconLoop delay={0}>
                <Target size={18} />
              </AmbientIconLoop>
            </div>
            <div className="font-display font-bold text-[13.5px]">Anggaran</div>
            <div className="text-[11.5px] mt-0.5" style={{ color: 'var(--mut)' }}>
              Batas belanja &amp; grafik
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('tabungan')}
            className="moving-border-tile moving-border-delay-1 rounded-2xl border p-3 text-left cursor-pointer transition-transform active:scale-[0.98] hover:bg-[var(--bg)]"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)' }}
          >
            <div
              className="w-9 h-9 rounded-xl grid place-items-center mb-2"
              style={{ backgroundColor: 'var(--hero)', color: 'var(--gold)' }}
            >
              <AmbientIconLoop delay={0.35}>
                <PiggyBank size={18} />
              </AmbientIconLoop>
            </div>
            <div className="font-display font-bold text-[13.5px]">Tabungan</div>
            <div className="text-[11.5px] mt-0.5" style={{ color: 'var(--mut)' }}>
              Wishlist &amp; progres target
            </div>
          </button>

          <button
            type="button"
            onClick={() => onOpenAutoDebit?.()}
            className="moving-border-tile moving-border-delay-2 rounded-2xl border p-3 text-left cursor-pointer transition-transform active:scale-[0.98] hover:bg-[var(--bg)]"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)' }}
          >
            <div
              className="w-9 h-9 rounded-xl grid place-items-center mb-2"
              style={{ backgroundColor: 'var(--hero)', color: 'var(--gold)' }}
            >
              <AmbientIconLoop delay={0.7}>
                <CalendarClock size={18} />
              </AmbientIconLoop>
            </div>
            <div className="font-display font-bold text-[13.5px]">Auto Debit</div>
            <div className="text-[11.5px] mt-0.5" style={{ color: 'var(--mut)' }}>
              Harian, mingguan &amp; bulanan
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenReportHub}
            className="moving-border-tile moving-border-delay-3 rounded-2xl border p-3 text-left cursor-pointer transition-transform active:scale-[0.98] hover:bg-[var(--bg)]"
            style={{ borderColor: 'var(--line)', backgroundColor: 'var(--bg)' }}
          >
            <div
              className="w-9 h-9 rounded-xl grid place-items-center mb-2"
              style={{ backgroundColor: 'var(--hero)', color: 'var(--gold)' }}
            >
              <AmbientIconLoop delay={1.05}>
                <BarChart3 size={18} />
              </AmbientIconLoop>
            </div>
            <div className="font-display font-bold text-[13.5px]">Pusat Laporan</div>
            <div className="text-[11.5px] mt-0.5" style={{ color: 'var(--mut)' }}>
              Neraca, laba rugi &amp; Excel
            </div>
          </button>
        </div>
      </MotionCard>

      {/* Row 3: Analytics Deck (Chart + KPI Matrix) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Cashflow SVG Chart */}
        <MotionCard className="lg:col-span-7 !mb-0 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
              <h2 className="font-display text-[17px] font-bold m-0">
                <ScrollRevealWords text={`Arus ${bm ? 'per Bulan' : 'per Hari'}`} />
              </h2>
              <div className="flex gap-3.5 text-[12px]" style={{ color: 'var(--mut)' }}>
                <span className="flex items-center gap-1.5">
                  <i
                    className="inline-block w-2.5 h-2.5 rounded-[3px]"
                    style={{ backgroundColor: 'var(--in)' }}
                  />
                  Pemasukan
                </span>
                <span className="flex items-center gap-1.5">
                  <i
                    className="inline-block w-2.5 h-2.5 rounded-[3px]"
                    style={{ backgroundColor: 'var(--out)' }}
                  />
                  Pengeluaran
                </span>
              </div>
            </div>

            {keys.length && (m || k) ? (
              <svg viewBox={`0 0 ${W} ${H + 20}`} className="w-full">
                {[0.25, 0.5, 0.75].map((ratio) => (
                  <line
                    key={ratio}
                    x1="0"
                    x2={W}
                    y1={H * ratio}
                    y2={H * ratio}
                    strokeDasharray="3 4"
                    style={{ stroke: 'var(--line)' }}
                  />
                ))}
                <line x1="0" x2={W} y1={H} y2={H} style={{ stroke: 'var(--line)' }} />
                {keys.map((x, i) => {
                  const g = B[x] || { m: 0, k: 0 };
                  const cx = 6 + i * bw + bw / 2;
                  const hm = (Math.max(0, g.m) / mx) * H;
                  const hk = (Math.max(0, g.k) / mx) * H;
                  return (
                    <g key={x}>
                      <rect
                        x={cx - w - 1}
                        y={H - hm}
                        width={w}
                        height={hm}
                        rx="3"
                        style={{ fill: 'var(--in)' }}
                      />
                      <rect
                        x={cx + 1}
                        y={H - hk}
                        width={w}
                        height={hk}
                        rx="3"
                        style={{ fill: 'var(--out)' }}
                      />
                    </g>
                  );
                })}
                <text x="4" y={H + 15} fontSize="10" style={{ fill: 'var(--mut)' }}>
                  {lab(keys[0])}
                </text>
                <text
                  x={W - 4}
                  y={H + 15}
                  textAnchor="end"
                  fontSize="10"
                  style={{ fill: 'var(--mut)' }}
                >
                  {lab(keys[keys.length - 1])}
                </text>
              </svg>
            ) : (
              <div
                className="rounded-2xl border border-dashed py-10 text-center text-[13px]"
                style={{ borderColor: 'var(--line)', color: 'var(--mut)' }}
              >
                Belum ada pendapatan atau beban pada periode ini.
              </div>
            )}
          </div>

          <div
            className="flex flex-wrap justify-between gap-2 pt-3 mt-3 border-t text-[12px]"
            style={{ borderColor: 'var(--line)', color: 'var(--mut)' }}
          >
            <span>Pembanding: {tgl(pa)} – {tgl(pb)}</span>
            <span className="font-num tabular-nums">
              {daysN} hari · {L.length} transaksi
            </span>
          </div>
        </MotionCard>

        {/* Period Comparison & 2x2 Health Grid */}
        <MotionCard className="lg:col-span-5 !mb-0 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-[17px] font-bold mb-2.5">
              <ScrollRevealWords text="Perbandingan & Rasio" />
            </h2>
            <div className="divide-y text-[13.5px]" style={{ borderColor: 'var(--line)' }}>
              <div className="flex justify-between items-center py-2" style={{ borderColor: 'var(--line)' }}>
                <span>Pemasukan</span>
                <span className="font-num tabular-nums">
                  <b><AnimNominal text={fmt(m)} stepMs={22} /></b> {renderDelta(m, pv.m, true)}
                </span>
              </div>
              <div className="flex justify-between items-center py-2" style={{ borderColor: 'var(--line)' }}>
                <span>Pengeluaran</span>
                <span className="font-num tabular-nums">
                  <b><AnimNominal text={fmt(k)} stepMs={22} /></b> {renderDelta(k, pv.k, false)}
                </span>
              </div>
              <div className="flex justify-between items-center py-2" style={{ borderColor: 'var(--line)' }}>
                <span>Selisih</span>
                <span className="font-num tabular-nums">
                  <b><AnimNominal text={fmt(sel)} stepMs={22} /></b> {renderDelta(sel, psel, true)}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 mt-3 pt-3 border-t" style={{ borderColor: 'var(--line)' }}>
            <div className="rounded-2xl p-3" style={{ backgroundColor: 'var(--bg)' }}>
              <div className="text-[11.5px]" style={{ color: 'var(--mut)' }}>
                Rasio Tabungan
              </div>
              <div className="font-display text-[17px] font-bold font-num tabular-nums mt-0.5">
                <AnimNominal text={`${rasio}%`} stepMs={24} />
              </div>
            </div>
            <div className="rounded-2xl p-3" style={{ backgroundColor: 'var(--bg)' }}>
              <div className="text-[11.5px]" style={{ color: 'var(--mut)' }}>
                Keluar / Hari
              </div>
              <div className="font-display text-[15px] font-bold font-num tabular-nums mt-0.5 truncate">
                <AnimNominal text={rp(Math.round(avg))} stepMs={24} />
              </div>
            </div>
            <div className="rounded-2xl p-3" style={{ backgroundColor: 'var(--bg)' }}>
              <div className="text-[11.5px]" style={{ color: 'var(--mut)' }}>
                Kas Bertahan
              </div>
              <div className="font-display text-[17px] font-bold font-num tabular-nums mt-0.5">
                {run == null ? '—' : `${run} hari`}
              </div>
            </div>
            <div className="rounded-2xl p-3" style={{ backgroundColor: 'var(--bg)' }}>
              <div className="text-[11.5px]" style={{ color: 'var(--mut)' }}>
                Hutang ÷ Aset
              </div>
              <div className="font-display text-[17px] font-bold font-num tabular-nums mt-0.5">
                {dr}%
              </div>
            </div>
          </div>
        </MotionCard>
      </div>

      {/* Row 4: 3-Column Breakdown Deck */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <MotionCard className="lg:col-span-4 !mb-0">
          <h2 className="font-display text-[16.5px] font-bold mb-2.5">
            <ScrollRevealWords text="Hutang & Piutang" />
          </h2>
          <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
            <div
              onClick={() => onOpenDaftar('h')}
              className="flex justify-between items-center py-2.5 cursor-pointer hover:opacity-80"
              style={{ borderColor: 'var(--line)' }}
            >
              <div>
                <div className="font-semibold text-[13.5px]">Hutang</div>
                <div className="text-[11.5px]" style={{ color: 'var(--mut)' }}>
                  {hi.length} belum lunas
                </div>
              </div>
              <span className="font-num font-bold tabular-nums" style={{ color: 'var(--out)' }}>
                <AnimNominal text={rp(htOpen)} stepMs={24} /> ›
              </span>
            </div>
            <div
              onClick={() => onOpenDaftar('p')}
              className="flex justify-between items-center py-2.5 cursor-pointer hover:opacity-80"
              style={{ borderColor: 'var(--line)' }}
            >
              <div>
                <div className="font-semibold text-[13.5px]">Piutang</div>
                <div className="text-[11.5px]" style={{ color: 'var(--mut)' }}>
                  {pi.length} belum lunas
                </div>
              </div>
              <span className="font-num font-bold tabular-nums" style={{ color: 'var(--in)' }}>
                <AnimNominal text={rp(ptOpen)} stepMs={24} /> ›
              </span>
            </div>
          </div>
        </MotionCard>

        <MotionCard className="lg:col-span-4 !mb-0">
          <h2 className="font-display text-[16.5px] font-bold mb-2.5">
            <ScrollRevealWords text="Sumber Pemasukan" />
          </h2>
          {il.length ? (
            il.map(([id, v]) => {
              const acc = getAkun(S, +id);
              return (
                <div key={id} className="mb-2.5 last:mb-0">
                  <div className="flex justify-between text-[13px] gap-2">
                    <span className="truncate font-medium">
                      {acc ? acc.nama : '(akun)'}
                    </span>
                    <span className="font-num tabular-nums shrink-0">
                      <AnimNominal text={fmt(v)} stepMs={22} /> · {Math.round((v / it) * 100)}%
                    </span>
                  </div>
                  <div
                    className="h-2 rounded-full mt-1 overflow-hidden"
                    style={{ backgroundColor: 'var(--line)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-500 bar-shimmer"
                      style={{
                        width: `${Math.max(3, (v / it) * 100)}%`,
                        backgroundColor: 'var(--in)',
                      }}
                    />
                  </div>
                </div>
              );
            })
          ) : (
            <p className="text-[13px] m-0" style={{ color: 'var(--mut)' }}>
              Belum ada pendapatan pada periode ini.
            </p>
          )}
        </MotionCard>

        <MotionCard className="lg:col-span-4 !mb-0">
          <div className="flex justify-between items-center mb-2.5">
            <h2 className="font-display text-[16.5px] font-bold m-0">
              <ScrollRevealWords text="Pengeluaran Terbesar" />
            </h2>
            <button
              type="button"
              onClick={onOpenBeban}
              className="rounded-xl border px-3 py-1 text-[12px] font-bold cursor-pointer"
              style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
            >
              Semua
            </button>
          </div>
          {bl.length ? (
            bl.map(([id, v]) => {
              const acc = getAkun(S, +id);
              return (
                <div key={id} className="mb-2.5 last:mb-0">
                  <div className="flex justify-between text-[13px] gap-2">
                    <span className="truncate font-medium">
                      {acc ? acc.nama : '(akun)'}
                    </span>
                    <span className="font-num tabular-nums shrink-0">
                      <AnimNominal text={fmt(v)} stepMs={22} /> · {Math.round((v / bt) * 100)}%
                    </span>
                  </div>
                  <div
                    className="h-2 rounded-full mt-1 overflow-hidden"
                    style={{ backgroundColor: 'var(--line)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-500 bar-shimmer"
                      style={{
                        width: `${Math.max(3, (v / bt) * 100)}%`,
                        backgroundColor: 'var(--gold)',
                      }}
                    />
                  </div>
                </div>
              );
            })
          ) : (
            <p className="text-[13px] m-0" style={{ color: 'var(--mut)' }}>
              Belum ada beban pada periode ini.
            </p>
          )}
        </MotionCard>
      </div>

      {/* Row 5: Transaction Ledger */}
      <MotionCard className="!mb-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3">
          <h2 className="font-display text-[17px] font-bold m-0">
            <ScrollRevealWords text={`Riwayat Transaksi (${L.length})`} />
          </h2>
          <div className="relative sm:w-72">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--mut)' }}
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari keterangan atau akun..."
              className="w-full rounded-xl border pl-9 pr-3 py-2 text-[13.5px]"
              style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
            />
          </div>
        </div>

        {filteredTrx.length ? (
          <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
            {filteredTrx.map((t) => {
              const o = S.orang.find((x) => x.id === t.orang);
              const noTxt = t.no || t.inv || t.ref;
              return (
                <div
                  key={t.id}
                  className="flex justify-between gap-2.5 py-3 first:pt-1 last:pb-1"
                  style={{ borderColor: 'var(--line)' }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <b className="text-[14.5px]">
                        {t.ket || '(tanpa keterangan)'}
                      </b>
                      <span
                        className="text-[11.5px] font-semibold"
                        style={{ color: 'var(--acc)' }}
                      >
                        · {uName(S, t.user || 'A')}
                      </span>
                    </div>
                    <div
                      className="text-[12.5px] mt-0.5"
                      style={{ color: 'var(--mut)' }}
                    >
                      {tgl(t.tgl)}
                      {noTxt ? ` · No ${noTxt}` : ''}
                      {t.hp?.m === 'l' && t.hp.pay
                        ? ` · Melunasi ${t.hp.pay.map((p) => p.no).join(', ')}`
                        : ''}
                      {o ? ` · ${o.nama}` : ''}
                    </div>
                    <div className="mt-1 space-y-0.5">
                      {t.rows.map((r, idx) => {
                        const a = getAkun(S, r.a);
                        return (
                          <div
                            key={idx}
                            className="text-[12.5px]"
                            style={{ color: 'var(--mut)' }}
                          >
                            {a ? lbl(a) : '(akun dihapus)'} —{' '}
                            {r.d ? `D ${fmt(r.d)}` : `K ${fmt(r.k)}`}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-num font-bold text-[14.5px] mb-1.5 tabular-nums">
                      <AnimNominal text={fmt(t.rows.reduce((s, r) => s + r.d, 0))} stepMs={22} />
                    </div>
                    <div className="flex gap-1 justify-end">
                      <button
                        type="button"
                        onClick={() => onEditTrx(t)}
                        className="rounded-xl border px-2.5 py-1 text-[12px] font-bold cursor-pointer hover:bg-[var(--bg)]"
                        style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTrx(t.id)}
                        className="rounded-xl border px-2.5 py-1 text-[12px] font-bold cursor-pointer hover:bg-[var(--bg)]"
                        style={{ borderColor: 'var(--line)', color: 'var(--out)' }}
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-[13px] m-0" style={{ color: 'var(--mut)' }}>
            Tidak ada transaksi pada periode &amp; sheet ini. Tekan tombol + untuk mencatat.
          </p>
        )}
      </MotionCard>
    </div>
    </NominalAnimScope>
  );
};
