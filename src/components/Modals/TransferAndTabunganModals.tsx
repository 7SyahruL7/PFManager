import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import type { FinanceState, Trx, UserKey } from '../../types/finance';
import {
  byKode,
  getAkun,
  isAccountAllowedForUser,
  lbl,
  ledger,
  parseDigits,
  pemilikLabel,
  rp,
  today,
  uName,
} from '../../utils/accounting';
import { NumericInput } from '../Animations';

interface TransferModalProps {
  S: FinanceState;
  activeUser: UserKey;
  editObj?: Trx | null;
  onClose: () => void;
  onSave: (payload: Omit<Trx, 'id'> & { id?: number }, msg: string) => void;
}

export const TransferModal: React.FC<TransferModalProps> = ({
  S,
  activeUser,
  editObj = null,
  onClose,
  onSave,
}) => {
  const kasAccs = useMemo(
    () =>
      S.akun
        .filter(
          (a) =>
            S.krit.kas.includes(a.id) && isAccountAllowedForUser(a, activeUser)
        )
        .sort(byKode),
    [S, activeUser]
  );

  const [tglVal, setTglVal] = useState(editObj?.tgl || today());
  const [ket, setKet] = useState(editObj?.ket || '');
  const [fromId, setFromId] = useState<number>(
    editObj?.tf?.fr || kasAccs[0]?.id || 0
  );
  const [toId, setToId] = useState<number>(
    editObj?.tf?.to || kasAccs[1]?.id || kasAccs[0]?.id || 0
  );
  const [amtDigits, setAmtDigits] = useState<string>(() => {
    if (editObj && editObj.tf) {
      const toRow = editObj.rows.find((r) => r.a === editObj.tf!.to);
      return toRow ? String(Math.round(toRow.d)) : '';
    }
    return '';
  });
  const [hasFee, setHasFee] = useState<boolean>(
    Boolean(editObj?.tf && editObj.tf.fee > 0)
  );
  const [feeAccId, setFeeAccId] = useState<number | null>(
    editObj?.tf?.feeAcc || null
  );
  const [feeQuery, setFeeQuery] = useState<string>(() => {
    if (editObj?.tf?.feeAcc) {
      const a = getAkun(S, editObj.tf.feeAcc);
      return a ? lbl(a) : '';
    }
    return '';
  });
  const [feeDigits, setFeeDigits] = useState<string>(
    editObj?.tf?.fee ? String(Math.round(editObj.tf.fee)) : ''
  );
  const [showFeeSuggest, setShowFeeSuggest] = useState(false);
  const [err, setErr] = useState('');

  const feeMatches = S.akun
    .filter(
      (a) =>
        a.jenis === 5 &&
        isAccountAllowedForUser(a, activeUser) &&
        (!feeQuery.trim() ||
          lbl(a).toLowerCase().includes(feeQuery.toLowerCase().trim()))
    )
    .slice(0, 6);

  const handleSubmit = () => {
    const amt = parseDigits(amtDigits);
    const fee = hasFee ? parseDigits(feeDigits) : 0;
    if (!fromId || !toId) {
      setErr('Akun kas belum tersedia.');
      return;
    }
    if (fromId === toId) {
      setErr('Bank asal dan tujuan tidak boleh sama.');
      return;
    }
    if (!tglVal || !amt) {
      setErr('Tanggal dan nominal wajib diisi.');
      return;
    }
    if (hasFee) {
      if (!feeAccId) {
        setErr('Pilih akun biaya.');
        return;
      }
      if (!fee) {
        setErr('Isi nominal biaya.');
        return;
      }
    }

    const rows = [{ a: toId, d: amt, k: 0 }];
    if (fee && feeAccId) rows.push({ a: feeAccId, d: fee, k: 0 });
    rows.push({ a: fromId, d: 0, k: amt + fee });

    const frAcc = getAkun(S, fromId);
    const toAcc = getAkun(S, toId);
    const finalKet =
      ket.trim() ||
      `Transfer ${frAcc ? frAcc.nama : ''} ke ${toAcc ? toAcc.nama : ''}`;

    onSave(
      {
        id: editObj?.id,
        tgl: tglVal,
        ket: finalKet,
        jenis: 't',
        user: activeUser,
        orang: null,
        no: '',
        ref: '',
        tf: { fr: fromId, to: toId, fee, feeAcc: feeAccId },
        rows,
      },
      `${uName(S, activeUser)} · Transfer ${rp(amt)}`
    );
  };

  return (
    <div data-lenis-prevent>
      <div className="flex justify-between items-center gap-2 mb-3">
        <div>
          <h2 className="text-[18px] font-bold m-0">
            {editObj ? 'Edit Transfer' : 'Transfer'}
          </h2>
          <div className="text-[12.5px]" style={{ color: 'var(--mut)' }}>
            Pencatat: <b style={{ color: 'var(--acc)' }}>{uName(S, activeUser)}</b>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full border px-3 py-1.5 text-[12.5px] font-bold cursor-pointer"
          style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
        >
          Tutup
        </button>
      </div>

      <div
        className="rounded-3xl border p-4 mb-3 space-y-2.5"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
      >
        <div>
          <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
            Tanggal
          </label>
          <input
            type="date"
            value={tglVal}
            onChange={(e) => setTglVal(e.target.value)}
            className="w-full rounded-xl border px-3 py-2 text-[14px]"
            style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
          />
        </div>

        <div>
          <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
            Keterangan
          </label>
          <input
            value={ket}
            onChange={(e) => setKet(e.target.value)}
            placeholder="Misal: Pindah dana"
            className="w-full rounded-xl border px-3 py-2 text-[14px]"
            style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
          />
        </div>

        <div>
          <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
            Dari bank / kas
          </label>
          <select
            value={fromId}
            onChange={(e) => setFromId(+e.target.value)}
            className="w-full rounded-xl border px-3 py-2 text-[14px]"
            style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
          >
            {kasAccs.map((a) => (
              <option key={a.id} value={a.id}>
                {lbl(a)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
            Tujuan bank / kas
          </label>
          <select
            value={toId}
            onChange={(e) => setToId(+e.target.value)}
            className="w-full rounded-xl border px-3 py-2 text-[14px]"
            style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
          >
            {kasAccs.map((a) => (
              <option key={a.id} value={a.id}>
                {lbl(a)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
            Nominal transfer
          </label>
          <NumericInput
            value={amtDigits}
            onChangeDigits={setAmtDigits}
            placeholder="0"
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-[14px]">Biaya transfer</span>
          <input
            type="checkbox"
            checked={hasFee}
            onChange={(e) => setHasFee(e.target.checked)}
            className="w-5 h-5 accent-[var(--acc)] cursor-pointer"
          />
        </div>

        {hasFee && (
          <div className="space-y-2.5 pt-1">
            <div>
              <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
                Akun biaya
              </label>
              <input
                value={feeQuery}
                onFocus={() => setShowFeeSuggest(true)}
                onChange={(e) => {
                  setFeeQuery(e.target.value);
                  setFeeAccId(null);
                  setShowFeeSuggest(true);
                }}
                placeholder="Kode / nama akun beban"
                className="w-full rounded-xl border px-3 py-2 text-[14px]"
                style={{
                  backgroundColor: 'var(--inp)',
                  borderColor: 'var(--line)',
                }}
              />
              {showFeeSuggest && (
                <div
                  className="mt-1 rounded-xl border overflow-hidden"
                  style={{
                    backgroundColor: 'var(--card)',
                    borderColor: 'var(--line)',
                  }}
                >
                  {feeMatches.length ? (
                    feeMatches.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => {
                          setFeeAccId(a.id);
                          setFeeQuery(lbl(a));
                          setShowFeeSuggest(false);
                        }}
                        className="w-full flex justify-between px-3 py-2 text-left text-[13px] border-b last:border-b-0 hover:bg-[var(--bg)] cursor-pointer"
                        style={{ borderColor: 'var(--line)' }}
                      >
                        <span>
                          <b>[{a.kode}]</b> {a.nama}
                        </span>
                        <span style={{ color: 'var(--mut)' }}>
                          {pemilikLabel(S, a.pemilik)}
                        </span>
                      </button>
                    ))
                  ) : (
                    <div className="px-3 py-2 text-[12px]" style={{ color: 'var(--mut)' }}>
                      Akun beban tidak ditemukan.
                    </div>
                  )}
                </div>
              )}
            </div>

            <div>
              <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
                Nominal biaya
              </label>
              <NumericInput
                value={feeDigits}
                onChangeDigits={setFeeDigits}
                placeholder="0"
              />
            </div>
          </div>
        )}
      </div>

      {err && (
        <div className="text-[13px] font-bold mb-2" style={{ color: 'var(--out)' }}>
          {err}
        </div>
      )}

      <motion.button
        whileTap={{ scale: 0.98 }}
        type="button"
        onClick={handleSubmit}
        className="w-full rounded-full py-3 font-bold text-[15px] cursor-pointer"
        style={{ backgroundColor: 'var(--acc)', color: 'var(--onacc)' }}
      >
        Simpan
      </motion.button>
    </div>
  );
};

interface TabunganModalProps {
  S: FinanceState;
  activeUser: UserKey;
  onClose: () => void;
  onSave: (payload: Omit<Trx, 'id'>, msg: string) => void;
}

export const TabunganModal: React.FC<TabunganModalProps> = ({
  S,
  activeUser,
  onClose,
  onSave,
}) => {
  const kasAccs = useMemo(
    () =>
      S.akun
        .filter(
          (a) =>
            S.krit.kas.includes(a.id) && isAccountAllowedForUser(a, activeUser)
        )
        .sort(byKode),
    [S, activeUser]
  );

  const tabAccs = useMemo(
    () =>
      S.krit.tabungan
        .map((id) => getAkun(S, id))
        .filter((a): a is NonNullable<typeof a> => Boolean(a))
        .sort(byKode),
    [S]
  );

  const [tglVal, setTglVal] = useState(today());
  const [fromId, setFromId] = useState<number>(kasAccs[0]?.id || 0);
  const [toId, setToId] = useState<number>(tabAccs[0]?.id || 0);
  const [amtDigits, setAmtDigits] = useState('');
  const [ket, setKet] = useState('');
  const [err, setErr] = useState('');

  const handleSubmit = () => {
    const amt = parseDigits(amtDigits);
    if (!fromId || !toId) {
      setErr('Pilih akun kas asal dan akun tabungan tujuan.');
      return;
    }
    if (fromId === toId) {
      setErr('Akun asal dan tujuan tidak boleh sama.');
      return;
    }
    if (!tglVal || !amt) {
      setErr('Tanggal dan nominal wajib diisi.');
      return;
    }
    const finalKet =
      ket.trim() || `Setoran tabungan bersama (${uName(S, activeUser)})`;
    onSave(
      {
        tgl: tglVal,
        ket: finalKet,
        jenis: 's',
        user: activeUser,
        orang: null,
        no: '',
        ref: '',
        rows: [
          { a: toId, d: amt, k: 0 },
          { a: fromId, d: 0, k: amt },
        ],
      },
      `${uName(S, activeUser)} menyetor ${rp(amt)}`
    );
  };

  return (
    <div data-lenis-prevent>
      <div className="flex justify-between items-center gap-2 mb-3">
        <div>
          <h2 className="text-[18px] font-bold m-0">Setor Tabungan Bersama</h2>
          <div className="text-[12.5px]" style={{ color: 'var(--mut)' }}>
            Penyetor: <b style={{ color: 'var(--acc)' }}>{uName(S, activeUser)}</b>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full border px-3 py-1.5 text-[12.5px] font-bold cursor-pointer"
          style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
        >
          Tutup
        </button>
      </div>

      {!tabAccs.length && (
        <div
          className="rounded-2xl border p-3 mb-3 text-[13px] font-bold"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--out)',
            color: 'var(--out)',
          }}
        >
          Belum ada Akun Tabungan di Kriteria Akun Tabungan. Atur dulu di menu Tabungan.
        </div>
      )}

      <div
        className="rounded-3xl border p-4 mb-3 space-y-2.5"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
      >
        <div>
          <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
            Tanggal
          </label>
          <input
            type="date"
            value={tglVal}
            onChange={(e) => setTglVal(e.target.value)}
            className="w-full rounded-xl border px-3 py-2 text-[14px]"
            style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
          />
        </div>

        <div>
          <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
            Dari Akun Kas ({uName(S, activeUser)})
          </label>
          <select
            value={fromId}
            onChange={(e) => setFromId(+e.target.value)}
            className="w-full rounded-xl border px-3 py-2 text-[14px]"
            style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
          >
            {kasAccs.map((a) => (
              <option key={a.id} value={a.id}>
                {lbl(a)} ({rp(ledger(S, a.id, activeUser).saldo)})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
            Ke Akun Tabungan Bersama
          </label>
          <select
            value={toId}
            onChange={(e) => setToId(+e.target.value)}
            className="w-full rounded-xl border px-3 py-2 text-[14px]"
            style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
          >
            {tabAccs.map((a) => (
              <option key={a.id} value={a.id}>
                {lbl(a)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
            Nominal Setoran
          </label>
          <NumericInput
            value={amtDigits}
            onChangeDigits={setAmtDigits}
            placeholder="0"
          />
        </div>

        <div>
          <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
            Keterangan
          </label>
          <input
            value={ket}
            onChange={(e) => setKet(e.target.value)}
            placeholder="Misal: Nabung bersama bulanan"
            className="w-full rounded-xl border px-3 py-2 text-[14px]"
            style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
          />
        </div>
      </div>

      {err && (
        <div className="text-[13px] font-bold mb-2" style={{ color: 'var(--out)' }}>
          {err}
        </div>
      )}

      <motion.button
        whileTap={{ scale: 0.98 }}
        type="button"
        onClick={handleSubmit}
        className="w-full rounded-full py-3 font-bold text-[15px] cursor-pointer"
        style={{ backgroundColor: 'var(--acc)', color: 'var(--onacc)' }}
      >
        Simpan Setoran
      </motion.button>
    </div>
  );
};
