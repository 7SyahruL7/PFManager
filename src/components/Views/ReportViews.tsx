import React, { useState } from 'react';
import type { FinanceState, LapMode, PeriodRange, UserFilter } from '../../types/finance';
import {
  byKode,
  flow,
  fmt,
  invs,
  isAccountAllowedForUser,
  lbl,
  mut,
  pemilikLabel,
  r2,
  rp,
  saldoAt,
  tgl,
  uName,
} from '../../utils/accounting';
import { AnimNominal, MotionCard, NominalAnimScope, ScrollRevealWords } from '../Animations';

interface LaporanViewProps {
  S: FinanceState;
  lapMode: LapMode;
  per: PeriodRange;
  setPer: (p: PeriodRange) => void;
  setPerPreset: (k: 'w' | 'm' | 'l' | 'y') => void;
}

export const LaporanView: React.FC<LaporanViewProps> = ({
  S,
  lapMode,
  per,
  setPer,
  setPerPreset,
}) => {
  const [lapTab, setLapTab] = useState<'lr' | 'nr'>('lr');
  const J = (j: 1 | 2 | 3 | 4 | 5) =>
    S.akun.filter((a) => a.jenis === j).sort(byKode);

  const periodControls = (
    <>
      <div className="flex gap-1.5 overflow-x-auto pb-1 mb-2.5">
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
            className="shrink-0 rounded-full border px-3.5 py-1.5 text-[13px] font-medium cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
          >
            {t}
          </button>
        ))}
      </div>
      <MotionCard className="!p-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[12px] mb-1" style={{ color: 'var(--mut)' }}>
              Dari tanggal
            </label>
            <input
              type="date"
              value={per.a}
              onChange={(e) => setPer({ ...per, a: e.target.value })}
              className="w-full rounded-xl border px-3 py-2 text-[13.5px]"
              style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
            />
          </div>
          <div>
            <label className="block text-[12px] mb-1" style={{ color: 'var(--mut)' }}>
              Sampai tanggal
            </label>
            <input
              type="date"
              value={per.b}
              onChange={(e) => setPer({ ...per, b: e.target.value })}
              className="w-full rounded-xl border px-3 py-2 text-[13.5px]"
              style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
            />
          </div>
        </div>
      </MotionCard>
    </>
  );

  return (
    <NominalAnimScope scope={`${lapMode}-${lapTab}`}>
    <div>
      <div className="flex gap-1.5 mb-2.5">
        {(
          [
            ['lr', 'Laba Rugi'],
            ['nr', 'Neraca'],
          ] as const
        ).map(([k, t]) => {
          const on = lapTab === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setLapTab(k)}
              className="rounded-full border px-4 py-1.5 text-[13px] cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: on ? 'var(--bg)' : 'var(--card)',
                borderColor: on ? 'var(--gold)' : 'var(--line)',
                fontWeight: on ? 700 : 500,
              }}
            >
              {t}
            </button>
          );
        })}
      </div>

      {lapTab === 'lr' ? (
        (() => {
          const P = J(4);
          const B = J(5);
          if (lapMode === 'pisah') {
            const sumPA = P.reduce((s, a) => s + mut(S, a, per, 'A'), 0);
            const sumPB = P.reduce((s, a) => s + mut(S, a, per, 'B'), 0);
            const sumBA = B.reduce((s, a) => s + mut(S, a, per, 'A'), 0);
            const sumBB = B.reduce((s, a) => s + mut(S, a, per, 'B'), 0);
            const lbA = sumPA - sumBA;
            const lbB = sumPB - sumBB;
            return (
              <>
                {periodControls}
                <MotionCard>
                  <h2 className="text-[17px] font-bold mb-2">
                    <ScrollRevealWords
                      text={`Laba Rugi (${uName(S, 'A')} & ${uName(S, 'B')})`}
                    />
                  </h2>
                  <table className="w-full border-collapse text-[13px]">
                    <thead>
                      <tr
                        className="border-b"
                        style={{ color: 'var(--mut)', borderColor: 'var(--line)' }}
                      >
                        <th className="text-left py-1.5">Akun</th>
                        <th className="text-right py-1.5">{uName(S, 'A')}</th>
                        <th className="text-right py-1.5">{uName(S, 'B')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td colSpan={3} className="py-1.5 font-bold">
                          Pendapatan
                        </td>
                      </tr>
                      {P.map((a) => (
                        <tr
                          key={a.id}
                          className="border-b"
                          style={{ borderColor: 'var(--line)' }}
                        >
                          <td className="py-1.5">{lbl(a)}</td>
                          <td className="py-1.5 text-right font-num">
                            <AnimNominal text={fmt(mut(S, a, per, 'A'))} stepMs={18} />
                          </td>
                          <td className="py-1.5 text-right font-num">
                            <AnimNominal text={fmt(mut(S, a, per, 'B'))} stepMs={18} />
                          </td>
                        </tr>
                      ))}
                      <tr
                        className="font-bold border-b"
                        style={{ borderColor: 'var(--line)' }}
                      >
                        <td className="py-1.5">Total Pendapatan</td>
                        <td className="py-1.5 text-right font-num"><AnimNominal text={fmt(sumPA)} delay={40} stepMs={22} /></td>
                        <td className="py-1.5 text-right font-num"><AnimNominal text={fmt(sumPB)} delay={40} stepMs={22} /></td>
                      </tr>
                      <tr>
                        <td colSpan={3} className="py-1.5 font-bold">
                          Beban
                        </td>
                      </tr>
                      {B.map((a) => (
                        <tr
                          key={a.id}
                          className="border-b"
                          style={{ borderColor: 'var(--line)' }}
                        >
                          <td className="py-1.5">{lbl(a)}</td>
                          <td className="py-1.5 text-right font-num">
                            <AnimNominal text={fmt(mut(S, a, per, 'A'))} stepMs={18} />
                          </td>
                          <td className="py-1.5 text-right font-num">
                            <AnimNominal text={fmt(mut(S, a, per, 'B'))} stepMs={18} />
                          </td>
                        </tr>
                      ))}
                      <tr
                        className="font-bold border-b"
                        style={{ borderColor: 'var(--line)' }}
                      >
                        <td className="py-1.5">Total Beban</td>
                        <td className="py-1.5 text-right font-num"><AnimNominal text={fmt(sumBA)} delay={40} stepMs={22} /></td>
                        <td className="py-1.5 text-right font-num"><AnimNominal text={fmt(sumBB)} delay={40} stepMs={22} /></td>
                      </tr>
                      <tr className="font-bold text-[14px]">
                        <td className="py-2">Laba (Rugi) Bersih</td>
                        <td
                          className="py-2 text-right font-num"
                          style={{ color: lbA < 0 ? 'var(--out)' : 'var(--in)' }}
                        >
                          <AnimNominal text={fmt(lbA)} delay={70} stepMs={24} />
                        </td>
                        <td
                          className="py-2 text-right font-num"
                          style={{ color: lbB < 0 ? 'var(--out)' : 'var(--in)' }}
                        >
                          <AnimNominal text={fmt(lbB)} delay={70} stepMs={24} />
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </MotionCard>
              </>
            );
          }

          const tp = P.reduce((s, a) => s + mut(S, a, per, 'all'), 0);
          const tb = B.reduce((s, a) => s + mut(S, a, per, 'all'), 0);
          const lb = tp - tb;
          return (
            <>
              {periodControls}
              <MotionCard>
                <h2 className="text-[17px] font-bold mb-1">
                  <ScrollRevealWords text="Laporan Laba Rugi" />
                </h2>
                <div className="text-[12.5px] mb-3" style={{ color: 'var(--mut)' }}>
                  Periode {tgl(per.a)} s/d {tgl(per.b)}
                </div>

                <div className="font-bold mb-1">Pendapatan</div>
                {P.length ? (
                  P.map((a) => (
                    <div key={a.id} className="flex justify-between py-1 text-[14px]">
                      <span>{lbl(a)}</span>
                      <span className="font-num"><AnimNominal text={fmt(mut(S, a, per, 'all'))} stepMs={18} /></span>
                    </div>
                  ))
                ) : (
                  <div className="text-[13px]" style={{ color: 'var(--mut)' }}>
                    Belum ada akun pendapatan.
                  </div>
                )}
                <div
                  className="flex justify-between py-1.5 font-bold border-t mt-1"
                  style={{ borderColor: 'var(--line)' }}
                >
                  <span>Total pendapatan</span>
                  <span className="font-num"><AnimNominal text={fmt(tp)} delay={40} stepMs={22} /></span>
                </div>

                <div className="font-bold mt-3 mb-1">Beban</div>
                {B.length ? (
                  B.map((a) => (
                    <div key={a.id} className="flex justify-between py-1 text-[14px]">
                      <span>{lbl(a)}</span>
                      <span className="font-num"><AnimNominal text={fmt(mut(S, a, per, 'all'))} stepMs={18} /></span>
                    </div>
                  ))
                ) : (
                  <div className="text-[13px]" style={{ color: 'var(--mut)' }}>
                    Belum ada akun beban.
                  </div>
                )}
                <div
                  className="flex justify-between py-1.5 font-bold border-t mt-1"
                  style={{ borderColor: 'var(--line)' }}
                >
                  <span>Total beban</span>
                  <span className="font-num"><AnimNominal text={fmt(tb)} delay={40} stepMs={22} /></span>
                </div>

                <div
                  className="flex justify-between pt-2.5 mt-2.5 border-t-2 text-[17px] font-bold"
                  style={{ borderColor: 'var(--ink)' }}
                >
                  <span>{lb < 0 ? 'Rugi bersih' : 'Laba bersih'}</span>
                  <span
                    className="font-num"
                    style={{ color: lb < 0 ? 'var(--out)' : 'var(--in)' }}
                  >
                    <AnimNominal text={fmt(lb)} delay={70} stepMs={24} />
                  </span>
                </div>
              </MotionCard>
            </>
          );
        })()
      ) : (
        (() => {
          const dt = per.b;
          const As = J(1);
          const Kw = J(2);
          const Md = J(3);

          const dateBox = (
            <MotionCard className="!p-3.5">
              <label className="block text-[12px] mb-1" style={{ color: 'var(--mut)' }}>
                Per tanggal
              </label>
              <input
                type="date"
                value={dt}
                onChange={(e) => setPer({ ...per, b: e.target.value })}
                className="w-full rounded-xl border px-3 py-2 text-[13.5px]"
                style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
              />
            </MotionCard>
          );

          if (lapMode === 'pisah') {
            const calcU = (uf: 'A' | 'B') => {
              const ta = As.reduce((s, a) => s + saldoAt(S, a, dt, uf), 0);
              const tk = Kw.reduce((s, a) => s + saldoAt(S, a, dt, uf), 0);
              const lb =
                J(4).reduce((s, a) => s + saldoAt(S, a, dt, uf), 0) -
                J(5).reduce((s, a) => s + saldoAt(S, a, dt, uf), 0);
              const tm = Md.reduce((s, a) => s + saldoAt(S, a, dt, uf), 0) + lb;
              return { ta, tk, tm };
            };
            const uA = calcU('A');
            const uB = calcU('B');
            return (
              <>
                {dateBox}
                <MotionCard>
                  <h2 className="text-[17px] font-bold mb-2">
                    <ScrollRevealWords
                      text={`Neraca (${uName(S, 'A')} & ${uName(S, 'B')})`}
                    />
                  </h2>
                  <table className="w-full border-collapse text-[13px]">
                    <thead>
                      <tr
                        className="border-b"
                        style={{ color: 'var(--mut)', borderColor: 'var(--line)' }}
                      >
                        <th className="text-left py-1.5">Komponen</th>
                        <th className="text-right py-1.5">{uName(S, 'A')}</th>
                        <th className="text-right py-1.5">{uName(S, 'B')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b" style={{ borderColor: 'var(--line)' }}>
                        <td className="py-2 font-bold">Total Aset</td>
                        <td className="py-2 text-right font-num font-bold">
                          <AnimNominal text={fmt(uA.ta)} delay={30} stepMs={22} />
                        </td>
                        <td className="py-2 text-right font-num font-bold">
                          <AnimNominal text={fmt(uB.ta)} delay={30} stepMs={22} />
                        </td>
                      </tr>
                      <tr className="border-b" style={{ borderColor: 'var(--line)' }}>
                        <td className="py-2 font-bold">Total Kewajiban</td>
                        <td className="py-2 text-right font-num font-bold">
                          <AnimNominal text={fmt(uA.tk)} delay={55} stepMs={22} />
                        </td>
                        <td className="py-2 text-right font-num font-bold">
                          <AnimNominal text={fmt(uB.tk)} delay={55} stepMs={22} />
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2 font-bold">Total Ekuitas + Laba</td>
                        <td className="py-2 text-right font-num font-bold">
                          <AnimNominal text={fmt(uA.tm)} delay={80} stepMs={22} />
                        </td>
                        <td className="py-2 text-right font-num font-bold">
                          <AnimNominal text={fmt(uB.tm)} delay={80} stepMs={22} />
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </MotionCard>
              </>
            );
          }

          const ta = As.reduce((s, a) => s + saldoAt(S, a, dt, 'all'), 0);
          const tk = Kw.reduce((s, a) => s + saldoAt(S, a, dt, 'all'), 0);
          const laba =
            J(4).reduce((s, a) => s + saldoAt(S, a, dt, 'all'), 0) -
            J(5).reduce((s, a) => s + saldoAt(S, a, dt, 'all'), 0);
          const tm = Md.reduce((s, a) => s + saldoAt(S, a, dt, 'all'), 0) + laba;
          const sel = r2(ta - tk - tm);

          return (
            <>
              {dateBox}
              <MotionCard>
                <h2 className="text-[17px] font-bold mb-1">
                  <ScrollRevealWords text="Neraca" />
                </h2>
                <div className="text-[12.5px] mb-3" style={{ color: 'var(--mut)' }}>
                  Per {tgl(dt)}
                </div>

                <div className="font-bold mb-1">Aset</div>
                {As.map((a) => (
                  <div key={a.id} className="flex justify-between py-1 text-[14px]">
                    <span>{lbl(a)}</span>
                    <span className="font-num"><AnimNominal text={fmt(saldoAt(S, a, dt, 'all'))} stepMs={18} /></span>
                  </div>
                ))}
                <div
                  className="flex justify-between py-1.5 font-bold border-t mt-1"
                  style={{ borderColor: 'var(--line)' }}
                >
                  <span>Total aset</span>
                  <span className="font-num"><AnimNominal text={fmt(ta)} delay={40} stepMs={22} /></span>
                </div>

                <div className="font-bold mt-3 mb-1">Kewajiban</div>
                {Kw.map((a) => (
                  <div key={a.id} className="flex justify-between py-1 text-[14px]">
                    <span>{lbl(a)}</span>
                    <span className="font-num"><AnimNominal text={fmt(saldoAt(S, a, dt, 'all'))} stepMs={18} /></span>
                  </div>
                ))}
                <div
                  className="flex justify-between py-1.5 font-bold border-t mt-1"
                  style={{ borderColor: 'var(--line)' }}
                >
                  <span>Total kewajiban</span>
                  <span className="font-num"><AnimNominal text={fmt(tk)} delay={40} stepMs={22} /></span>
                </div>

                <div className="font-bold mt-3 mb-1">Ekuitas</div>
                {Md.map((a) => (
                  <div key={a.id} className="flex justify-between py-1 text-[14px]">
                    <span>{lbl(a)}</span>
                    <span className="font-num"><AnimNominal text={fmt(saldoAt(S, a, dt, 'all'))} stepMs={18} /></span>
                  </div>
                ))}
                <div className="flex justify-between py-1 text-[14px]">
                  <span>Laba (rugi) berjalan</span>
                  <span className="font-num"><AnimNominal text={fmt(laba)} stepMs={18} /></span>
                </div>
                <div
                  className="flex justify-between py-1.5 font-bold border-t mt-1"
                  style={{ borderColor: 'var(--line)' }}
                >
                  <span>Total ekuitas</span>
                  <span className="font-num"><AnimNominal text={fmt(tm)} delay={40} stepMs={22} /></span>
                </div>

                <div
                  className="flex justify-between pt-2.5 mt-2.5 border-t-2 text-[16px] font-bold"
                  style={{ borderColor: 'var(--ink)' }}
                >
                  <span>Kewajiban + ekuitas</span>
                  <span className="font-num"><AnimNominal text={fmt(tk + tm)} delay={70} stepMs={24} /></span>
                </div>
                {sel !== 0 ? (
                  <p className="font-bold mt-2 mb-0" style={{ color: 'var(--out)' }}>
                    Neraca belum seimbang, selisih {fmt(sel)}.
                  </p>
                ) : (
                  <p className="font-bold mt-2 mb-0" style={{ color: 'var(--in)' }}>
                    Neraca seimbang.
                  </p>
                )}
              </MotionCard>
            </>
          );
        })()
      )}
    </div>
    </NominalAnimScope>
  );
};

interface HutangPiutangViewProps {
  S: FinanceState;
  dl: { k: 'h' | 'p'; f: 'open' | 'paid' };
  setDl: (d: { k: 'h' | 'p'; f: 'open' | 'paid' }) => void;
  onOpenFlow: (pid: number, kind: 'h' | 'p') => void;
}

export const HutangPiutangView: React.FC<HutangPiutangViewProps> = ({
  S,
  dl,
  setDl,
  onOpenFlow,
}) => {
  const [subTab, setSubTab] = useState<'saldo' | 'riwayat'>('saldo');
  const [hpUser, setHpUser] = useState<UserFilter>('all');

  const filteredOrang = S.orang.filter((o) => {
    if (hpUser === 'all') return true;
    const p = o.pemilik || 'all';
    return p === 'all' || p === hpUser;
  });

  const getOrangFlowSaldo = (oId: number, oPemilik: 'all' | 'A' | 'B', kind: 'h' | 'p') => {
    if (hpUser === 'all') return flow(S, oId, kind, 'all').saldo;
    if (oPemilik === hpUser) return flow(S, oId, kind, 'all').saldo;
    return flow(S, oId, kind, hpUser).saldo;
  };

  const totalP = filteredOrang.reduce(
    (s, o) => s + getOrangFlowSaldo(o.id, o.pemilik || 'all', 'p'),
    0
  );
  const totalH = filteredOrang.reduce(
    (s, o) => s + getOrangFlowSaldo(o.id, o.pemilik || 'all', 'h'),
    0
  );

  return (
    <NominalAnimScope scope={`${subTab}-${hpUser}`}>
    <div>
      <div
        className="flex gap-1 p-1 rounded-2xl border mb-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
      >
        <button
          type="button"
          onClick={() => setSubTab('saldo')}
          className="flex-1 rounded-xl py-2 px-3 text-[13px] cursor-pointer transition-colors"
          style={{
            backgroundColor: subTab === 'saldo' ? 'var(--hero)' : 'transparent',
            color: subTab === 'saldo' ? 'var(--gold)' : 'var(--mut)',
            fontWeight: subTab === 'saldo' ? 700 : 600,
          }}
        >
          Saldo Hutang Piutang
        </button>
        <button
          type="button"
          onClick={() => setSubTab('riwayat')}
          className="flex-1 rounded-xl py-2 px-3 text-[13px] cursor-pointer transition-colors"
          style={{
            backgroundColor: subTab === 'riwayat' ? 'var(--hero)' : 'transparent',
            color: subTab === 'riwayat' ? 'var(--gold)' : 'var(--mut)',
            fontWeight: subTab === 'riwayat' ? 700 : 600,
          }}
        >
          Riwayat &amp; Daftar Hutang
        </button>
      </div>

      {subTab === 'saldo' ? (
        <>
          {/* Filter tombol: Total Keduanya, Hutang Si A, Hutang Si B */}
          <div className="flex flex-wrap gap-1.5 mb-3">
            {(
              [
                ['all', 'Total Keduanya'],
                ['A', `Hutang ${uName(S, 'A')}`],
                ['B', `Hutang ${uName(S, 'B')}`],
              ] as Array<[UserFilter, string]>
            ).map(([val, label]) => {
              const on = hpUser === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => setHpUser(val)}
                  className="rounded-full border px-3.5 py-1.5 text-[12.5px] cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: on ? 'var(--bg)' : 'var(--card)',
                    borderColor: on ? 'var(--gold)' : 'var(--line)',
                    fontWeight: on ? 700 : 500,
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div
            className="rounded-3xl p-4 mb-3.5 shadow-[0_10px_24px_rgba(16,32,61,0.18)] grid grid-cols-2 gap-3 moving-border-hero"
            style={{ background: 'var(--herog)', color: 'var(--ht)' }}
          >
            <div>
              <div className="text-[12px] opacity-80">
                Total Piutang ({hpUser === 'all' ? 'Keduanya' : uName(S, hpUser)})
              </div>
              <div className="text-[18px] sm:text-[20px] font-bold font-num mt-0.5 tabular-nums">
                <AnimNominal text={rp(totalP)} delay={30} stepMs={26} />
              </div>
            </div>
            <div>
              <div className="text-[12px] opacity-80">
                Total Hutang ({hpUser === 'all' ? 'Keduanya' : uName(S, hpUser)})
              </div>
              <div
                className="text-[18px] sm:text-[20px] font-bold font-num mt-0.5 tabular-nums"
                style={{ color: 'var(--gold)' }}
              >
                <AnimNominal text={rp(totalH)} delay={70} stepMs={26} />
              </div>
            </div>
          </div>

          <MotionCard>
            {filteredOrang.length ? (
              <table className="w-full border-collapse text-[13.5px]">
                <thead>
                  <tr
                    className="border-b"
                    style={{ color: 'var(--mut)', borderColor: 'var(--line)' }}
                  >
                    <th className="text-left py-2">Nama</th>
                    <th className="text-right py-2">Piutang</th>
                    <th className="text-right py-2">Hutang</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrang.map((o) => {
                    const pSaldo = getOrangFlowSaldo(o.id, o.pemilik || 'all', 'p');
                    const hSaldo = getOrangFlowSaldo(o.id, o.pemilik || 'all', 'h');
                    return (
                      <tr
                        key={o.id}
                        className="border-b last:border-b-0"
                        style={{ borderColor: 'var(--line)' }}
                      >
                        <td className="py-2">
                          <div className="font-medium">{o.nama}</div>
                          <div className="text-[11.5px]" style={{ color: 'var(--mut)' }}>
                            {pemilikLabel(S, o.pemilik)}
                          </div>
                        </td>
                        <td
                          onClick={() => onOpenFlow(o.id, 'p')}
                          className="py-2 text-right font-num font-bold cursor-pointer hover:underline tabular-nums"
                          style={{ color: 'var(--in)' }}
                        >
                          <AnimNominal text={fmt(pSaldo)} stepMs={20} />
                        </td>
                        <td
                          onClick={() => onOpenFlow(o.id, 'h')}
                          className="py-2 text-right font-num font-bold cursor-pointer hover:underline tabular-nums"
                          style={{ color: 'var(--out)' }}
                        >
                          <AnimNominal text={fmt(hSaldo)} stepMs={20} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <p className="m-0 text-[13px]" style={{ color: 'var(--mut)' }}>
                Belum ada nama untuk filter ini.
              </p>
            )}
          </MotionCard>
        </>
      ) : (
        <DaftarHPView
          S={S}
          dl={dl}
          setDl={setDl}
          hpUser={hpUser}
          setHpUser={setHpUser}
        />
      )}
    </div>
    </NominalAnimScope>
  );
};

interface DaftarHPViewProps {
  S: FinanceState;
  dl: { k: 'h' | 'p'; f: 'open' | 'paid' };
  setDl: (d: { k: 'h' | 'p'; f: 'open' | 'paid' }) => void;
  hpUser?: UserFilter;
  setHpUser?: (u: UserFilter) => void;
}

export const DaftarHPView: React.FC<DaftarHPViewProps> = ({
  S,
  dl,
  setDl,
  hpUser: controlledUser,
  setHpUser: setControlledUser,
}) => {
  const [localUser, setLocalUser] = useState<UserFilter>('all');
  const hpUser = controlledUser ?? localUser;
  const setHpUser = setControlledUser ?? setLocalUser;

  const L = invs(S, dl.k, 'all')
    .filter((m) => (dl.f === 'open' ? r2(m.saldo) > 0 : r2(m.saldo) <= 0))
    .filter((m) => {
      if (hpUser === 'all') return true;
      const o = S.orang.find((x) => x.id === m.orang);
      const p = o?.pemilik || 'all';
      if (p === 'A' || p === 'B') return p === hpUser;
      return (m.user || 'A') === hpUser;
    })
    .sort((a, b) => a.tgl.localeCompare(b.tgl));
  const tot = L.reduce((s, m) => s + m.saldo, 0);
  const nm = dl.k === 'h' ? 'Hutang' : 'Piutang';

  return (
    <NominalAnimScope scope={`${hpUser}-${dl.k}-${dl.f}`}>
    <div>
      {/* User ownership filter */}
      <div className="flex flex-wrap gap-1.5 mb-2.5">
        {(
          [
            ['all', 'Total Keduanya'],
            ['A', `${nm} ${uName(S, 'A')}`],
            ['B', `${nm} ${uName(S, 'B')}`],
          ] as Array<[UserFilter, string]>
        ).map(([val, label]) => {
          const on = hpUser === val;
          return (
            <button
              key={val}
              type="button"
              onClick={() => setHpUser(val)}
              className="rounded-full border px-3.5 py-1.5 text-[12.5px] cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: on ? 'var(--bg)' : 'var(--card)',
                borderColor: on ? 'var(--gold)' : 'var(--line)',
                fontWeight: on ? 700 : 500,
              }}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-1.5 mb-3">
        {(
          [
            ['Hutang', dl.k === 'h', () => setDl({ ...dl, k: 'h' })],
            ['Piutang', dl.k === 'p', () => setDl({ ...dl, k: 'p' })],
          ] as const
        ).map(([t, on, fn]) => (
          <button
            key={t}
            type="button"
            onClick={fn}
            className="rounded-full border px-3.5 py-1.5 text-[13px] cursor-pointer"
            style={{
              backgroundColor: on ? 'var(--bg)' : 'var(--card)',
              borderColor: on ? 'var(--gold)' : 'var(--line)',
              fontWeight: on ? 700 : 500,
            }}
          >
            {t}
          </button>
        ))}
        <span className="w-2" />
        {(
          [
            ['Belum lunas', dl.f === 'open', () => setDl({ ...dl, f: 'open' })],
            ['Lunas', dl.f === 'paid', () => setDl({ ...dl, f: 'paid' })],
          ] as const
        ).map(([t, on, fn]) => (
          <button
            key={t}
            type="button"
            onClick={fn}
            className="rounded-full border px-3.5 py-1.5 text-[13px] cursor-pointer"
            style={{
              backgroundColor: on ? 'var(--bg)' : 'var(--card)',
              borderColor: on ? 'var(--gold)' : 'var(--line)',
              fontWeight: on ? 700 : 500,
            }}
          >
            {t}
          </button>
        ))}
      </div>

      {dl.f === 'open' && (
        <div
          className="rounded-3xl p-4 mb-3.5 shadow-[0_10px_24px_rgba(16,32,61,0.18)] moving-border-hero"
          style={{ background: 'var(--herog)', color: 'var(--ht)' }}
        >
          <div className="text-[13px] opacity-80">
            Total {nm.toLowerCase()} belum lunas ({hpUser === 'all' ? 'Keduanya' : uName(S, hpUser)})
          </div>
          <div className="text-[24px] font-bold font-num mt-0.5">
            <AnimNominal text={rp(tot)} delay={30} stepMs={26} />
          </div>
          <div className="text-[12.5px] opacity-80 mt-0.5">
            {L.length} nomor transaksi
          </div>
        </div>
      )}

      <MotionCard>
        {L.length ? (
          <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
            {L.map((m, i) => {
              const o = S.orang.find((x) => x.id === m.orang);
              const op = m.saldo > 0;
              return (
                <div
                  key={`${m.orang}-${m.inv}-${i}`}
                  className="flex justify-between gap-2 py-2.5 first:pt-1 last:pb-1"
                  style={{ borderColor: 'var(--line)' }}
                >
                  <div>
                    <div className="font-bold text-[14px]">
                      {o ? o.nama : '?'}{' '}
                      <span
                        className="text-[11.5px] font-normal"
                        style={{ color: 'var(--mut)' }}
                      >
                        · {uName(S, m.user || 'A')}
                        {o ? ` · ${pemilikLabel(S, o.pemilik)}` : ''}
                      </span>
                    </div>
                    <div className="text-[12.5px]" style={{ color: 'var(--mut)' }}>
                      {m.inv ? `No. ${m.inv}` : 'Tanpa nomor'} · {tgl(m.tgl)}
                      {m.ket ? ` · ${m.ket}` : ''}
                    </div>
                    <div className="text-[12px]" style={{ color: 'var(--mut)' }}>
                      Total {fmt(m.total)} · Terbayar {fmt(m.paid)}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-num font-bold text-[14.5px]">
                      <AnimNominal text={fmt(m.saldo)} stepMs={20} />
                    </div>
                    <div
                      className="text-[11.5px] font-bold mt-0.5"
                      style={{ color: op ? 'var(--out)' : 'var(--in)' }}
                    >
                      {op ? 'Belum lunas' : 'Lunas'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="m-0 text-[13px]" style={{ color: 'var(--mut)' }}>
            Tidak ada data.
          </p>
        )}
      </MotionCard>
    </div>
    </NominalAnimScope>
  );
};

interface BebanViewProps {
  S: FinanceState;
  per: PeriodRange;
  setPer: (p: PeriodRange) => void;
  setPerPreset: (k: 'w' | 'm' | 'l' | 'y') => void;
  onOpenBB: (id: number) => void;
}

export const BebanView: React.FC<BebanViewProps> = ({
  S,
  per,
  setPer,
  setPerPreset,
  onOpenBB,
}) => {
  const [bebanUser, setBebanUser] = useState<UserFilter>('all');
  const PAL = [
    '#B3402A',
    '#D97706',
    '#1A5FB4',
    '#0D9488',
    '#7C3AED',
    '#DB2777',
    '#2563EB',
    '#CA8A04',
    '#059669',
    '#DC2626',
  ];
  const B = S.akun
    .filter((a) => a.jenis === 5)
    .filter((a) => (bebanUser === 'all' ? true : isAccountAllowedForUser(a, bebanUser)))
    .map((a) => ({
      id: a.id,
      kode: a.kode,
      nama: a.nama,
      total: Math.max(0, mut(S, a, per, bebanUser)),
    }))
    .sort((a, b) => b.total - a.total || a.kode.localeCompare(b.kode, 'id', { numeric: true }));
  const G = B.reduce((s, x) => s + x.total, 0);
  const mx = B.length ? Math.max(1, B[0].total) : 1;

  return (
    <NominalAnimScope scope={bebanUser}>
    <div>
      {/* User Filter Buttons */}
      <div className="flex flex-wrap gap-1.5 mb-2.5">
        {(
          [
            ['all', 'Gabungan'],
            ['A', `Milik ${uName(S, 'A')}`],
            ['B', `Milik ${uName(S, 'B')}`],
          ] as Array<[UserFilter, string]>
        ).map(([val, label]) => {
          const on = bebanUser === val;
          return (
            <button
              key={val}
              type="button"
              onClick={() => setBebanUser(val)}
              className="rounded-full border px-3.5 py-1.5 text-[12.5px] cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: on ? 'var(--bg)' : 'var(--card)',
                borderColor: on ? 'var(--gold)' : 'var(--line)',
                fontWeight: on ? 700 : 500,
              }}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1 mb-2.5">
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
            className="shrink-0 rounded-full border px-3.5 py-1.5 text-[13px] font-medium cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
          >
            {t}
          </button>
        ))}
      </div>

      <MotionCard className="!p-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[12px] mb-1" style={{ color: 'var(--mut)' }}>
              Dari tanggal
            </label>
            <input
              type="date"
              value={per.a}
              onChange={(e) => setPer({ ...per, a: e.target.value })}
              className="w-full rounded-xl border px-3 py-2 text-[13.5px]"
              style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
            />
          </div>
          <div>
            <label className="block text-[12px] mb-1" style={{ color: 'var(--mut)' }}>
              Sampai tanggal
            </label>
            <input
              type="date"
              value={per.b}
              onChange={(e) => setPer({ ...per, b: e.target.value })}
              className="w-full rounded-xl border px-3 py-2 text-[13.5px]"
              style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
            />
          </div>
        </div>
      </MotionCard>

      <div
        className="rounded-3xl p-4 mb-3.5 shadow-[0_10px_24px_rgba(16,32,61,0.18)] moving-border-hero"
        style={{ background: 'var(--herog)', color: 'var(--ht)' }}
      >
        <div className="text-[13px] opacity-80">
          Total beban dibayarkan ({bebanUser === 'all' ? 'Gabungan' : uName(S, bebanUser)})
        </div>
        <div className="text-[24px] font-bold font-num mt-0.5 tabular-nums">
          <AnimNominal text={rp(G)} delay={30} stepMs={26} />
        </div>
      </div>

      <MotionCard>
        {B.length ? (
          <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
            {B.map((b, i) => {
              const c = PAL[i % PAL.length];
              return (
                <div
                  key={b.id}
                  onClick={() => onOpenBB(b.id)}
                  className="py-2.5 first:pt-1 last:pb-1 cursor-pointer hover:opacity-85"
                  style={{ borderColor: 'var(--line)' }}
                >
                  <div className="flex justify-between items-center gap-2">
                    <div className="truncate font-semibold text-[14px]">
                      {b.nama}{' '}
                      <span className="text-[12px] font-normal" style={{ color: 'var(--mut)' }}>
                        [{b.kode}]
                      </span>
                    </div>
                    <div className="font-num text-[13.5px] shrink-0">
                      <b style={{ color: b.total > 0 ? 'var(--out)' : 'var(--mut)' }}>
                        <AnimNominal text={rp(b.total)} stepMs={20} />
                      </b>{' '}
                      <span className="text-[12px]" style={{ color: 'var(--mut)' }}>
                        ({G > 0 ? Math.round((b.total / G) * 100) : 0}%)
                      </span>
                    </div>
                  </div>
                  <div
                    className="h-2.5 rounded-full mt-1.5 overflow-hidden"
                    style={{ backgroundColor: 'var(--line)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-500 bar-shimmer"
                      style={{
                        width: `${b.total > 0 ? Math.max(3, (b.total / mx) * 100) : 0}%`,
                        backgroundColor: c,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="m-0 text-[13px]" style={{ color: 'var(--mut)' }}>
            Belum ada akun beban.
          </p>
        )}
      </MotionCard>
    </div>
    </NominalAnimScope>
  );
};
