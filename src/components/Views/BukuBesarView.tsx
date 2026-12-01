import React from 'react';
import type { FinanceState, LapMode } from '../../types/finance';
import {
  byKode,
  fmt,
  JENIS,
  lbl,
  ledger,
  pemilikLabel,
  rp,
  tgl,
  uName,
} from '../../utils/accounting';
import { AnimNominal, MotionCard, NominalAnimScope, ScrollRevealWords } from '../Animations';

interface BukuBesarViewProps {
  S: FinanceState;
  lapMode: LapMode;
}

export const BukuBesarView: React.FC<BukuBesarViewProps> = ({ S, lapMode }) => {
  if (!S.akun.length) {
    return (
      <MotionCard>
        <p className="m-0 text-[13px]" style={{ color: 'var(--mut)' }}>
          Belum ada akun.
        </p>
      </MotionCard>
    );
  }

  const sorted = [...S.akun].sort((a, b) => a.jenis - b.jenis || byKode(a, b));

  return (
    <NominalAnimScope scope={lapMode}>
    <div>
      {sorted.map((a, cardIdx) => {
        if (lapMode === 'pisah') {
          const lA = ledger(S, a.id, 'A');
          const lB = ledger(S, a.id, 'B');
          const rowsA = lA.out.map((x) => ({
            tgl: x.t.tgl,
            ket: x.t.ket || '',
            d: x.r.d,
            k: x.r.k,
            id: x.t.id,
            u: 'A' as const,
          }));
          const rowsB = lB.out.map((x) => ({
            tgl: x.t.tgl,
            ket: x.t.ket || '',
            d: x.r.d,
            k: x.r.k,
            id: x.t.id,
            u: 'B' as const,
          }));
          const all = [...rowsA, ...rowsB].sort(
            (x, y) => x.tgl.localeCompare(y.tgl) || x.id - y.id
          );

          return (
            <MotionCard
              key={a.id}
              delay={Math.min(cardIdx * 0.03, 0.2)}
              className="!p-3 !mb-2.5 overflow-x-auto"
            >
              <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <b className="text-[13.5px]">{lbl(a)}</b>{' '}
                  <span className="text-[11.5px]" style={{ color: 'var(--mut)' }}>
                    · Pemilik: {pemilikLabel(S, a.pemilik)}
                  </span>
                </div>
                <div className="text-[11.5px]" style={{ color: 'var(--mut)' }}>
                  {JENIS[a.jenis]} · Awal {fmt(a.awal || 0)}
                </div>
              </div>

              {/* 2-row thead: Saldo User A & Saldo User B positioned directly ABOVE their Debit & Kredit columns */}
              <table className="w-full border-collapse text-[12px] leading-[1.2]">
                <thead>
                  <tr style={{ backgroundColor: 'var(--bg)' }}>
                    <th
                      rowSpan={2}
                      className="text-left py-1 px-1.5 font-bold border-b align-bottom"
                      style={{ borderColor: 'var(--line)', color: 'var(--mut)' }}
                    >
                      Tgl / Ket
                    </th>
                    <th
                      colSpan={2}
                      className="text-center py-1 px-1.5 font-bold border-b border-l"
                      style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
                    >
                      Saldo {uName(S, 'A')}:{' '}
                      <span className="font-num" style={{ color: 'var(--in)' }}>
                        <AnimNominal text={fmt(lA.saldo)} stepMs={20} />
                      </span>
                    </th>
                    <th
                      colSpan={2}
                      className="text-center py-1 px-1.5 font-bold border-b border-l"
                      style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
                    >
                      Saldo {uName(S, 'B')}:{' '}
                      <span className="font-num" style={{ color: 'var(--in)' }}>
                        <AnimNominal text={fmt(lB.saldo)} stepMs={20} />
                      </span>
                    </th>
                  </tr>
                  <tr style={{ color: 'var(--mut)' }}>
                    <th
                      className="text-right py-[3px] px-1.5 font-semibold border-b border-l"
                      style={{ borderColor: 'var(--line)' }}
                    >
                      Debit
                    </th>
                    <th
                      className="text-right py-[3px] px-1.5 font-semibold border-b"
                      style={{ borderColor: 'var(--line)' }}
                    >
                      Kredit
                    </th>
                    <th
                      className="text-right py-[3px] px-1.5 font-semibold border-b border-l"
                      style={{ borderColor: 'var(--line)' }}
                    >
                      Debit
                    </th>
                    <th
                      className="text-right py-[3px] px-1.5 font-semibold border-b"
                      style={{ borderColor: 'var(--line)' }}
                    >
                      Kredit
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {all.length ? (
                    all.map((x, idx) => (
                      <tr
                        key={`${x.id}-${idx}`}
                        className="border-b last:border-b-0"
                        style={{ borderColor: 'var(--line)' }}
                      >
                        <td className="py-[3px] px-1.5 truncate max-w-[200px]">
                          {tgl(x.tgl)} · {x.ket || '-'}
                        </td>
                        <td
                          className="py-[3px] px-1.5 text-right font-num border-l"
                          style={{ borderColor: 'var(--line)' }}
                        >
                          {x.u === 'A' && x.d ? <AnimNominal text={fmt(x.d)} stepMs={18} /> : ''}
                        </td>
                        <td className="py-[3px] px-1.5 text-right font-num">
                          {x.u === 'A' && x.k ? <AnimNominal text={fmt(x.k)} stepMs={18} /> : ''}
                        </td>
                        <td
                          className="py-[3px] px-1.5 text-right font-num border-l"
                          style={{ borderColor: 'var(--line)' }}
                        >
                          {x.u === 'B' && x.d ? <AnimNominal text={fmt(x.d)} stepMs={18} /> : ''}
                        </td>
                        <td className="py-[3px] px-1.5 text-right font-num">
                          {x.u === 'B' && x.k ? <AnimNominal text={fmt(x.k)} stepMs={18} /> : ''}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-1.5 px-1.5"
                        style={{ color: 'var(--mut)' }}
                      >
                        Belum ada mutasi.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </MotionCard>
          );
        }

        const l = ledger(S, a.id, 'all');
        return (
          <MotionCard
            key={a.id}
            delay={Math.min(cardIdx * 0.03, 0.2)}
            className="!p-3 !mb-2.5 overflow-x-auto"
          >
            <div className="flex justify-between items-center gap-2 mb-1.5">
              <div className="min-w-0">
                <div className="text-[13.5px] font-bold truncate">
                  <ScrollRevealWords text={lbl(a)} />{' '}
                  <span
                    className="text-[11.5px] font-normal"
                    style={{ color: 'var(--mut)' }}
                  >
                    · {pemilikLabel(S, a.pemilik)}
                  </span>
                </div>
                <div className="text-[11.5px]" style={{ color: 'var(--mut)' }}>
                  {JENIS[a.jenis]} · Awal {fmt(a.awal || 0)}
                </div>
              </div>
              <div className="font-num font-bold text-[13.5px] shrink-0">
                <AnimNominal text={rp(l.saldo)} stepMs={22} />
              </div>
            </div>

            <table className="w-full border-collapse text-[12px] leading-[1.2]">
              <thead>
                <tr
                  className="border-b"
                  style={{ color: 'var(--mut)', borderColor: 'var(--line)' }}
                >
                  <th className="text-left py-[3px] px-1 font-semibold">
                    Tgl · Keterangan
                  </th>
                  <th className="text-left py-[3px] px-1 font-semibold">User</th>
                  <th className="text-right py-[3px] px-1 font-semibold">Debit</th>
                  <th className="text-right py-[3px] px-1 font-semibold">Kredit</th>
                  <th className="text-right py-[3px] px-1 font-semibold">Saldo</th>
                </tr>
              </thead>
              <tbody>
                {l.out.length ? (
                  l.out.map((x, idx) => (
                    <tr
                      key={`${x.t.id}-${idx}`}
                      className="border-b last:border-b-0"
                      style={{ borderColor: 'var(--line)' }}
                    >
                      <td className="py-[3px] px-1 truncate max-w-[240px]">
                        {tgl(x.t.tgl)} · {x.t.ket || '-'}
                      </td>
                      <td
                        className="py-[3px] px-1 text-[11.5px] whitespace-nowrap"
                        style={{ color: 'var(--acc)' }}
                      >
                        {uName(S, x.t.user || 'A')}
                      </td>
                      <td className="py-[3px] px-1 text-right font-num">
                        {x.r.d ? <AnimNominal text={fmt(x.r.d)} stepMs={18} /> : ''}
                      </td>
                      <td className="py-[3px] px-1 text-right font-num">
                        {x.r.k ? <AnimNominal text={fmt(x.r.k)} stepMs={18} /> : ''}
                      </td>
                      <td className="py-[3px] px-1 text-right font-num font-semibold">
                        <AnimNominal text={fmt(x.s)} stepMs={18} />
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-1.5 px-1"
                      style={{ color: 'var(--mut)' }}
                    >
                      Belum ada transaksi.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </MotionCard>
        );
      })}
    </div>
    </NominalAnimScope>
  );
};
