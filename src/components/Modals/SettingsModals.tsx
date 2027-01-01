import React, { useEffect, useRef, useState } from 'react';
import { Download, Eye, EyeOff, Upload } from 'lucide-react';
import type {
  Akun,
  AkunJenis,
  FinanceState,
  Kriteria,
  Orang,
  Pemilik,
  PeriodRange,
  ThemeConfig,
  Trx,
  UserFilter,
  UserKey,
  UserWishlistItem,
  WishlistItem,
} from '../../types/finance';
import {
  ALL_EXPORT_KEYS,
  applyThemeVars,
  authUsersGet,
  byKode,
  downloadAccountsTemplate,
  exportToExcel,
  flow,
  fmt,
  getAkun,
  GN,
  isAccountAllowedForUser,
  JENIS,
  lbl,
  ledger,
  nextNo,
  normalizeSafeWishlistUrl,
  parseAccountsImportFile,
  parseDigits,
  pemilikLabel,
  rp,
  sortAkunByKode,
  tgl,
  THEME_PRESETS,
  today,
  uName,
  updateDualAuthCredentials,
} from '../../utils/accounting';
import { NumericInput } from '../Animations';

interface ModalHeaderProps {
  title: string;
  actionLabel?: string;
  onClose: () => void;
}

const ModalHeader: React.FC<ModalHeaderProps> = ({
  title,
  actionLabel = 'Tutup',
  onClose,
}) => (
  <div className="flex justify-between items-center gap-2 mb-3">
    <h2 className="text-[18px] font-bold m-0">{title}</h2>
    <button
      type="button"
      onClick={onClose}
      className="rounded-full border px-3 py-1.5 text-[12.5px] font-bold cursor-pointer"
      style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
    >
      {actionLabel}
    </button>
  </div>
);

/* 1. Pin Modal (Per User) */
export const PinModal: React.FC<{
  S: FinanceState;
  sheet: UserKey;
  onTogglePin: (id: number) => void;
  onClose: () => void;
}> = ({ S, sheet, onTogglePin, onClose }) => {
  const sorted = sortAkunByKode(
    S.akun.filter((a) => isAccountAllowedForUser(a, sheet))
  );
  const currentPins = S.pinsU?.[sheet] || [];
  return (
    <div data-lenis-prevent>
      <ModalHeader
        title={`Pilih Akun di Menu Utama (${uName(S, sheet)})`}
        actionLabel="Selesai"
        onClose={onClose}
      />
      <div
        className="rounded-3xl border px-4 py-2"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
      >
        {sorted.map((a) => (
          <label
            key={a.id}
            className="flex items-center gap-3 py-2.5 border-b last:border-b-0 cursor-pointer"
            style={{ borderColor: 'var(--line)' }}
          >
            <input
              type="checkbox"
              checked={currentPins.includes(a.id)}
              onChange={() => onTogglePin(a.id)}
              className="w-5 h-5 accent-[var(--hero)] shrink-0"
            />
            <div className="flex-1 min-w-0">
              <div className="text-[14px]">
                <b>{lbl(a)}</b>{' '}
                <span className="text-[12px]" style={{ color: 'var(--mut)' }}>
                  · {pemilikLabel(S, a.pemilik)}
                </span>
              </div>
              <div className="text-[12px]" style={{ color: 'var(--mut)' }}>
                {JENIS[a.jenis]}
              </div>
            </div>
          </label>
        ))}
      </div>
    </div>
  );
};

/* 2. Daftar Akun Modal (Draft + Explicit Simpan) */
export const AkunModal: React.FC<{
  S: FinanceState;
  onSaveAkunList: (nextAkun: Akun[], nextSeq: number) => void;
  onClose: () => void;
}> = ({ S, onSaveAkunList, onClose }) => {
  const [draftAkun, setDraftAkun] = useState<Akun[]>(() =>
    sortAkunByKode(S.akun.map((a) => ({ ...a })))
  );
  const [draftSeq, setDraftSeq] = useState<number>(S.seq);
  const [kode, setKode] = useState('');
  const [awal, setAwal] = useState('0');
  const [nama, setNama] = useState('');
  const [jenis, setJenis] = useState<AkunJenis>(1);
  const [pemilik, setPemilik] = useState<Pemilik>('all');
  const [err, setErr] = useState('');
  const [editId, setEditId] = useState<number | null>(null);
  const [editKode, setEditKode] = useState('');
  const [editNama, setEditNama] = useState('');
  const [editErr, setEditErr] = useState('');
  const [importMsg, setImportMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const startEdit = (a: Akun) => {
    setEditId(a.id);
    setEditKode(a.kode);
    setEditNama(a.nama);
    setEditErr('');
  };

  const applyEdit = () => {
    if (editId === null) return;
    const cleanKode = editKode.trim();
    const cleanNama = editNama.trim();
    if (!cleanKode || !cleanNama) {
      setEditErr('Nomor/kode dan nama akun wajib diisi.');
      return;
    }
    if (
      draftAkun.some(
        (a) => a.id !== editId && a.kode.toLowerCase() === cleanKode.toLowerCase()
      )
    ) {
      setEditErr('Nomor/kode akun sudah dipakai akun lain.');
      return;
    }
    setDraftAkun((prev) =>
      sortAkunByKode(
        prev.map((a) =>
          a.id === editId ? { ...a, kode: cleanKode, nama: cleanNama } : a
        )
      )
    );
    setEditId(null);
    setEditErr('');
  };

  const handleAdd = () => {
    const cleanKode = kode.trim();
    const cleanNama = nama.trim();
    if (!cleanKode || !cleanNama) {
      setErr('Kode dan nama akun wajib diisi.');
      return;
    }
    if (draftAkun.some((a) => a.kode.toLowerCase() === cleanKode.toLowerCase())) {
      setErr('Kode akun sudah dipakai.');
      return;
    }
    const nextSeq = draftSeq + 1;
    setDraftSeq(nextSeq);
    setDraftAkun((prev) =>
      sortAkunByKode([
        ...prev,
        { id: nextSeq, kode: cleanKode, nama: cleanNama, jenis, awal: +awal || 0, pemilik },
      ])
    );
    setKode('');
    setNama('');
    setAwal('0');
    setErr('');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const res = await parseAccountsImportFile(file, { ...S, akun: draftAkun });
    if (res.error) {
      setImportMsg({ ok: false, text: res.error });
      return;
    }
    if (!res.accounts.length) {
      setImportMsg({
        ok: false,
        text: `Tidak ada akun baru untuk diimpor (${res.skipped} baris dilewati karena kosong/kode sudah ada).`,
      });
      return;
    }
    let nextSeq = draftSeq;
    const added: Akun[] = res.accounts.map((item) => {
      nextSeq += 1;
      return {
        id: nextSeq,
        kode: item.kode,
        nama: item.nama,
        jenis: item.jenis,
        awal: item.awal,
        pemilik: item.pemilik,
      };
    });
    setDraftSeq(nextSeq);
    setDraftAkun((prev) => sortAkunByKode([...prev, ...added]));
    setImportMsg({
      ok: true,
      text: `${added.length} akun ditambahkan ke draf${
        res.skipped ? ` (${res.skipped} baris duplikat/tidak valid dilewati)` : ''
      }. Tekan Simpan di bawah untuk menyimpan.`,
    });
  };

  const handleDelete = (id: number) => {
    if (S.trx.some((t) => t.rows.some((r) => r.a === id))) {
      setErr('Akun ini sudah dipakai di transaksi sehingga tidak bisa dihapus.');
      return;
    }
    setErr('');
    setDraftAkun((prev) => prev.filter((a) => a.id !== id));
  };

  return (
    <div data-lenis-prevent>
      <ModalHeader title="Daftar Akun" actionLabel="Batal" onClose={onClose} />

      {/* Impor Daftar Akun dari Excel / CSV */}
      <div
        className="rounded-3xl border p-4 mb-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
      >
        <div className="flex flex-wrap justify-between items-center gap-2 mb-1.5">
          <h3 className="text-[15px] font-bold m-0">Impor Daftar Akun (Excel / CSV)</h3>
          <button
            type="button"
            onClick={downloadAccountsTemplate}
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-bold cursor-pointer hover:opacity-80"
            style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
          >
            <Download size={13} />
            <span>Unduh Template</span>
          </button>
        </div>
        <div className="text-[12px] mb-2.5" style={{ color: 'var(--mut)' }}>
          Kolom wajib: <b>Kode Akun</b>, <b>Nama Akun</b>, <b>Saldo Awal</b>, <b>Jenis</b> (1–5 / nama), <b>Pemilik</b> (Gabungan / A / B).
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={handleImportFile}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="w-full rounded-2xl border border-dashed py-2.5 px-4 text-[13.5px] font-bold flex items-center justify-center gap-2 cursor-pointer hover:bg-[var(--bg)] transition-colors"
          style={{ borderColor: 'var(--acc)', color: 'var(--acc)' }}
        >
          <Upload size={16} />
          <span>Pilih File Excel / CSV untuk Impor Akun</span>
        </button>
        {importMsg && (
          <div
            className="text-[12.5px] font-bold mt-2"
            style={{ color: importMsg.ok ? 'var(--in)' : 'var(--out)' }}
          >
            {importMsg.text}
          </div>
        )}
      </div>

      <div
        className="rounded-3xl border p-4 mb-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
              Kode akun
            </label>
            <input
              value={kode}
              onChange={(e) => setKode(e.target.value)}
              className="w-full rounded-xl border px-3 py-2 text-[14px]"
              style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
            />
          </div>
          <div>
            <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
              Saldo awal
            </label>
            <input
              type="number"
              step="any"
              value={awal}
              onChange={(e) => setAwal(e.target.value)}
              className="w-full rounded-xl border px-3 py-2 text-[14px]"
              style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
            />
          </div>
        </div>

        <label className="block text-[12.5px] mt-2.5 mb-1" style={{ color: 'var(--mut)' }}>
          Nama akun
        </label>
        <input
          value={nama}
          onChange={(e) => setNama(e.target.value)}
          className="w-full rounded-xl border px-3 py-2 text-[14px]"
          style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2.5">
          <div>
            <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
              Jenis akun
            </label>
            <select
              value={jenis}
              onChange={(e) => setJenis(+e.target.value as AkunJenis)}
              className="w-full rounded-xl border px-3 py-2 text-[14px]"
              style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
            >
              {Object.entries(JENIS).map(([k, v]) => (
                <option key={k} value={k}>
                  {k} - {v}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
              Pemilik akun
            </label>
            <select
              value={pemilik}
              onChange={(e) => setPemilik(e.target.value as Pemilik)}
              className="w-full rounded-xl border px-3 py-2 text-[14px]"
              style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
            >
              <option value="all">Gabungan (Keduanya)</option>
              <option value="A">{uName(S, 'A')}</option>
              <option value="B">{uName(S, 'B')}</option>
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={handleAdd}
          className="mt-3 rounded-full border px-5 py-2 font-bold text-[13.5px] cursor-pointer"
          style={{ borderColor: 'var(--acc)', color: 'var(--acc)' }}
        >
          + Tambah ke Daftar
        </button>
        {err && (
          <div className="text-[13px] font-bold mt-2" style={{ color: 'var(--out)' }}>
            {err}
          </div>
        )}
      </div>

      <div
        className="rounded-3xl border p-4 mb-3 divide-y"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
      >
        {draftAkun.length ? (
          draftAkun.map((a) =>
            editId === a.id ? (
              <div
                key={a.id}
                className="py-3 first:pt-1 last:pb-1 space-y-2.5"
                style={{ borderColor: 'var(--line)' }}
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label
                      className="block text-[12px] mb-1"
                      style={{ color: 'var(--mut)' }}
                    >
                      Nomor / Kode akun
                    </label>
                    <input
                      value={editKode}
                      onChange={(e) => setEditKode(e.target.value)}
                      className="w-full rounded-xl border px-3 py-2 text-[14px]"
                      style={{
                        backgroundColor: 'var(--inp)',
                        borderColor: 'var(--line)',
                      }}
                    />
                  </div>
                  <div>
                    <label
                      className="block text-[12px] mb-1"
                      style={{ color: 'var(--mut)' }}
                    >
                      Saldo awal (terkunci)
                    </label>
                    <input
                      readOnly
                      disabled
                      value={fmt(a.awal)}
                      className="w-full rounded-xl border px-3 py-2 text-[14px] font-num opacity-70 cursor-not-allowed"
                      style={{
                        backgroundColor: 'var(--bg)',
                        borderColor: 'var(--line)',
                      }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label
                      className="block text-[12px] mb-1"
                      style={{ color: 'var(--mut)' }}
                    >
                      Nama akun
                    </label>
                    <input
                      value={editNama}
                      onChange={(e) => setEditNama(e.target.value)}
                      className="w-full rounded-xl border px-3 py-2 text-[14px]"
                      style={{
                        backgroundColor: 'var(--inp)',
                        borderColor: 'var(--line)',
                      }}
                    />
                  </div>
                  <div>
                    <label
                      className="block text-[12px] mb-1"
                      style={{ color: 'var(--mut)' }}
                    >
                      Jenis akun (terkunci)
                    </label>
                    <input
                      readOnly
                      disabled
                      value={`${a.jenis} - ${JENIS[a.jenis]}`}
                      className="w-full rounded-xl border px-3 py-2 text-[14px] opacity-70 cursor-not-allowed"
                      style={{
                        backgroundColor: 'var(--bg)',
                        borderColor: 'var(--line)',
                      }}
                    />
                  </div>
                </div>

                {editErr && (
                  <div
                    className="text-[12.5px] font-bold"
                    style={{ color: 'var(--out)' }}
                  >
                    {editErr}
                  </div>
                )}

                <div className="text-[11.5px]" style={{ color: 'var(--mut)' }}>
                  Hanya nomor/kode dan nama akun yang dapat diubah. Tekan{' '}
                  <b>Simpan Daftar Akun</b> di bawah setelah selesai.
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditId(null);
                      setEditErr('');
                    }}
                    className="rounded-full border px-4 py-1.5 text-[12.5px] font-bold cursor-pointer"
                    style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={applyEdit}
                    className="flex-1 rounded-full py-1.5 text-[12.5px] font-bold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--acc)',
                      color: 'var(--onacc)',
                    }}
                  >
                    Terapkan Perubahan
                  </button>
                </div>
              </div>
            ) : (
              <div
                key={a.id}
                className="flex justify-between items-center gap-2 py-2.5 first:pt-1 last:pb-1"
                style={{ borderColor: 'var(--line)' }}
              >
                <div className="min-w-0">
                  <div className="text-[14px] font-bold truncate">
                    {lbl(a)}{' '}
                    <span
                      className="text-[12px] font-normal"
                      style={{ color: 'var(--mut)' }}
                    >
                      · {pemilikLabel(S, a.pemilik)}
                    </span>
                  </div>
                  <div className="text-[12px]" style={{ color: 'var(--mut)' }}>
                    {JENIS[a.jenis]} · saldo awal {fmt(a.awal)}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <select
                    value={a.pemilik || 'all'}
                    onChange={(e) => {
                      const nextP = e.target.value as Pemilik;
                      setDraftAkun((prev) =>
                        prev.map((x) =>
                          x.id === a.id ? { ...x, pemilik: nextP } : x
                        )
                      );
                    }}
                    className="rounded-lg border px-2 py-1 text-[12px]"
                    style={{
                      backgroundColor: 'var(--inp)',
                      borderColor: 'var(--line)',
                    }}
                  >
                    <option value="all">Gabungan</option>
                    <option value="A">{uName(S, 'A')}</option>
                    <option value="B">{uName(S, 'B')}</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => startEdit(a)}
                    className="rounded-full border px-2.5 py-1 text-[12px] font-bold cursor-pointer"
                    style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(a.id)}
                    className="rounded-full border px-2.5 py-1 text-[12px] font-bold cursor-pointer"
                    style={{ borderColor: 'var(--line)', color: 'var(--out)' }}
                  >
                    Hapus
                  </button>
                </div>
              </div>
            )
          )
        ) : (
          <p className="m-0 text-[13px]" style={{ color: 'var(--mut)' }}>
            Belum ada akun.
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={() => onSaveAkunList(sortAkunByKode(draftAkun), draftSeq)}
        className="w-full rounded-full py-3 font-bold text-[15px] cursor-pointer"
        style={{ backgroundColor: 'var(--acc)', color: 'var(--onacc)' }}
      >
        Simpan Daftar Akun
      </button>
    </div>
  );
};

/* 3. Daftar Orang (Draft + Explicit Simpan + Saldo Awal Hutang/Piutang) */
export const OrangModal: React.FC<{
  S: FinanceState;
  activeUser: UserKey;
  onSaveOrangList: (nextOrang: Orang[], nextSeq: number, newTrx?: Trx[]) => void;
  onClose: () => void;
}> = ({ S, activeUser, onSaveOrangList, onClose }) => {
  const [draftOrang, setDraftOrang] = useState<Orang[]>(() =>
    S.orang.map((o) => ({ ...o, pemilik: o.pemilik || 'all' }))
  );
  const [draftNewTrx, setDraftNewTrx] = useState<Trx[]>([]);
  const [draftSeq, setDraftSeq] = useState<number>(S.seq);
  const [nama, setNama] = useState('');
  const [pemilik, setPemilik] = useState<Pemilik>('all');

  // Optional opening balance state
  const [saldoJenis, setSaldoJenis] = useState<'none' | 'h' | 'p'>('none');
  const [saldoDigits, setSaldoDigits] = useState('');
  const [saldoTgl, setSaldoTgl] = useState<string>(() => today());
  const [saldoUser, setSaldoUser] = useState<UserKey>(activeUser);
  const [saldoAccId, setSaldoAccId] = useState<string>('');
  const [lawanAccId, setLawanAccId] = useState<string>(() => {
    const modalAcc = sortAkunByKode(S.akun).find((a) => a.jenis === 3);
    return modalAcc ? String(modalAcc.id) : '';
  });
  const [saldoKet, setSaldoKet] = useState('');
  const [err, setErr] = useState('');

  const sortedAkun = sortAkunByKode(S.akun);
  const hpAkunOptions =
    saldoJenis === 'h'
      ? sortedAkun.filter((a) => S.krit.hutang.includes(a.id)).length
        ? sortedAkun.filter((a) => S.krit.hutang.includes(a.id))
        : sortedAkun.filter((a) => a.jenis === 2)
      : saldoJenis === 'p'
        ? sortedAkun.filter((a) => S.krit.piutang.includes(a.id)).length
          ? sortedAkun.filter((a) => S.krit.piutang.includes(a.id))
          : sortedAkun.filter((a) => a.jenis === 1)
        : [];

  const lawanAkunOptions = sortedAkun.filter(
    (a) => a.id !== Number(saldoAccId || hpAkunOptions[0]?.id || 0)
  );

  const pickDefaultHPAcc = (kind: 'h' | 'p'): string => {
    const kritList = kind === 'h' ? S.krit.hutang : S.krit.piutang;
    const byKrit = sortedAkun.find((a) => kritList.includes(a.id));
    if (byKrit) return String(byKrit.id);
    const fallbackJenis = kind === 'h' ? 2 : 1;
    const byJenis = sortedAkun.find((a) => a.jenis === fallbackJenis);
    return byJenis ? String(byJenis.id) : '';
  };

  const handleSaldoJenisChange = (next: 'none' | 'h' | 'p') => {
    setSaldoJenis(next);
    setErr('');
    if (next === 'h' || next === 'p') {
      const defHP = pickDefaultHPAcc(next);
      setSaldoAccId(defHP);
      if (!lawanAccId || lawanAccId === defHP) {
        const modalAcc = sortedAkun.find(
          (a) => a.jenis === 3 && String(a.id) !== defHP
        );
        setLawanAccId(modalAcc ? String(modalAcc.id) : '');
      }
    }
  };

  const handleAdd = () => {
    const clean = nama.trim();
    if (!clean) {
      setErr('Nama orang / pihak wajib diisi.');
      return;
    }

    const nominal = parseDigits(saldoDigits);
    let nextSeq = draftSeq + 1;
    const orangId = nextSeq;
    const newTrxList: Trx[] = [];

    if (saldoJenis !== 'none') {
      if (nominal <= 0) {
        setErr('Nominal saldo awal harus lebih dari 0.');
        return;
      }
      if (!saldoTgl) {
        setErr('Tanggal saldo awal wajib diisi.');
        return;
      }
      const hpAcc = Number(saldoAccId || pickDefaultHPAcc(saldoJenis));
      const lawanAcc = Number(lawanAccId);
      if (!hpAcc || !getAkun(S, hpAcc)) {
        setErr(
          saldoJenis === 'h'
            ? 'Pilih akun hutang terlebih dahulu.'
            : 'Pilih akun piutang terlebih dahulu.'
        );
        return;
      }
      if (!lawanAcc || !getAkun(S, lawanAcc)) {
        setErr('Pilih akun lawan (misalnya Modal) untuk menyeimbangkan saldo awal.');
        return;
      }
      if (hpAcc === lawanAcc) {
        setErr('Akun hutang/piutang dan akun lawan tidak boleh sama.');
        return;
      }

      const trxUser: UserKey =
        pemilik === 'A' ? 'A' : pemilik === 'B' ? 'B' : saldoUser;
      const invNo = nextNo({ ...S, trx: [...S.trx, ...draftNewTrx] }, saldoJenis, saldoTgl);
      nextSeq += 1;
      const defaultKet =
        saldoJenis === 'h'
          ? `Saldo awal hutang — ${clean}`
          : `Saldo awal piutang — ${clean}`;
      const rows =
        saldoJenis === 'h'
          ? [
              { a: lawanAcc, d: nominal, k: 0 },
              { a: hpAcc, d: 0, k: nominal },
            ]
          : [
              { a: hpAcc, d: nominal, k: 0 },
              { a: lawanAcc, d: 0, k: nominal },
            ];
      newTrxList.push({
        id: nextSeq,
        tgl: saldoTgl,
        ket: saldoKet.trim() || defaultKet,
        jenis: saldoJenis,
        user: trxUser,
        orang: orangId,
        no: invNo,
        inv: invNo,
        ref: '',
        hp: {
          k: saldoJenis,
          m: 'b',
          no: invNo,
          acc: hpAcc,
        },
        rows,
      });
    }

    setDraftSeq(nextSeq);
    setDraftOrang((prev) => [...prev, { id: orangId, nama: clean, pemilik }]);
    if (newTrxList.length) {
      setDraftNewTrx((prev) => [...prev, ...newTrxList]);
    }
    setNama('');
    setPemilik('all');
    setSaldoJenis('none');
    setSaldoDigits('');
    setSaldoKet('');
    setSaldoTgl(today());
    setSaldoUser(activeUser);
    setErr('');
  };

  const handleDelete = (id: number) => {
    if (S.trx.some((t) => t.orang === id)) {
      setErr('Nama ini sudah dipakai di transaksi sehingga tidak bisa dihapus.');
      return;
    }
    setErr('');
    setDraftOrang((prev) => prev.filter((o) => o.id !== id));
    setDraftNewTrx((prev) => prev.filter((t) => t.orang !== id));
  };

  return (
    <div data-lenis-prevent>
      <ModalHeader title="Daftar Nama Hutang Piutang" actionLabel="Batal" onClose={onClose} />
      <div
        className="rounded-3xl border p-4 mb-3 space-y-2.5"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
      >
        <div>
          <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
            Nama orang / pihak
          </label>
          <input
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            placeholder="Contoh: Budi"
            className="w-full rounded-xl border px-3 py-2 text-[14px]"
            style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
          />
        </div>

        <div>
          <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
            Pemilik
          </label>
          <select
            value={pemilik}
            onChange={(e) => setPemilik(e.target.value as Pemilik)}
            className="w-full rounded-xl border px-3 py-2 text-[14px]"
            style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
          >
            <option value="all">Gabungan (Keduanya)</option>
            <option value="A">{uName(S, 'A')}</option>
            <option value="B">{uName(S, 'B')}</option>
          </select>
        </div>

        {/* Optional Opening Debt / Receivable Balance */}
        <div
          className="rounded-2xl border p-3 space-y-2.5"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}
        >
          <div className="text-[12.5px] font-bold">
            Saldo Awal Hutang / Piutang{' '}
            <span className="font-normal" style={{ color: 'var(--mut)' }}>
              (opsional)
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['none', 'Tidak Ada'],
                ['h', 'Hutang'],
                ['p', 'Piutang'],
              ] as const
            ).map(([val, label]) => {
              const active = saldoJenis === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => handleSaldoJenisChange(val)}
                  className="rounded-xl border py-2 px-2 text-[12.5px] cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--hero)' : 'var(--card)',
                    borderColor: active ? 'var(--hero)' : 'var(--line)',
                    color: active ? 'var(--gold)' : 'var(--ink)',
                    fontWeight: active ? 700 : 500,
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {saldoJenis !== 'none' && (
            <div className="space-y-2 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[12px] mb-1" style={{ color: 'var(--mut)' }}>
                    Nominal Saldo Awal (Rp)
                  </label>
                  <NumericInput
                    placeholder="0"
                    value={saldoDigits}
                    onChangeDigits={(d) => setSaldoDigits(d)}
                  />
                </div>
                <div>
                  <label className="block text-[12px] mb-1" style={{ color: 'var(--mut)' }}>
                    Tanggal
                  </label>
                  <input
                    type="date"
                    value={saldoTgl}
                    onChange={(e) => setSaldoTgl(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 text-[14px]"
                    style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[12px] mb-1" style={{ color: 'var(--mut)' }}>
                    {saldoJenis === 'h' ? 'Akun Hutang' : 'Akun Piutang'}
                  </label>
                  <select
                    value={saldoAccId}
                    onChange={(e) => setSaldoAccId(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 text-[13.5px]"
                    style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
                  >
                    <option value="">-- Pilih akun --</option>
                    {hpAkunOptions.map((a) => (
                      <option key={a.id} value={a.id}>
                        {lbl(a)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[12px] mb-1" style={{ color: 'var(--mut)' }}>
                    Akun Lawan (Penyeimbang)
                  </label>
                  <select
                    value={lawanAccId}
                    onChange={(e) => setLawanAccId(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 text-[13.5px]"
                    style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
                  >
                    <option value="">-- Pilih akun lawan --</option>
                    {lawanAkunOptions.map((a) => (
                      <option key={a.id} value={a.id}>
                        {lbl(a)} ({JENIS[a.jenis]})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {pemilik === 'all' && (
                <div>
                  <label className="block text-[12px] mb-1" style={{ color: 'var(--mut)' }}>
                    Dicatat pada User
                  </label>
                  <select
                    value={saldoUser}
                    onChange={(e) => setSaldoUser(e.target.value as UserKey)}
                    className="w-full rounded-xl border px-3 py-2 text-[13.5px]"
                    style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
                  >
                    <option value="A">{uName(S, 'A')}</option>
                    <option value="B">{uName(S, 'B')}</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[12px] mb-1" style={{ color: 'var(--mut)' }}>
                  Keterangan (opsional)
                </label>
                <input
                  value={saldoKet}
                  onChange={(e) => setSaldoKet(e.target.value)}
                  placeholder={
                    saldoJenis === 'h'
                      ? 'Saldo awal hutang'
                      : 'Saldo awal piutang'
                  }
                  className="w-full rounded-xl border px-3 py-2 text-[13.5px]"
                  style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
                />
              </div>

              <div className="text-[11.5px]" style={{ color: 'var(--mut)' }}>
                Saldo awal otomatis dicatat sebagai transaksi {saldoJenis === 'h' ? 'Hutang' : 'Piutang'} dengan akun lawan (default Modal) agar laporan tetap seimbang dan bisa dilunasi nanti.
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleAdd}
          className="w-full rounded-full border py-2.5 px-5 font-bold text-[13.5px] cursor-pointer"
          style={{ borderColor: 'var(--acc)', color: 'var(--acc)' }}
        >
          + Tambah ke Daftar
        </button>

        {err && (
          <div className="text-[13px] font-bold" style={{ color: 'var(--out)' }}>
            {err}
          </div>
        )}
      </div>

      <div
        className="rounded-3xl border p-4 mb-3 divide-y"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
      >
        {draftOrang.length ? (
          draftOrang.map((o) => {
            const pendingTrx = draftNewTrx.find((t) => t.orang === o.id);
            const pendingAmt = pendingTrx
              ? pendingTrx.rows.reduce((s, r) => s + r.d, 0)
              : 0;
            return (
              <div
                key={o.id}
                className="flex justify-between items-center gap-2 py-2.5 first:pt-1 last:pb-1"
                style={{ borderColor: 'var(--line)' }}
              >
                <div className="min-w-0">
                  <div className="font-bold text-[14px] truncate">{o.nama}</div>
                  <div className="text-[12px]" style={{ color: 'var(--mut)' }}>
                    Pemilik: {pemilikLabel(S, o.pemilik)}
                  </div>
                  {pendingTrx && pendingAmt > 0 && (
                    <div
                      className="text-[12px] font-semibold font-num mt-0.5"
                      style={{
                        color: pendingTrx.jenis === 'h' ? 'var(--out)' : 'var(--in)',
                      }}
                    >
                      Saldo awal {pendingTrx.jenis === 'h' ? 'Hutang' : 'Piutang'}:{' '}
                      {rp(pendingAmt)} · {uName(S, pendingTrx.user)}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <select
                    value={o.pemilik || 'all'}
                    onChange={(e) => {
                      const nextP = e.target.value as Pemilik;
                      setDraftOrang((prev) =>
                        prev.map((x) => (x.id === o.id ? { ...x, pemilik: nextP } : x))
                      );
                      if (nextP === 'A' || nextP === 'B') {
                        setDraftNewTrx((prev) =>
                          prev.map((t) =>
                            t.orang === o.id ? { ...t, user: nextP } : t
                          )
                        );
                      }
                    }}
                    className="rounded-lg border px-2 py-1 text-[12px]"
                    style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
                  >
                    <option value="all">Gabungan</option>
                    <option value="A">{uName(S, 'A')}</option>
                    <option value="B">{uName(S, 'B')}</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleDelete(o.id)}
                    className="rounded-full border px-2.5 py-1 text-[12px] font-bold cursor-pointer"
                    style={{ borderColor: 'var(--line)', color: 'var(--out)' }}
                  >
                    Hapus
                  </button>
                </div>
              </div>
            );
          })
        ) : (
          <p className="m-0 text-[13px]" style={{ color: 'var(--mut)' }}>
            Belum ada nama.
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={() => onSaveOrangList(draftOrang, draftSeq, draftNewTrx)}
        className="w-full rounded-full py-3 font-bold text-[15px] cursor-pointer"
        style={{ backgroundColor: 'var(--acc)', color: 'var(--onacc)' }}
      >
        Simpan Daftar Nama
      </button>
    </div>
  );
};

/* 4. Rincian Kriteria & Kriteria Edit */
export const KritModal: React.FC<{
  S: FinanceState;
  g: keyof Kriteria;
  homeSheet: UserFilter;
  onOpenBB: (id: number) => void;
  onOpenEdit: () => void;
  onClose: () => void;
}> = ({ S, g, homeSheet, onOpenBB, onOpenEdit, onClose }) => {
  const L = S.krit[g]
    .map((id) => getAkun(S, id))
    .filter((a): a is NonNullable<typeof a> => Boolean(a))
    .sort(byKode);
  const tot = L.reduce((s, a) => s + ledger(S, a.id, homeSheet).saldo, 0);

  return (
    <div data-lenis-prevent>
      <ModalHeader title={`Rincian ${GN[g]}`} onClose={onClose} />
      <div
        className="rounded-3xl p-4 mb-3"
        style={{ background: 'var(--herog)', color: 'var(--ht)' }}
      >
        <div className="text-[13px] opacity-80">Total {GN[g].toLowerCase()}</div>
        <div className="text-[26px] font-bold font-num" style={{ color: 'var(--gold)' }}>
          {rp(tot)}
        </div>
      </div>

      <div
        className="rounded-3xl border p-4 mb-3 divide-y"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
      >
        {L.length ? (
          L.map((a) => (
            <div
              key={a.id}
              onClick={() => onOpenBB(a.id)}
              className="flex justify-between items-center py-2.5 first:pt-1 last:pb-1 cursor-pointer hover:opacity-80"
              style={{ borderColor: 'var(--line)' }}
            >
              <div>
                <b>{a.nama}</b>
                <div className="text-[12px]" style={{ color: 'var(--mut)' }}>
                  [{a.kode}]
                </div>
              </div>
              <div className="font-num font-bold">
                {fmt(ledger(S, a.id, homeSheet).saldo)}
              </div>
            </div>
          ))
        ) : (
          <p className="m-0 text-[13px]" style={{ color: 'var(--mut)' }}>
            Belum ada akun di golongan ini.
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={onOpenEdit}
        className="w-full rounded-full border py-2.5 font-bold text-[14px] cursor-pointer"
        style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
      >
        Atur kriteria akun
      </button>
    </div>
  );
};

export const KritEditModal: React.FC<{
  S: FinanceState;
  onlyTabungan?: boolean;
  onSaveKrit: (nextKrit: Kriteria) => void;
  onClose: () => void;
}> = ({ S, onlyTabungan = false, onSaveKrit, onClose }) => {
  const [draftKrit, setDraftKrit] = useState<Kriteria>(() => ({
    kas: [...S.krit.kas],
    hutang: [...S.krit.hutang],
    piutang: [...S.krit.piutang],
    tabungan: [...S.krit.tabungan],
    anggaran: [...(S.krit.anggaran || [])],
  }));

  const groups: Array<[keyof Kriteria, AkunJenis]> = onlyTabungan
    ? [['tabungan', 1]]
    : [
        ['kas', 1],
        ['hutang', 2],
        ['piutang', 1],
        ['tabungan', 1],
        ['anggaran', 5],
      ];

  const toggleGroup = (g: keyof Kriteria, id: number) => {
    setDraftKrit((prev) => ({
      ...prev,
      [g]: prev[g].includes(id)
        ? prev[g].filter((x) => x !== id)
        : [...prev[g], id],
    }));
  };

  return (
    <div data-lenis-prevent>
      <ModalHeader
        title={onlyTabungan ? 'Kriteria Akun Tabungan' : 'Kriteria Akun'}
        actionLabel="Batal"
        onClose={onClose}
      />
      {onlyTabungan && (
        <p className="text-[13px] mt-0 mb-3" style={{ color: 'var(--mut)' }}>
          Pilih akun aset/tabungan yang dihitung sebagai saldo Tabungan Bersama:
        </p>
      )}
      {groups.map(([g, j]) => {
        const L = S.akun.filter((a) => a.jenis === j).sort(byKode);
        const isBudget = g === 'anggaran';
        return (
          <div
            key={g}
            className="rounded-3xl border p-4 mb-3"
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
          >
            <h3 className="text-[16px] font-bold mb-1">{GN[g]}</h3>
            {isBudget && (
              <p className="text-[12px] mt-0 mb-2.5" style={{ color: 'var(--mut)' }}>
                Pilih akun beban yang tersedia untuk dianggarkan. Nominal anggaran diatur di menu Anggaran sesuai kebutuhan.
              </p>
            )}
            {L.length ? (
              L.map((a) => {
                const checked = draftKrit[g].includes(a.id);
                return (
                  <div
                    key={a.id}
                    className="py-2 border-b last:border-b-0"
                    style={{ borderColor: 'var(--line)' }}
                  >
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleGroup(g, a.id)}
                        className="w-5 h-5 accent-[var(--hero)] shrink-0"
                      />
                      <span>
                        {lbl(a)}{' '}
                        <span className="text-[12px]" style={{ color: 'var(--mut)' }}>
                          · {pemilikLabel(S, a.pemilik)}
                        </span>
                      </span>
                    </label>
                  </div>
                );
              })
            ) : (
              <p className="m-0 text-[13px]" style={{ color: 'var(--mut)' }}>
                Belum ada akun jenis {JENIS[j]}.
              </p>
            )}
          </div>
        );
      })}

      <button
        type="button"
        onClick={() => onSaveKrit(draftKrit)}
        className="w-full rounded-full py-3 font-bold text-[15px] cursor-pointer"
        style={{ backgroundColor: 'var(--acc)', color: 'var(--onacc)' }}
      >
        Simpan
      </button>
    </div>
  );
};

/* 5. Ubah Nama User & Password Modal */
export const RenameUsersModal: React.FC<{
  S: FinanceState;
  onSaveUsersAndAuth: (a: string, b: string) => void;
  onClose: () => void;
}> = ({ S, onSaveUsersAndAuth, onClose }) => {
  const existingAuth = authUsersGet();
  const [nameA, setNameA] = useState(S.users.A || 'User A');
  const [nameB, setNameB] = useState(S.users.B || 'User B');
  const [uA, setUA] = useState(existingAuth?.A.u || 'usera');
  const [pwA, setPwA] = useState('');
  const [uB, setUB] = useState(existingAuth?.B.u || 'userb');
  const [pwB, setPwB] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setErr('');
    setBusy(true);
    const res = await updateDualAuthCredentials({
      uA,
      pwA: pwA.trim() || undefined,
      uB,
      pwB: pwB.trim() || undefined,
    });
    setBusy(false);
    if (!res.ok) {
      setErr(res.error || 'Gagal menyimpan kredensial.');
      return;
    }
    onSaveUsersAndAuth(nameA.trim() || 'User A', nameB.trim() || 'User B');
  };

  return (
    <div data-lenis-prevent>
      <ModalHeader title="Ubah Nama User & Password" actionLabel="Batal" onClose={onClose} />
      <form
        onSubmit={handleSave}
        className="rounded-3xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
      >
        <div
          className="rounded-2xl border p-3"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}
        >
          <div className="text-[13.5px] font-bold mb-2">User A</div>
          <label className="block text-[12px] mb-1" style={{ color: 'var(--mut)' }}>
            Nama Tampilan User A
          </label>
          <input
            value={nameA}
            onChange={(e) => setNameA(e.target.value)}
            placeholder="Contoh: Syahrul"
            className="w-full rounded-xl border px-3 py-2 text-[14px] mb-2"
            style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
          />
          <label className="block text-[12px] mb-1" style={{ color: 'var(--mut)' }}>
            Username Login User A
          </label>
          <input
            value={uA}
            onChange={(e) => setUA(e.target.value)}
            autoCapitalize="none"
            spellCheck={false}
            className="w-full rounded-xl border px-3 py-2 text-[14px] mb-2"
            style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
          />
          <label className="block text-[12px] mb-1" style={{ color: 'var(--mut)' }}>
            Password Baru User A (kosongkan jika tidak diubah)
          </label>
          <input
            type={showPw ? 'text' : 'password'}
            value={pwA}
            onChange={(e) => setPwA(e.target.value)}
            placeholder="Minimal 4 karakter"
            className="w-full rounded-xl border px-3 py-2 text-[14px]"
            style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
          />
        </div>

        <div
          className="rounded-2xl border p-3"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}
        >
          <div className="text-[13.5px] font-bold mb-2">User B</div>
          <label className="block text-[12px] mb-1" style={{ color: 'var(--mut)' }}>
            Nama Tampilan User B
          </label>
          <input
            value={nameB}
            onChange={(e) => setNameB(e.target.value)}
            placeholder="Contoh: Ibu"
            className="w-full rounded-xl border px-3 py-2 text-[14px] mb-2"
            style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
          />
          <label className="block text-[12px] mb-1" style={{ color: 'var(--mut)' }}>
            Username Login User B
          </label>
          <input
            value={uB}
            onChange={(e) => setUB(e.target.value)}
            autoCapitalize="none"
            spellCheck={false}
            className="w-full rounded-xl border px-3 py-2 text-[14px] mb-2"
            style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
          />
          <label className="block text-[12px] mb-1" style={{ color: 'var(--mut)' }}>
            Password Baru User B (kosongkan jika tidak diubah)
          </label>
          <input
            type={showPw ? 'text' : 'password'}
            value={pwB}
            onChange={(e) => setPwB(e.target.value)}
            placeholder="Minimal 4 karakter"
            className="w-full rounded-xl border px-3 py-2 text-[14px]"
            style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
          />
        </div>

        <button
          type="button"
          onClick={() => setShowPw((v) => !v)}
          className="text-[12.5px] font-semibold flex items-center gap-1.5 cursor-pointer"
          style={{ color: 'var(--acc)' }}
        >
          {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
          <span>{showPw ? 'Sembunyikan password' : 'Lihat password'}</span>
        </button>

        {err && (
          <div className="text-[13px] font-bold" style={{ color: 'var(--out)' }}>
            {err}
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-full py-3 font-bold text-[14.5px] cursor-pointer disabled:opacity-60"
          style={{ backgroundColor: 'var(--acc)', color: 'var(--onacc)' }}
        >
          Simpan
        </button>
      </form>
    </div>
  );
};

/* 6. Export Excel Modal */
export const ExportModal: React.FC<{
  S: FinanceState;
  per: PeriodRange;
  onClose: () => void;
}> = ({ S, per, onClose }) => {
  const [sel, setSel] = useState<string[]>([...ALL_EXPORT_KEYS]);
  const [expPer, setExpPer] = useState<PeriodRange>({ ...per });

  const opts: Array<[string, string]> = [
    ['trx', 'Keseluruhan Jurnal (Transaksi)'],
    ['bb', 'Neraca Saldo'],
    ['bbd', 'Buku Besar per Akun'],
    ['lr', 'Laporan Keuangan: Laba Rugi'],
    ['nr', 'Laporan Keuangan: Neraca'],
    ['hp', 'Hutang & Piutang (Saldo & Daftar)'],
    ['bn', 'Laporan Beban'],
    ['anggaran', 'Laporan Anggaran'],
    ['tabungan', 'Tabungan Bersama & Wishlist'],
    ['wishlist', 'Wishlist Per User (A & B)'],
  ];

  const allSelected = sel.length === opts.length;

  return (
    <div data-lenis-prevent>
      <ModalHeader title="Ekspor Semua Laporan ke Excel" onClose={onClose} />

      <div
        className="rounded-3xl border p-4 mb-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
      >
        <div className="text-[12.5px] font-bold mb-2" style={{ color: 'var(--mut)' }}>
          Periode Laporan (Neraca Saldo, Laba Rugi, Neraca, Beban, Anggaran)
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11.5px] mb-1" style={{ color: 'var(--mut)' }}>
              Dari tanggal
            </label>
            <input
              type="date"
              value={expPer.a}
              onChange={(e) => setExpPer((p) => ({ ...p, a: e.target.value }))}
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
              value={expPer.b}
              onChange={(e) => setExpPer((p) => ({ ...p, b: e.target.value }))}
              className="w-full rounded-xl border px-3 py-1.5 text-[13px]"
              style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
            />
          </div>
        </div>
      </div>

      <div
        className="rounded-3xl border p-4 mb-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
      >
        <div className="flex justify-between items-center gap-2 mb-2">
          <span className="text-[13px] font-bold" style={{ color: 'var(--mut)' }}>
            Pilih Laporan ({sel.length}/{opts.length})
          </span>
          <button
            type="button"
            onClick={() => setSel(allSelected ? [] : [...ALL_EXPORT_KEYS])}
            className="rounded-xl border px-3 py-1 text-[12px] font-bold cursor-pointer"
            style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
          >
            {allSelected ? 'Kosongkan' : 'Pilih Semua'}
          </button>
        </div>

        <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
          {opts.map(([k, t]) => (
            <label
              key={k}
              className="flex items-center gap-3 py-2.5 first:pt-1 last:pb-1 cursor-pointer"
              style={{ borderColor: 'var(--line)' }}
            >
              <input
                type="checkbox"
                checked={sel.includes(k)}
                onChange={() =>
                  setSel((prev) =>
                    prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]
                  )
                }
                className="w-5 h-5 accent-[var(--hero)] shrink-0"
              />
              <span className="text-[14px]">{t}</span>
            </label>
          ))}
        </div>
      </div>

      <button
        type="button"
        disabled={!sel.length}
        onClick={() => {
          exportToExcel(S, sel, expPer);
          onClose();
        }}
        className="w-full rounded-full py-3 font-bold text-[14.5px] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed mb-3"
        style={{ backgroundColor: 'var(--acc)', color: 'var(--onacc)' }}
      >
        Ekspor {sel.length} Laporan ke Excel (.xlsx)
      </button>

      <div
        className="rounded-3xl border p-4"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
      >
        <div className="text-[13px] font-bold mb-1">
          File Google Spreadsheet / Apps Script
        </div>
        <p className="text-[11.5px] mt-0 mb-2.5" style={{ color: 'var(--mut)' }}>
          Unduh file <b>index.html</b> dan <b>Kode.gs</b> untuk diunggah ke Google Spreadsheet (Ekstensi → Apps Script) atau Google Drive.
        </p>
        <div className="grid grid-cols-2 gap-2">
          <a
            href="/gas/index.html"
            download="index.html"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 px-3 text-[12.5px] font-bold no-underline hover:opacity-85"
            style={{ borderColor: 'var(--line)', color: 'var(--acc)', backgroundColor: 'var(--bg)' }}
          >
            <Download size={14} />
            <span>Unduh index.html</span>
          </a>
          <a
            href="/gas/Kode.gs"
            download="Kode.gs"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 px-3 text-[12.5px] font-bold no-underline hover:opacity-85"
            style={{ borderColor: 'var(--line)', color: 'var(--acc)', backgroundColor: 'var(--bg)' }}
          >
            <Download size={14} />
            <span>Unduh Kode.gs</span>
          </a>
        </div>
      </div>
    </div>
  );
};

/* 7. Tema Warna Modal (Draft + Explicit Simpan) */
export const TemaModal: React.FC<{
  theme: ThemeConfig;
  onChangeTheme: (next: ThemeConfig) => void;
  onClose: () => void;
}> = ({ theme, onChangeTheme, onClose }) => {
  const [draftTheme, setDraftTheme] = useState<ThemeConfig>(() => ({ ...theme }));

  useEffect(() => {
    applyThemeVars(draftTheme);
  }, [draftTheme]);

  const handleCancel = () => {
    applyThemeVars(theme);
    onClose();
  };

  const fields: Array<[string, keyof Omit<ThemeConfig, 'ang'>]> = [
    ['Latar 1', 'bg1'],
    ['Latar 2', 'bg2'],
    ['Kartu', 'card'],
    ['Teks', 'ink'],
    ['Utama 1', 'h1'],
    ['Utama 2', 'h2'],
    ['Aksen', 'gold'],
  ];

  return (
    <div data-lenis-prevent>
      <ModalHeader title="Tema Warna" actionLabel="Batal" onClose={handleCancel} />
      <div
        className="rounded-3xl border p-4 mb-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
      >
        <h3 className="text-[15.5px] font-bold mb-2.5">Tema cepat</h3>
        <div className="grid grid-cols-2 gap-2">
          {THEME_PRESETS.map(([label, pre]) => (
            <button
              key={label}
              type="button"
              onClick={() => setDraftTheme((prev) => ({ ...prev, ...pre }))}
              className="flex items-center gap-2.5 rounded-2xl border p-2 text-left text-[13px] cursor-pointer"
              style={{ borderColor: 'var(--line)', backgroundColor: 'var(--card)' }}
            >
              <i
                className="w-8 h-8 rounded-xl shrink-0"
                style={{
                  background: `linear-gradient(135deg, ${pre.h1}, ${pre.h2})`,
                }}
              />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div
        className="rounded-3xl border p-4 mb-3 divide-y"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
      >
        <h3 className="text-[15.5px] font-bold mb-2">Warna umum</h3>
        {fields.map(([label, key]) => (
          <label
            key={key}
            className="flex justify-between items-center py-2 text-[14px]"
            style={{ borderColor: 'var(--line)' }}
          >
            <span>{label}</span>
            <input
              type="color"
              value={draftTheme[key]}
              onChange={(e) =>
                setDraftTheme((prev) => ({ ...prev, [key]: e.target.value }))
              }
              className="w-12 h-8 rounded-lg border cursor-pointer"
              style={{ borderColor: 'var(--line)' }}
            />
          </label>
        ))}
      </div>

      <button
        type="button"
        onClick={() => {
          onChangeTheme(draftTheme);
          onClose();
        }}
        className="w-full rounded-full py-3 font-bold text-[15px] cursor-pointer"
        style={{ backgroundColor: 'var(--acc)', color: 'var(--onacc)' }}
      >
        Simpan Tema
      </button>
    </div>
  );
};

/* 8. Detail Buku Besar Akun Modal */
export const DetailBBModal: React.FC<{
  S: FinanceState;
  akunId: number;
  onClose: () => void;
}> = ({ S, akunId, onClose }) => {
  const a = getAkun(S, akunId);
  if (!a) return null;
  const l = ledger(S, akunId, 'all');

  return (
    <div data-lenis-prevent>
      <ModalHeader title={lbl(a)} onClose={onClose} />
      <div className="text-[12.5px] mb-2" style={{ color: 'var(--mut)' }}>
        Pemilik akun: {pemilikLabel(S, a.pemilik)} · Saldo awal: {fmt(a.awal)}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[12.5px] leading-tight">
          <thead>
            <tr
              className="border-b"
              style={{ color: 'var(--mut)', borderColor: 'var(--line)' }}
            >
              <th className="text-left py-1.5 px-1">Tanggal / Keterangan</th>
              <th className="text-left py-1.5 px-1">User</th>
              <th className="text-right py-1.5 px-1">Debit</th>
              <th className="text-right py-1.5 px-1">Kredit</th>
              <th className="text-right py-1.5 px-1">Saldo</th>
            </tr>
          </thead>
          <tbody>
            {l.out.length ? (
              l.out.map((x, idx) => (
                <tr
                  key={`${x.t.id}-${idx}`}
                  className="border-b"
                  style={{ borderColor: 'var(--line)' }}
                >
                  <td className="py-1 px-1">
                    {tgl(x.t.tgl)} · {x.t.ket || ''}
                  </td>
                  <td className="py-1 px-1" style={{ color: 'var(--acc)' }}>
                    {uName(S, x.t.user || 'A')}
                  </td>
                  <td className="py-1 px-1 text-right font-num">
                    {x.r.d ? fmt(x.r.d) : ''}
                  </td>
                  <td className="py-1 px-1 text-right font-num">
                    {x.r.k ? fmt(x.r.k) : ''}
                  </td>
                  <td className="py-1 px-1 text-right font-num font-bold">
                    {fmt(x.s)}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="py-2" style={{ color: 'var(--mut)' }}>
                  Belum ada transaksi.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-[18px] font-bold font-num text-right mt-3 mb-0">
        Saldo akhir {fmt(l.saldo)}
      </p>
    </div>
  );
};

/* 9. Flow Hutang / Piutang per Orang Modal */
export const FlowHPModal: React.FC<{
  S: FinanceState;
  pid: number;
  kind: 'h' | 'p';
  onClose: () => void;
}> = ({ S, pid, kind, onClose }) => {
  const o = S.orang.find((x) => x.id === pid);
  const f = flow(S, pid, kind, 'all');
  if (!o) return null;

  return (
    <div data-lenis-prevent>
      <ModalHeader
        title={`${kind === 'p' ? 'Piutang' : 'Hutang'}: ${o.nama}`}
        onClose={onClose}
      />
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[12.5px] leading-tight">
          <thead>
            <tr
              className="border-b"
              style={{ color: 'var(--mut)', borderColor: 'var(--line)' }}
            >
              <th className="text-left py-1.5 px-1">Tanggal / Ket</th>
              <th className="text-left py-1.5 px-1">User</th>
              <th className="text-right py-1.5 px-1">Debit</th>
              <th className="text-right py-1.5 px-1">Kredit</th>
              <th className="text-right py-1.5 px-1">Saldo</th>
            </tr>
          </thead>
          <tbody>
            {f.out.length ? (
              f.out.map((x, idx) => (
                <tr
                  key={`${x.t.id}-${idx}`}
                  className="border-b"
                  style={{ borderColor: 'var(--line)' }}
                >
                  <td className="py-1 px-1">
                    {tgl(x.t.tgl)} · {x.t.ket || ''}
                  </td>
                  <td className="py-1 px-1" style={{ color: 'var(--acc)' }}>
                    {uName(S, x.t.user || 'A')}
                  </td>
                  <td className="py-1 px-1 text-right font-num">
                    {x.d ? fmt(x.d) : ''}
                  </td>
                  <td className="py-1 px-1 text-right font-num">
                    {x.k ? fmt(x.k) : ''}
                  </td>
                  <td className="py-1 px-1 text-right font-num font-bold">
                    {fmt(x.s)}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} className="py-2" style={{ color: 'var(--mut)' }}>
                  Belum ada aliran.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="text-[18px] font-bold font-num text-right mt-3 mb-0">
        Saldo {fmt(f.saldo)}
      </p>
    </div>
  );
};

/* 10. Popup Tambah / Edit Target Wishlist Bersama (Tabungan Bersama) */
export const AddWishlistModal: React.FC<{
  editItem?: WishlistItem | null;
  onSave: (nama: string, target: number, ket: string, editId?: number) => void;
  onClose: () => void;
}> = ({ editItem = null, onSave, onClose }) => {
  const [nama, setNama] = useState(editItem?.nama || '');
  const [targetDigits, setTargetDigits] = useState(
    editItem ? String(Math.round(editItem.target)) : ''
  );
  const [ket, setKet] = useState(editItem?.ket || '');
  const [err, setErr] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nama.trim();
    const targetVal = parseDigits(targetDigits);
    if (!cleanName || targetVal <= 0) {
      setErr('Nama target dan nominal wajib diisi.');
      return;
    }
    onSave(cleanName, targetVal, ket.trim(), editItem?.id);
    onClose();
  };

  return (
    <div data-lenis-prevent>
      <ModalHeader
        title={editItem ? 'Edit Target Wishlist Bersama' : 'Tambah Target Wishlist Bersama'}
        onClose={onClose}
      />
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl border p-4"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
      >
        <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
          Nama Target Bersama
        </label>
        <input
          value={nama}
          onChange={(e) => setNama(e.target.value)}
          placeholder="Contoh: Dana Darurat / Liburan / Rumah"
          autoFocus
          className="w-full rounded-xl border px-3 py-2.5 text-[14px] mb-3"
          style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
        />

        <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
          Target Nominal (Rp)
        </label>
        <NumericInput
          value={targetDigits}
          onChangeDigits={setTargetDigits}
          placeholder="Contoh: 25.000.000"
        />

        <label className="block text-[12.5px] mt-3 mb-1" style={{ color: 'var(--mut)' }}>
          Catatan / Keterangan
        </label>
        <input
          value={ket}
          onChange={(e) => setKet(e.target.value)}
          placeholder="Catatan target (opsional)"
          className="w-full rounded-xl border px-3 py-2.5 text-[14px]"
          style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
        />

        {err && (
          <div className="text-[13px] font-bold mt-2" style={{ color: 'var(--out)' }}>
            {err}
          </div>
        )}

        <button
          type="submit"
          className="w-full mt-4 rounded-full py-3 font-bold text-[14.5px] cursor-pointer"
          style={{ backgroundColor: 'var(--acc)', color: 'var(--onacc)' }}
        >
          {editItem ? 'Simpan Perubahan' : 'Simpan Target Wishlist'}
        </button>
      </form>
    </div>
  );
};

/* 11. Popup Tambah / Edit Barang Wishlist Per User */
export const AddUserWishlistModal: React.FC<{
  S: FinanceState;
  activeUser: UserKey;
  editItem?: UserWishlistItem | null;
  onSave: (payload: {
    user: UserKey;
    nama: string;
    link: string;
    target: number;
    ket: string;
    editId?: number;
  }) => void;
  onClose: () => void;
}> = ({ S, activeUser, editItem = null, onSave, onClose }) => {
  const owner: UserKey = activeUser;
  const [nama, setNama] = useState(editItem?.nama || '');
  const [link, setLink] = useState(editItem?.link || '');
  const [targetDigits, setTargetDigits] = useState(
    editItem ? String(Math.round(editItem.target)) : ''
  );
  const [ket, setKet] = useState(editItem?.ket || '');
  const [err, setErr] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nama.trim();
    const targetVal = parseDigits(targetDigits);
    if (!cleanName || targetVal <= 0) {
      setErr('Nama barang dan nominal wajib diisi.');
      return;
    }
    const urlCheck = normalizeSafeWishlistUrl(link);
    if (!urlCheck.ok) {
      setErr('Link barang tidak valid. Gunakan tautan http:// atau https:// yang benar.');
      return;
    }
    onSave({
      user: owner,
      nama: cleanName,
      link: urlCheck.url,
      target: targetVal,
      ket: ket.trim(),
      editId: editItem?.id,
    });
    onClose();
  };

  return (
    <div data-lenis-prevent>
      <ModalHeader
        title={editItem ? 'Edit Barang Wishlist' : 'Tambah Barang Wishlist'}
        onClose={onClose}
      />
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl border p-4 space-y-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
      >
        <div
          className="rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}
        >
          <div>
            <div className="text-[11.5px]" style={{ color: 'var(--mut)' }}>
              Pemilik Wishlist
            </div>
            <div className="text-[14px] font-bold" style={{ color: 'var(--acc)' }}>
              {uName(S, owner)}
            </div>
          </div>
          <span
            className="rounded-lg px-2.5 py-1 text-[11.5px] font-bold"
            style={{ backgroundColor: 'var(--hero)', color: 'var(--gold)' }}
          >
            Khusus Akun Anda
          </span>
        </div>

        <div>
          <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
            Nama Barang
          </label>
          <input
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            placeholder="Contoh: Sepatu Lari / Monitor / Blender"
            autoFocus
            className="w-full rounded-xl border px-3 py-2.5 text-[14px]"
            style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
          />
        </div>

        <div>
          <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
            Link Barang
          </label>
          <input
            type="text"
            inputMode="url"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://tokopedia.com/... atau shopee.co.id/..."
            className="w-full rounded-xl border px-3 py-2.5 text-[14px]"
            style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
          />
          <div className="text-[11.5px] mt-1" style={{ color: 'var(--mut)' }}>
            Tempel tautan produk toko online (opsional).
          </div>
        </div>

        <div>
          <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
            Nominal (Rp)
          </label>
          <NumericInput
            value={targetDigits}
            onChangeDigits={setTargetDigits}
            placeholder="Contoh: 1.500.000"
          />
        </div>

        <div>
          <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
            Catatan (Opsional)
          </label>
          <input
            value={ket}
            onChange={(e) => setKet(e.target.value)}
            placeholder="Varian, warna, atau catatan singkat"
            className="w-full rounded-xl border px-3 py-2.5 text-[14px]"
            style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
          />
        </div>

        {err && (
          <div className="text-[13px] font-bold" style={{ color: 'var(--out)' }}>
            {err}
          </div>
        )}

        <button
          type="submit"
          className="w-full rounded-full py-3 font-bold text-[14.5px] cursor-pointer"
          style={{ backgroundColor: 'var(--acc)', color: 'var(--onacc)' }}
        >
          {editItem ? 'Simpan Perubahan' : `Simpan ke Wishlist ${uName(S, owner)}`}
        </button>
      </form>
    </div>
  );
};

