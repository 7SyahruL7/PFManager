import React, { useState } from 'react';
import { Bell, FileText, LayoutTemplate, Trash2 } from 'lucide-react';
import type { FinanceState, QuickNote, UserKey } from '../../types/finance';
import { rp, tgl, uName } from '../../utils/accounting';

interface NotifNotesModalProps {
  S: FinanceState;
  activeUser: UserKey;
  onCatatManual: (note: QuickNote) => void;
  onUseTemplate: (note: QuickNote) => void;
  onDeleteNote: (id: number) => void;
  onClose: () => void;
}

export const NotifNotesModal: React.FC<NotifNotesModalProps> = ({
  S,
  activeUser,
  onCatatManual,
  onUseTemplate,
  onDeleteNote,
  onClose,
}) => {
  const allNotes = [...(S.quickNotes || [])].sort(
    (a, b) => b.tgl.localeCompare(a.tgl) || b.id - a.id
  );
  const myNotes = allNotes.filter((n) => n.user === activeUser);
  const [tab, setTab] = useState<'mine' | 'all'>(myNotes.length > 0 ? 'mine' : 'all');

  const visibleNotes = tab === 'mine' ? myNotes : allNotes;
  const totalNominal = visibleNotes.reduce((s, n) => s + (n.nominal || 0), 0);

  return (
    <div data-lenis-prevent>
      <div className="flex justify-between items-center gap-2 mb-3">
        <div className="flex items-center gap-2.5">
          <span
            className="w-10 h-10 rounded-xl grid place-items-center shrink-0"
            style={{ backgroundColor: 'var(--hero)', color: 'var(--gold)' }}
          >
            <Bell size={19} />
          </span>
          <div>
            <h2 className="font-display text-[18px] font-bold m-0">
              Notifikasi Catatan Sementara
            </h2>
            <div className="text-[12.5px]" style={{ color: 'var(--mut)' }}>
              {allNotes.length
                ? `${allNotes.length} catatan pengeluaran menunggu dijurnal`
                : 'Semua catatan sementara sudah bersih'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border px-3.5 min-h-[40px] text-[12.5px] font-bold cursor-pointer"
          style={{ borderColor: 'var(--line)', color: 'var(--acc)', backgroundColor: 'var(--card)' }}
        >
          Tutup
        </button>
      </div>

      {allNotes.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setTab('mine')}
              className="rounded-xl border px-3 py-1.5 text-[12.5px] cursor-pointer min-h-[38px]"
              style={{
                backgroundColor: tab === 'mine' ? 'var(--hero)' : 'var(--card)',
                borderColor: tab === 'mine' ? 'var(--hero)' : 'var(--line)',
                color: tab === 'mine' ? 'var(--gold)' : 'var(--ink)',
                fontWeight: tab === 'mine' ? 700 : 500,
              }}
            >
              {uName(S, activeUser)} ({myNotes.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('all')}
              className="rounded-xl border px-3 py-1.5 text-[12.5px] cursor-pointer min-h-[38px]"
              style={{
                backgroundColor: tab === 'all' ? 'var(--hero)' : 'var(--card)',
                borderColor: tab === 'all' ? 'var(--hero)' : 'var(--line)',
                color: tab === 'all' ? 'var(--gold)' : 'var(--ink)',
                fontWeight: tab === 'all' ? 700 : 500,
              }}
            >
              Semua ({allNotes.length})
            </button>
          </div>
          <div className="text-[12.5px]" style={{ color: 'var(--mut)' }}>
            Total:{' '}
            <b className="font-num" style={{ color: 'var(--out)' }}>
              {rp(totalNominal)}
            </b>
          </div>
        </div>
      )}

      {visibleNotes.length ? (
        <div className="space-y-3">
          {visibleNotes.map((note) => (
            <div key={note.id} className="atelier-card p-4">
              <div className="flex justify-between items-start gap-3 mb-3">
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] font-semibold" style={{ color: 'var(--mut)' }}>
                    {uName(S, note.user)} · {tgl(note.tgl)}
                  </div>
                  <div className="font-display font-bold text-[15.5px] mt-0.5 break-words">
                    {note.ket || '(tanpa keterangan)'}
                  </div>
                </div>
                <div
                  className="font-num font-bold text-[16px] shrink-0"
                  style={{ color: 'var(--out)' }}
                >
                  {rp(note.nominal)}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => onCatatManual(note)}
                  className="rounded-xl px-2.5 min-h-[44px] text-[12.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: 'var(--acc)', color: 'var(--onacc)' }}
                >
                  <FileText size={14} />
                  <span>Catat Manual</span>
                </button>

                <button
                  type="button"
                  onClick={() => onUseTemplate(note)}
                  className="rounded-xl px-2.5 min-h-[44px] text-[12.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: 'var(--gold)', color: 'var(--hero)' }}
                >
                  <LayoutTemplate size={14} />
                  <span>Template</span>
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteNote(note.id)}
                  className="rounded-xl border px-2.5 min-h-[44px] text-[12.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    borderColor: 'var(--line)',
                    backgroundColor: 'var(--card)',
                    color: 'var(--out)',
                  }}
                >
                  <Trash2 size={14} />
                  <span>Hapus</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="atelier-card p-6 text-center">
          <p className="text-[13.5px] m-0" style={{ color: 'var(--mut)' }}>
            {allNotes.length
              ? `Tidak ada catatan sementara untuk ${uName(S, activeUser)}. Tekan tab "Semua" untuk melihat catatan user lainnya.`
              : 'Belum ada catatan pengeluaran sementara dari halaman login.'}
          </p>
        </div>
      )}
    </div>
  );
};
