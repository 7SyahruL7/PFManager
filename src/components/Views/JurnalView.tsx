import React, { useMemo, useState } from 'react';
import type { FinanceState, Trx } from '../../types/finance';
import { fmt, getAkun, lbl, tgl, uName } from '../../utils/accounting';
import { AnimNominal, MotionCard, ScrollRevealWords } from '../Animations';

interface JurnalViewProps {
  S: FinanceState;
  onEditTrx: (t: Trx) => void;
  onDeleteTrx: (id: number) => void;
}

const JENIS_TAG: Record<Trx['jenis'], string> = {
  u: 'Umum',
  h: 'Hutang',
  p: 'Piutang',
  t: 'Transfer',
  s: 'Tabungan',
};

export const JurnalView: React.FC<JurnalViewProps> = ({
  S,
  onEditTrx,
  onDeleteTrx,
}) => {
  const [query, setQuery] = useState('');

  const list = useMemo(() => {
    const q = query.toLowerCase().trim();
    return [...S.trx]
      .sort((a, b) => b.tgl.localeCompare(a.tgl) || b.id - a.id)
      .filter((t) => {
        if (!q) return true;
        const noStr = (t.no || t.inv || t.ref || '').toLowerCase();
        const ketStr = (t.ket || '').toLowerCase();
        const uStr = (uName(S, t.user || 'A') + ' ' + (t.user || 'a')).toLowerCase();
        const accMatch = t.rows.some((r) => {
          const a = getAkun(S, r.a);
          return a && lbl(a).toLowerCase().includes(q);
        });
        return (
          noStr.includes(q) || ketStr.includes(q) || uStr.includes(q) || accMatch
        );
      });
  }, [S, query]);

  return (
    <MotionCard className="!p-3.5">
      <div className="flex flex-wrap justify-between items-center gap-2 mb-2">
        <h2 className="text-[17px] font-bold m-0">
          <ScrollRevealWords text={`Keseluruhan Jurnal (${list.length})`} />
        </h2>
        <span className="text-[12px]" style={{ color: 'var(--mut)' }}>
          Umum · Hutang · Piutang · Transfer · Tabungan
        </span>
      </div>

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Cari no bukti, keterangan, akun, atau user..."
        className="w-full rounded-xl border px-3 py-2 text-[13.5px] mb-2"
        style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
      />

      {list.length ? (
        <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
          {list.map((t) => {
            const o = S.orang.find((x) => x.id === t.orang);
            const noRef = t.no || t.inv || t.ref;
            return (
              <div
                key={t.id}
                className="py-2 first:pt-1 last:pb-1"
                style={{ borderColor: 'var(--line)' }}
              >
                {/* Compact 1-line header with Tanggal, User, Keterangan, and actions */}
                <div className="flex justify-between items-center gap-2 text-[12px] leading-tight mb-1">
                  <div className="min-w-0 flex-1 truncate">
                    <span className="font-bold font-num">{tgl(t.tgl)}</span>
                    <span style={{ color: 'var(--mut)' }}> · </span>
                    <span className="font-semibold" style={{ color: 'var(--acc)' }}>
                      {uName(S, t.user || 'A')}
                    </span>
                    <span style={{ color: 'var(--mut)' }}>
                      {' '}
                      · {JENIS_TAG[t.jenis] || 'Umum'}
                      {noRef ? ` · ${noRef}` : ''}
                    </span>
                    <span className="font-semibold">
                      {' '}
                      — {t.ket || '(tanpa keterangan)'}
                      {o ? ` (${o.nama})` : ''}
                    </span>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditTrx(t)}
                      className="px-2 py-0.5 rounded border text-[11px] font-bold cursor-pointer hover:opacity-80"
                      style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTrx(t.id)}
                      className="px-2 py-0.5 rounded border text-[11px] font-bold cursor-pointer hover:opacity-80"
                      style={{ borderColor: 'var(--line)', color: 'var(--out)' }}
                    >
                      Hapus
                    </button>
                  </div>
                </div>

                {/* Compact tight rows for Debit & Kredit */}
                <div
                  className="rounded-lg px-2 py-0.5"
                  style={{ backgroundColor: 'var(--bg)' }}
                >
                  {t.rows.map((r, idx) => {
                    const a = getAkun(S, r.a);
                    return (
                      <div
                        key={idx}
                        className="grid grid-cols-[minmax(0,1.8fr)_minmax(0,0.9fr)_minmax(0,0.9fr)] gap-2 py-[2px] text-[12px] leading-[1.2] border-b last:border-b-0"
                        style={{ borderColor: 'var(--line)' }}
                      >
                        <div className="truncate">
                          {a ? lbl(a) : '(akun dihapus)'}
                        </div>
                        <div
                          className="text-right font-num"
                          style={{ color: r.d ? 'var(--in)' : 'var(--mut)' }}
                        >
                          {r.d ? <AnimNominal text={fmt(r.d)} stepMs={18} /> : ''}
                        </div>
                        <div
                          className="text-right font-num"
                          style={{ color: r.k ? 'var(--out)' : 'var(--mut)' }}
                        >
                          {r.k ? <AnimNominal text={fmt(r.k)} stepMs={18} /> : ''}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-[13px] m-0" style={{ color: 'var(--mut)' }}>
          Belum ada jurnal tercatat.
        </p>
      )}
    </MotionCard>
  );
};
