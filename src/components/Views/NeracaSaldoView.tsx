import React from 'react';
import type { AkunJenis, FinanceState, LapMode, PeriodRange } from '../../types/finance';
import {
  addDays,
  byKode,
  debitNormal,
  fmt,
  JENIS,
  lbl,
  mut,
  r2,
  saldoAt,
  uName,
} from '../../utils/accounting';
import { AnimNominal, MotionCard, NominalAnimScope, ScrollRevealWords } from '../Animations';

interface NeracaSaldoViewProps {
  S: FinanceState;
  lapMode: LapMode;
  per: PeriodRange;
  setPer: (p: PeriodRange) => void;
  setPerPreset: (k: 'w' | 'm' | 'l' | 'y') => void;
  onOpenBB: (id: number) => void;
}

export const NeracaSaldoView: React.FC<NeracaSaldoViewProps> = ({
  S,
  lapMode,
  per,
  setPer,
  setPerPreset,
  onOpenBB,
}) => {
  const pb = addDays(per.a, -1);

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

  if (!S.akun.length) {
    return (
      <div>
        {periodControls}
        <MotionCard>
          <p className="m-0 text-[13px]" style={{ color: 'var(--mut)' }}>
            Belum ada akun.
          </p>
        </MotionCard>
      </div>
    );
  }

  if (lapMode === 'pisah') {
    let dA = 0;
    let kA = 0;
    let dB = 0;
    let kB = 0;

    return (
      <NominalAnimScope scope={lapMode}>
      <div>
        {periodControls}
        <MotionCard className="!p-3 overflow-x-auto">
          <table className="w-full border-collapse text-[12.5px] leading-tight">
            <thead>
              <tr style={{ color: 'var(--mut)' }}>
                <th
                  rowSpan={2}
                  className="text-left py-1.5 px-1.5 font-bold border-b align-bottom"
                  style={{ borderColor: 'var(--line)' }}
                >
                  Akun
                </th>
                <th
                  colSpan={2}
                  className="text-center py-1 px-1.5 font-bold border-b border-l"
                  style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
                >
                  Saldo {uName(S, 'A')}
                </th>
                <th
                  colSpan={2}
                  className="text-center py-1 px-1.5 font-bold border-b border-l"
                  style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
                >
                  Saldo {uName(S, 'B')}
                </th>
              </tr>
              <tr style={{ color: 'var(--mut)' }}>
                <th
                  className="text-right py-1 px-1.5 font-semibold border-b border-l"
                  style={{ borderColor: 'var(--line)' }}
                >
                  Debit
                </th>
                <th
                  className="text-right py-1 px-1.5 font-semibold border-b"
                  style={{ borderColor: 'var(--line)' }}
                >
                  Kredit
                </th>
                <th
                  className="text-right py-1 px-1.5 font-semibold border-b border-l"
                  style={{ borderColor: 'var(--line)' }}
                >
                  Debit
                </th>
                <th
                  className="text-right py-1 px-1.5 font-semibold border-b"
                  style={{ borderColor: 'var(--line)' }}
                >
                  Kredit
                </th>
              </tr>
            </thead>
            <tbody>
              {(Object.entries(JENIS) as Array<[string, string]>).map(([jk, jl]) => {
                const jenisNum = +jk as AkunJenis;
                const list = S.akun.filter((a) => a.jenis === jenisNum).sort(byKode);
                if (!list.length) return null;
                return (
                  <React.Fragment key={jk}>
                    <tr>
                      <td
                        colSpan={5}
                        className="py-1 px-1.5 font-bold text-[12.5px] rounded"
                        style={{ backgroundColor: 'var(--bg)', color: 'var(--acc)' }}
                      >
                        {jl}
                      </td>
                    </tr>
                    {list.map((a) => {
                      const sA =
                        a.jenis >= 4 ? mut(S, a, per, 'A') : saldoAt(S, a, per.b, 'A');
                      const sB =
                        a.jenis >= 4 ? mut(S, a, per, 'B') : saldoAt(S, a, per.b, 'B');
                      const onDA = debitNormal(a) ? sA >= 0 : sA < 0;
                      const vA = Math.abs(sA);
                      const onDB = debitNormal(a) ? sB >= 0 : sB < 0;
                      const vB = Math.abs(sB);
                      if (onDA) dA += vA;
                      else kA += vA;
                      if (onDB) dB += vB;
                      else kB += vB;
                      return (
                        <tr
                          key={a.id}
                          onClick={() => onOpenBB(a.id)}
                          className="cursor-pointer hover:bg-[var(--bg)] border-b"
                          style={{ borderColor: 'var(--line)' }}
                        >
                          <td className="py-[4px] px-1.5 pl-3 truncate max-w-[180px]">
                            {lbl(a)}
                          </td>
                          <td
                            className="py-[4px] px-1.5 text-right font-num border-l"
                            style={{ borderColor: 'var(--line)' }}
                          >
                            {onDA && vA ? <AnimNominal text={fmt(vA)} stepMs={18} /> : ''}
                          </td>
                          <td className="py-[4px] px-1.5 text-right font-num">
                            {!onDA && vA ? <AnimNominal text={fmt(vA)} stepMs={18} /> : ''}
                          </td>
                          <td
                            className="py-[4px] px-1.5 text-right font-num border-l"
                            style={{ borderColor: 'var(--line)' }}
                          >
                            {onDB && vB ? <AnimNominal text={fmt(vB)} stepMs={18} /> : ''}
                          </td>
                          <td className="py-[4px] px-1.5 text-right font-num">
                            {!onDB && vB ? <AnimNominal text={fmt(vB)} stepMs={18} /> : ''}
                          </td>
                        </tr>
                      );
                    })}
                  </React.Fragment>
                );
              })}
              <tr
                className="font-bold border-t-2"
                style={{ borderColor: 'var(--ink)' }}
              >
                <td className="py-1.5 px-1.5">Total</td>
                <td
                  className="py-1.5 px-1.5 text-right font-num border-l"
                  style={{ borderColor: 'var(--line)' }}
                >
                  <AnimNominal text={fmt(dA)} delay={50} stepMs={22} />
                </td>
                <td className="py-1.5 px-1.5 text-right font-num">
                  <AnimNominal text={fmt(kA)} delay={50} stepMs={22} />
                </td>
                <td
                  className="py-1.5 px-1.5 text-right font-num border-l"
                  style={{ borderColor: 'var(--line)' }}
                >
                  <AnimNominal text={fmt(dB)} delay={50} stepMs={22} />
                </td>
                <td className="py-1.5 px-1.5 text-right font-num">
                  <AnimNominal text={fmt(kB)} delay={50} stepMs={22} />
                </td>
              </tr>
            </tbody>
          </table>
        </MotionCard>
      </div>
      </NominalAnimScope>
    );
  }

  let D = 0;
  let K = 0;

  const prior =
    S.akun
      .filter((a) => a.jenis === 4)
      .reduce((s, a) => s + saldoAt(S, a, pb, 'all'), 0) -
    S.akun
      .filter((a) => a.jenis === 5)
      .reduce((s, a) => s + saldoAt(S, a, pb, 'all'), 0);

  return (
    <NominalAnimScope scope={lapMode}>
    <div>
      {periodControls}
      <MotionCard className="!p-3">
        <div
          className="grid grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,1fr)] gap-1.5 py-1 text-[12px] font-bold border-b"
          style={{ color: 'var(--mut)', borderColor: 'var(--line)' }}
        >
          <div>Akun</div>
          <div className="text-right">Debit</div>
          <div className="text-right">Kredit</div>
        </div>

        {(Object.entries(JENIS) as Array<[string, string]>).map(([jk, jl]) => {
          const jenisNum = +jk as AkunJenis;
          const list = S.akun.filter((a) => a.jenis === jenisNum).sort(byKode);
          if (!list.length) return null;
          return (
            <React.Fragment key={jk}>
              <div
                className="py-1 px-2 mt-1.5 rounded font-bold text-[12.5px] leading-tight"
                style={{ backgroundColor: 'var(--bg)', color: 'var(--acc)' }}
              >
                {jl}
              </div>
              {list.map((a) => {
                const s =
                  a.jenis >= 4 ? mut(S, a, per, 'all') : saldoAt(S, a, per.b, 'all');
                const onD = debitNormal(a) ? s >= 0 : s < 0;
                const v = Math.abs(s);
                if (onD) D += v;
                else K += v;
                return (
                  <div
                    key={a.id}
                    onClick={() => onOpenBB(a.id)}
                    className="grid grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,1fr)] gap-1.5 py-[4px] pl-2.5 border-b text-[12.5px] leading-tight cursor-pointer hover:bg-[var(--bg)] items-center"
                    style={{ borderColor: 'var(--line)' }}
                  >
                    <div className="truncate">{lbl(a)}</div>
                    <div className="text-right font-num">
                      {onD && v ? <AnimNominal text={fmt(v)} stepMs={18} /> : ''}
                    </div>
                    <div className="text-right font-num">
                      {!onD && v ? <AnimNominal text={fmt(v)} stepMs={18} /> : ''}
                    </div>
                  </div>
                );
              })}
            </React.Fragment>
          );
        })}

        {r2(prior) !== 0 && (() => {
          const onD = prior < 0;
          const v = Math.abs(prior);
          if (onD) D += v;
          else K += v;
          return (
            <>
              <div
                className="py-1 px-2 mt-1.5 rounded font-bold text-[12.5px] leading-tight"
                style={{ backgroundColor: 'var(--bg)', color: 'var(--acc)' }}
              >
                Laba ditahan
              </div>
              <div
                className="grid grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,1fr)] gap-1.5 py-[4px] pl-2.5 border-b text-[12.5px] leading-tight"
                style={{ borderColor: 'var(--line)' }}
              >
                <div>Laba (rugi) sebelum periode</div>
                <div className="text-right font-num">{onD ? <AnimNominal text={fmt(v)} stepMs={18} /> : ''}</div>
                <div className="text-right font-num">{!onD ? <AnimNominal text={fmt(v)} stepMs={18} /> : ''}</div>
              </div>
            </>
          );
        })()}

        <div
          className="grid grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,1fr)] gap-1.5 pt-1.5 mt-1.5 border-t-2 font-bold text-[13px]"
          style={{ borderColor: 'var(--ink)' }}
        >
          <div>Total</div>
          <div className="text-right font-num"><AnimNominal text={fmt(D)} delay={50} stepMs={22} /></div>
          <div className="text-right font-num"><AnimNominal text={fmt(K)} delay={50} stepMs={22} /></div>
        </div>
      </MotionCard>

      {(() => {
        const sel = r2(D - K);
        return sel === 0 ? (
          <MotionCard className="!py-3 !px-4 font-bold" style={{ color: 'var(--in)' }}>
            <ScrollRevealWords text="Balance: total debit sama dengan total kredit." />
          </MotionCard>
        ) : (
          <MotionCard className="!py-3 !px-4 font-bold" style={{ color: 'var(--out)' }}>
            <ScrollRevealWords text={`Belum balance, selisih ${fmt(Math.abs(sel))}.`} />
          </MotionCard>
        );
      })()}
    </div>
    </NominalAnimScope>
  );
};
