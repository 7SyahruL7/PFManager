import React, { useState } from 'react';
import { motion } from 'motion/react';
import { FilePlus2, Play, Pencil, Trash2, ArrowLeft } from 'lucide-react';
import type {
  FinanceState,
  QuickNote,
  TrxTemplate,
  TrxTemplateRow,
  UserKey,
} from '../../types/finance';
import {
  byKode,
  getAkun,
  isAccountAllowedForUser,
  lbl,
  pemilikLabel,
  rp,
  tgl,
  uName,
} from '../../utils/accounting';

interface TemplateModalProps {
  S: FinanceState;
  activeUser: UserKey;
  quickNote?: QuickNote | null;
  onClose: () => void;
  onUseTemplate: (tpl: TrxTemplate) => void;
  onSaveTemplate: (tpl: Omit<TrxTemplate, 'id'> & { id?: number }) => void;
  onDeleteTemplate: (id: number) => void;
}

export const TemplateModal: React.FC<TemplateModalProps> = ({
  S,
  activeUser,
  quickNote = null,
  onClose,
  onUseTemplate,
  onSaveTemplate,
  onDeleteTemplate,
}) => {
  const userTemplates = S.templates.filter((t) => t.user === activeUser);
  const allowedAccounts = S.akun
    .filter((a) => isAccountAllowedForUser(a, activeUser))
    .sort(byKode);

  const [editing, setEditing] = useState<boolean>(false);
  const [editId, setEditId] = useState<number | undefined>(undefined);
  const [nama, setNama] = useState('');
  const [ket, setKet] = useState('');
  const [rows, setRows] = useState<Array<{ akunId: number; side: 'd' | 'k'; query: string }>>([]);
  const [openSuggestIdx, setOpenSuggestIdx] = useState<number | null>(null);
  const [err, setErr] = useState('');

  const startCreate = () => {
    setEditId(undefined);
    setNama('');
    setKet('');
    const defaultDebit = allowedAccounts.find((a) => a.jenis === 1) || allowedAccounts[0];
    const defaultKredit = allowedAccounts.find((a) => a.jenis === 4) || allowedAccounts[1] || allowedAccounts[0];
    setRows([
      { akunId: defaultDebit ? defaultDebit.id : 0, side: 'd', query: defaultDebit ? lbl(defaultDebit) : '' },
      { akunId: defaultKredit ? defaultKredit.id : 0, side: 'k', query: defaultKredit ? lbl(defaultKredit) : '' },
    ]);
    setErr('');
    setEditing(true);
  };

  const startEdit = (tpl: TrxTemplate) => {
    setEditId(tpl.id);
    setNama(tpl.nama);
    setKet(tpl.ket);
    setRows(
      tpl.rows.map((r) => {
        const a = getAkun(S, r.akunId);
        return {
          akunId: r.akunId,
          side: r.side,
          query: a ? lbl(a) : '',
        };
      })
    );
    setErr('');
    setEditing(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nama.trim();
    if (!cleanName) {
      setErr('Nama template wajib diisi (contoh: Gajian).');
      return;
    }
    const validRows: TrxTemplateRow[] = [];
    for (const r of rows) {
      if (!r.akunId || !getAkun(S, r.akunId)) {
        setErr('Semua baris akun harus dipilih dari daftar akun.');
        return;
      }
      validRows.push({ akunId: r.akunId, side: r.side });
    }
    if (validRows.length < 2) {
      setErr('Template minimal memiliki 2 baris akun (Debit dan Kredit).');
      return;
    }
    const hasD = validRows.some((r) => r.side === 'd');
    const hasK = validRows.some((r) => r.side === 'k');
    if (!hasD || !hasK) {
      setErr('Template harus memiliki minimal 1 akun Debit dan 1 akun Kredit.');
      return;
    }

    onSaveTemplate({
      id: editId,
      user: activeUser,
      nama: cleanName,
      ket: ket.trim(),
      rows: validRows,
    });
    setEditing(false);
  };

  return (
    <div data-lenis-prevent>
      <div className="flex justify-between items-center gap-2 mb-3">
        <div>
          <h2 className="text-[18px] font-bold m-0">
            {editing
              ? editId
                ? 'Edit Template'
                : 'Buat Template Baru'
              : `Template Transaksi — ${uName(S, activeUser)}`}
          </h2>
          <div className="text-[12.5px]" style={{ color: 'var(--mut)' }}>
            {editing
              ? `Khusus milik ${uName(S, activeUser)} · Isi nama & akun Debit/Kredit`
              : `Template khusus buatan ${uName(S, activeUser)}. Pilih untuk langsung mengisi nominal.`}
          </div>
        </div>
        <button
          type="button"
          onClick={editing ? () => setEditing(false) : onClose}
          className="rounded-full border px-3 py-1.5 text-[12.5px] font-bold cursor-pointer inline-flex items-center gap-1"
          style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
        >
          {editing ? (
            <>
              <ArrowLeft size={14} /> Kembali
            </>
          ) : (
            'Tutup'
          )}
        </button>
      </div>

      {!editing ? (
        <>
          {quickNote && (
            <div
              className="rounded-2xl border p-3 mb-3 text-[12.5px]"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--gold)' }}
            >
              <div className="font-bold" style={{ color: 'var(--acc)' }}>
                Pilih template untuk catatan sementara:
              </div>
              <div className="mt-0.5 flex justify-between items-center gap-2">
                <span className="truncate font-semibold">
                  {quickNote.ket} · {tgl(quickNote.tgl)}
                </span>
                <span className="font-num font-bold shrink-0" style={{ color: 'var(--out)' }}>
                  {rp(quickNote.nominal)}
                </span>
              </div>
            </div>
          )}

          <motion.button
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={startCreate}
            className="w-full rounded-2xl py-3 px-4 mb-3 font-bold text-[14px] flex items-center justify-center gap-2 cursor-pointer"
            style={{ backgroundColor: 'var(--hero)', color: 'var(--gold)' }}
          >
            <FilePlus2 size={17} />
            <span>+ Tambah Template Baru ({uName(S, activeUser)})</span>
          </motion.button>

          <div
            className="rounded-3xl border p-4"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
          >
            {userTemplates.length ? (
              <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
                {userTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="py-3 first:pt-1 last:pb-1"
                    style={{ borderColor: 'var(--line)' }}
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-[15px]">{tpl.nama}</div>
                        {tpl.ket && (
                          <div className="text-[12.5px]" style={{ color: 'var(--mut)' }}>
                            Keterangan: {tpl.ket}
                          </div>
                        )}
                        <div className="mt-1.5 space-y-0.5">
                          {tpl.rows.map((r, i) => {
                            const acc = getAkun(S, r.akunId);
                            return (
                              <div
                                key={i}
                                className="text-[12.5px] flex items-center gap-2"
                              >
                                <span
                                  className="font-bold w-12 shrink-0"
                                  style={{
                                    color:
                                      r.side === 'd' ? 'var(--in)' : 'var(--out)',
                                  }}
                                >
                                  {r.side === 'd' ? 'Debit' : 'Kredit'}
                                </span>
                                <span className="truncate">
                                  {acc ? lbl(acc) : '(akun dihapus)'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5 shrink-0 items-end">
                        <button
                          type="button"
                          onClick={() => onUseTemplate(tpl)}
                          className="rounded-full px-3.5 py-1.5 text-[12.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          style={{
                            backgroundColor: 'var(--acc)',
                            color: 'var(--onacc)',
                          }}
                        >
                          <Play size={13} />
                          <span>Pakai</span>
                        </button>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(tpl)}
                            className="p-1.5 rounded-lg border cursor-pointer hover:opacity-80"
                            style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
                            title="Edit template"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTemplate(tpl.id)}
                            className="p-1.5 rounded-lg border cursor-pointer hover:opacity-80"
                            style={{ borderColor: 'var(--line)', color: 'var(--out)' }}
                            title="Hapus template"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[13.5px] m-0" style={{ color: 'var(--mut)' }}>
                {uName(S, activeUser)} belum punya template transaksi. Tekan tombol{' '}
                <b>+ Tambah Template Baru</b> di atas untuk membuat template seperti{' '}
                <i>Gajian</i>, <i>Bayar Listrik</i>, dll.
              </p>
            )}
          </div>
        </>
      ) : (
        <form onSubmit={handleSave}>
          <div
            className="rounded-3xl border p-4 mb-3"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
          >
            <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
              Nama Template
            </label>
            <input
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Contoh: Gajian / Belanja Harian / Bayar Listrik"
              className="w-full rounded-xl border px-3 py-2 text-[14px] mb-3"
              style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
            />

            <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
              Keterangan Default (opsional)
            </label>
            <input
              value={ket}
              onChange={(e) => setKet(e.target.value)}
              placeholder="Contoh: Gaji Bulanan"
              className="w-full rounded-xl border px-3 py-2 text-[14px]"
              style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
            />
          </div>

          <div
            className="rounded-3xl border p-4 mb-3"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
          >
            <div className="flex justify-between items-center mb-2.5">
              <h3 className="text-[15px] font-bold m-0">
                Susunan Akun Debit &amp; Kredit
              </h3>
              <button
                type="button"
                onClick={() =>
                  setRows((prev) => [...prev, { akunId: 0, side: 'd', query: '' }])
                }
                className="rounded-full border px-3 py-1 text-[12px] font-bold cursor-pointer"
                style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
              >
                + Baris Akun
              </button>
            </div>

            <div className="space-y-2.5">
              {rows.map((r, idx) => {
                const q = r.query.toLowerCase().trim();
                const matches = allowedAccounts
                  .filter((a) => !q || lbl(a).toLowerCase().includes(q))
                  .slice(0, 6);

                return (
                  <div
                    key={idx}
                    className="pb-2.5 border-b last:border-b-0"
                    style={{ borderColor: 'var(--line)' }}
                  >
                    <div className="grid grid-cols-[minmax(0,1.8fr)_110px_28px] gap-2 items-center">
                      <input
                        value={r.query}
                        onFocus={() => setOpenSuggestIdx(idx)}
                        onChange={(e) => {
                          const v = e.target.value;
                          setRows((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, query: v, akunId: 0 } : row
                            )
                          );
                          setOpenSuggestIdx(idx);
                        }}
                        placeholder="Cari kode / nama akun..."
                        className="w-full rounded-xl border px-2.5 py-2 text-[13px]"
                        style={{
                          backgroundColor: 'var(--inp)',
                          borderColor: 'var(--line)',
                        }}
                      />

                      <select
                        value={r.side}
                        onChange={(e) => {
                          const side = e.target.value as 'd' | 'k';
                          setRows((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, side } : row))
                          );
                        }}
                        className="w-full rounded-xl border px-2 py-2 text-[13px] font-semibold"
                        style={{
                          backgroundColor: 'var(--inp)',
                          borderColor: 'var(--line)',
                          color: r.side === 'd' ? 'var(--in)' : 'var(--out)',
                        }}
                      >
                        <option value="d">Debit</option>
                        <option value="k">Kredit</option>
                      </select>

                      {rows.length > 2 ? (
                        <button
                          type="button"
                          onClick={() =>
                            setRows((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-center text-sm cursor-pointer"
                          style={{ color: 'var(--out)' }}
                        >
                          ✕
                        </button>
                      ) : (
                        <span />
                      )}
                    </div>

                    {openSuggestIdx === idx && (
                      <div
                        className="mt-1 rounded-xl border overflow-hidden"
                        style={{
                          backgroundColor: 'var(--card)',
                          borderColor: 'var(--line)',
                        }}
                      >
                        {matches.length ? (
                          matches.map((a) => (
                            <button
                              key={a.id}
                              type="button"
                              onClick={() => {
                                setRows((prev) =>
                                  prev.map((row, i) =>
                                    i === idx
                                      ? { ...row, akunId: a.id, query: lbl(a) }
                                      : row
                                  )
                                );
                                setOpenSuggestIdx(null);
                              }}
                              className="w-full flex justify-between items-center px-3 py-2 text-left text-[13px] border-b last:border-b-0 hover:bg-[var(--bg)] cursor-pointer"
                              style={{ borderColor: 'var(--line)' }}
                            >
                              <span>
                                <b>[{a.kode}]</b> {a.nama}
                              </span>
                              <span
                                className="text-[11.5px]"
                                style={{ color: 'var(--mut)' }}
                              >
                                {pemilikLabel(S, a.pemilik)}
                              </span>
                            </button>
                          ))
                        ) : (
                          <div
                            className="px-3 py-2 text-[12px]"
                            style={{ color: 'var(--mut)' }}
                          >
                            Akun tidak ditemukan.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {err && (
            <div className="text-[13px] font-bold mb-2" style={{ color: 'var(--out)' }}>
              {err}
            </div>
          )}

          <button
            type="submit"
            className="w-full rounded-full py-3 font-bold text-[14.5px] cursor-pointer"
            style={{ backgroundColor: 'var(--acc)', color: 'var(--onacc)' }}
          >
            Simpan Template
          </button>
        </form>
      )}
    </div>
  );
};
