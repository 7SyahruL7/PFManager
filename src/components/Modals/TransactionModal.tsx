import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import type { FinanceState, QuickNote, Trx, TrxTemplate, UserKey } from '../../types/finance';
import {
  byKode,
  fmt,
  getAkun,
  invs,
  isAccountAllowedForUser,
  isOrangAllowedForUser,
  lbl,
  nextNo,
  parseDigits,
  pemilikLabel,
  r2,
  rp,
  tgl,
  today,
  uName,
} from '../../utils/accounting';
import { NumericInput } from '../Animations';

interface TransactionModalProps {
  S: FinanceState;
  mode: 'u' | 'h' | 'p';
  activeUser: UserKey;
  editObj?: Trx | null;
  template?: TrxTemplate | null;
  quickNote?: QuickNote | null;
  onClose: () => void;
  onCommit: (payload: Omit<Trx, 'id'> & { id?: number }, msg: string) => void;
  onSwitchMode?: (nextMode: 'h' | 'p') => void;
}

interface FormRowState {
  hp?: boolean;
  v: string;
  d: string; // digits-only string
  k: string; // digits-only string
  tplSide?: 'd' | 'k';
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  S,
  mode,
  activeUser,
  editObj = null,
  template = null,
  quickNote = null,
  onClose,
  onCommit,
  onSwitchMode,
}) => {
  const isU = mode === 'u';
  const kind: 'h' | 'p' | null = isU ? null : mode;

  const hpAccs = useMemo(() => {
    if (!kind) return [];
    return S.krit[kind === 'h' ? 'hutang' : 'piutang']
      .map((id) => getAkun(S, id))
      .filter((a): a is NonNullable<typeof a> => Boolean(a))
      .filter((a) => isAccountAllowedForUser(a, activeUser))
      .sort(byKode);
  }, [S, kind, activeUser]);

  const bebanAccs = useMemo(() => {
    return S.akun
      .filter((a) => a.jenis === 5 && isAccountAllowedForUser(a, activeUser))
      .sort(byKode);
  }, [S, activeUser]);

  const [m, setM] = useState<'b' | 'l'>(editObj?.hp?.m || 'b');
  const [nos, setNos] = useState<string[]>(
    editObj?.hp?.pay ? editObj.hp.pay.map((x) => x.no) : []
  );
  const [orang, setOrang] = useState<number | null>(editObj?.orang || null);
  const [hpAcc, setHpAcc] = useState<number | null>(() => {
    if (editObj?.hp?.acc) return editObj.hp.acc;
    return hpAccs[0]?.id || null;
  });
  const [lockedHpAcc, setLockedHpAcc] = useState<boolean>(false);
  const [tglVal, setTglVal] = useState<string>(
    editObj?.tgl || quickNote?.tgl || today()
  );
  const [ket, setKet] = useState<string>(
    editObj?.ket ??
      (quickNote
        ? quickNote.ket || (template ? template.ket || template.nama : '')
        : template
          ? template.ket || template.nama
          : '')
  );
  const [refNo, setRefNo] = useState<string>(
    editObj?.ref || editObj?.no || editObj?.inv || ''
  );

  const [feeDigits, setFeeDigits] = useState<string>(() =>
    editObj?.hp?.m === 'l' && editObj?.hp?.k === 'h' && editObj?.hp?.fee
      ? String(Math.round(editObj.hp.fee))
      : ''
  );
  const [feeAccId, setFeeAccId] = useState<string>(() =>
    editObj?.hp?.m === 'l' && editObj?.hp?.k === 'h' && editObj?.hp?.feeAcc
      ? String(editObj.hp.feeAcc)
      : ''
  );

  const [rows, setRows] = useState<FormRowState[]>(() => {
    if (editObj) {
      const editFee =
        !isU &&
        editObj.hp?.m === 'l' &&
        editObj.hp?.k === 'h' &&
        editObj.hp?.fee &&
        editObj.hp.fee > 0 &&
        editObj.hp?.feeAcc
          ? Math.round(editObj.hp.fee)
          : 0;
      const editFeeAcc = editFee ? editObj.hp?.feeAcc ?? null : null;
      let removedFeeRow = false;
      let subtractedFeeCredit = false;
      let markedHp = false;
      const built: FormRowState[] = [];
      for (const r of editObj.rows) {
        if (
          editFee > 0 &&
          editFeeAcc &&
          !removedFeeRow &&
          r.a === editFeeAcc &&
          Math.round(r.d) === editFee &&
          !r.k
        ) {
          removedFeeRow = true;
          continue;
        }
        const a = getAkun(S, r.a);
        const isHpRow =
          !isU &&
          !markedHp &&
          (editObj.hp?.m === 'l'
            ? r.a === editObj.hp.acc && (kind === 'h' ? r.d > 0 : r.k > 0)
            : built.length === 0);
        if (isHpRow) markedHp = true;
        let kAmt = r.k ? Math.round(r.k) : 0;
        if (
          editFee > 0 &&
          !subtractedFeeCredit &&
          !isHpRow &&
          kAmt >= editFee &&
          !r.d
        ) {
          kAmt = Math.max(0, kAmt - editFee);
          subtractedFeeCredit = true;
        }
        built.push({
          hp: isHpRow,
          v: a ? lbl(a) : '',
          d: r.d ? String(Math.round(r.d)) : '',
          k: kAmt ? String(kAmt) : '',
        });
      }
      return built;
    }
    const noteAmt =
      quickNote && quickNote.nominal > 0
        ? String(Math.round(quickNote.nominal))
        : '';

    if (template && isU) {
      let filledD = false;
      let filledK = false;
      return template.rows.map((tr) => {
        const a = getAkun(S, tr.akunId);
        let d = '';
        let k = '';
        if (noteAmt) {
          if (tr.side === 'd' && !filledD) {
            d = noteAmt;
            filledD = true;
          } else if (tr.side === 'k' && !filledK) {
            k = noteAmt;
            filledK = true;
          }
        }
        return {
          v: a ? lbl(a) : '',
          d,
          k,
          tplSide: tr.side,
        };
      });
    }
    if (!isU) {
      const firstAcc = hpAccs[0];
      return [
        {
          hp: true,
          v: firstAcc ? lbl(firstAcc) : '',
          d: '',
          k: '',
        },
        { v: '', d: '', k: '' },
      ];
    }
    return [
      { v: '', d: noteAmt, k: '' },
      { v: '', d: '', k: noteAmt },
    ];
  });

  const [openSgIdx, setOpenSgIdx] = useState<number | 'hp' | null>(null);
  const [showPelunasanPicker, setShowPelunasanPicker] = useState(false);
  const [tempNos, setTempNos] = useState<string[]>([]);
  const [err, setErr] = useState('');

  const sideOf = (currM: 'b' | 'l' = m): 'd' | 'k' =>
    (kind === 'h') === (currM === 'b') ? 'k' : 'd';

  const outs = useMemo(() => {
    if (!orang || !kind) return [];
    const baseState = editObj
      ? { ...S, trx: S.trx.filter((t) => t.id !== editObj.id) }
      : S;
    return invs(baseState, kind, 'all')
      .filter((item) => item.orang === orang && item.inv && r2(item.saldo) > 0)
      .sort((a, b) => a.tgl.localeCompare(b.tgl));
  }, [S, orang, kind, editObj]);

  const noAuto = !isU && m === 'b' && kind ? nextNo(S, kind, tglVal || today()) : '';
  const isPelunasan = !isU && m === 'l';

  const getPayAmt = (r: FormRowState) => {
    const preferred = kind === 'h' ? parseDigits(r.k) : parseDigits(r.d);
    return preferred || parseDigits(r.d) || parseDigits(r.k);
  };

  const pelunasanRows = rows.filter((r) => !r.hp);
  const totalPelunasan = pelunasanRows.reduce((s, r) => s + getPayAmt(r), 0);
  const feeAmt = isPelunasan && kind === 'h' ? parseDigits(feeDigits) : 0;
  const totalKeluar = totalPelunasan + feeAmt;
  const selectedOuts = outs.filter((item) => nos.includes(item.inv));
  const selectedSaldo = selectedOuts.reduce((s, item) => s + item.saldo, 0);
  const totalOrangSaldo = outs.reduce((s, item) => s + item.saldo, 0);

  const firstPayRow = pelunasanRows.find((r) => r.v.trim()) || pelunasanRows[0];
  const firstPayAcc = firstPayRow
    ? S.akun.find((x) => lbl(x) === firstPayRow.v)
    : undefined;

  const totalD = rows.reduce((s, r) => s + parseDigits(r.d), 0);
  const totalK = rows.reduce((s, r) => s + parseDigits(r.k), 0);
  const selisih = Math.round((totalD - totalK) * 100) / 100;
  const canSave = isPelunasan
    ? Boolean(
        orang &&
          nos.length > 0 &&
          totalPelunasan > 0 &&
          r2(totalPelunasan) <= r2(selectedSaldo) &&
          (feeAmt === 0 || Boolean(feeAccId))
      )
    : totalD > 0 && selisih === 0;

  const handleKindSwitch = (nextKind: 'h' | 'p') => {
    if (!kind || kind === nextKind || editObj) return;
    const nextAccs = S.krit[nextKind === 'h' ? 'hutang' : 'piutang']
      .map((id) => getAkun(S, id))
      .filter((a): a is NonNullable<typeof a> => Boolean(a))
      .filter((a) => isAccountAllowedForUser(a, activeUser))
      .sort(byKode);
    const firstAcc = nextAccs[0] || null;
    setOrang(null);
    setNos([]);
    setTempNos([]);
    setLockedHpAcc(false);
    setHpAcc(firstAcc?.id || null);
    setFeeDigits('');
    setFeeAccId('');
    setOpenSgIdx(null);
    setErr('');
    setRows([
      { hp: true, v: firstAcc ? lbl(firstAcc) : '', d: '', k: '' },
      { v: '', d: '', k: '' },
    ]);
    onSwitchMode?.(nextKind);
  };

  const handleModeSwitch = (nextM: 'b' | 'l') => {
    if (m === nextM) return;
    const prevVal = rows[0]?.d || rows[0]?.k || '';
    const nextSide = sideOf(nextM);
    setM(nextM);
    setNos([]);
    setTempNos([]);
    setLockedHpAcc(false);
    setFeeDigits('');
    setFeeAccId('');
    setOpenSgIdx(null);
    setErr('');
    setRows((prev) =>
      prev.map((r, i) =>
        i === 0
          ? {
              ...r,
              d: nextSide === 'd' && nextM === 'b' ? prevVal : '',
              k: nextSide === 'k' && nextM === 'b' ? prevVal : '',
            }
          : nextM === 'l'
            ? { ...r, d: '', k: '' }
            : r
      )
    );
  };

  const applyPelunasan = () => {
    const chosen = outs.filter((item) => tempNos.includes(item.inv));
    setNos(tempNos);
    setShowPelunasanPicker(false);

    const sd = sideOf();
    const tot = chosen.reduce((s, item) => s + item.saldo, 0);
    const amtStr = chosen.length ? String(Math.round(tot)) : '';

    if (chosen.length && chosen[0].accId && getAkun(S, chosen[0].accId)) {
      const lockedAcc = getAkun(S, chosen[0].accId)!;
      setHpAcc(lockedAcc.id);
      setLockedHpAcc(true);
      setRows((prev) =>
        prev.map((r, i) =>
          i === 0
            ? {
                ...r,
                v: lbl(lockedAcc),
                d: sd === 'd' ? amtStr : '',
                k: sd === 'k' ? amtStr : '',
              }
            : i === 1
              ? {
                  ...r,
                  d: sd === 'd' ? '' : amtStr,
                  k: sd === 'k' ? '' : amtStr,
                }
              : r
        )
      );
    } else {
      setLockedHpAcc(false);
      setRows((prev) =>
        prev.map((r, i) =>
          i === 0
            ? {
                ...r,
                d: sd === 'd' ? amtStr : '',
                k: sd === 'k' ? amtStr : '',
              }
            : i === 1
              ? {
                  ...r,
                  d: sd === 'd' ? '' : amtStr,
                  k: sd === 'k' ? '' : amtStr,
                }
              : r
        )
      );
    }
  };

  const handleSave = () => {
    setErr('');
    if (!tglVal) {
      setErr('Tanggal wajib diisi.');
      return;
    }

    if (isPelunasan && kind) {
      if (!orang) {
        setErr('Pilih nama dulu.');
        return;
      }
      if (!nos.length) {
        setErr('Pilih nomor transaksi yang dilunasi.');
        return;
      }
      const payLines: Array<{ a: number; amt: number }> = [];
      for (const r of pelunasanRows) {
        const amt = getPayAmt(r);
        if (!r.v.trim() && !amt) continue;
        const a = S.akun.find(
          (x) => lbl(x) === r.v && isAccountAllowedForUser(x, activeUser)
        );
        if (!a) {
          setErr(
            `Pilih akun pelunasan yang sesuai dengan ${uName(S, activeUser)} atau Gabungan.`
          );
          return;
        }
        if (amt <= 0) {
          setErr('Isi nominal pelunasan.');
          return;
        }
        payLines.push({ a: a.id, amt });
      }
      if (!payLines.length) {
        setErr('Pilih akun pelunasan dan isi nominalnya.');
        return;
      }
      const payTotal = payLines.reduce((s, p) => s + p.amt, 0);
      if (payTotal <= 0) {
        setErr('Isi nominal pelunasan.');
        return;
      }
      const hpAccountId =
        (hpAcc && getAkun(S, hpAcc)?.id) ||
        selectedOuts[0]?.accId ||
        hpAccs[0]?.id ||
        S.krit[kind === 'h' ? 'hutang' : 'piutang'][0];
      if (!hpAccountId) {
        setErr(
          `Belum ada akun ${kind === 'h' ? 'hutang' : 'piutang'} di Kriteria Akun.`
        );
        return;
      }

      let rem = payTotal;
      const pay: Array<{ no: string; amt: number }> = [];
      outs
        .filter((item) => nos.includes(item.inv))
        .forEach((item) => {
          if (rem <= 0) return;
          const q = Math.min(rem, item.saldo);
          pay.push({ no: item.inv, amt: q });
          rem -= q;
        });
      if (r2(rem) > 0) {
        setErr('Nominal pelunasan melebihi total sisa nomor yang dipilih.');
        return;
      }

      let feeAccObj: ReturnType<typeof getAkun> = undefined;
      if (kind === 'h' && feeAmt > 0) {
        if (!feeAccId) {
          setErr('Pilih akun beban untuk biaya admin / transfer.');
          return;
        }
        feeAccObj = getAkun(S, Number(feeAccId));
        if (
          !feeAccObj ||
          feeAccObj.jenis !== 5 ||
          !isAccountAllowedForUser(feeAccObj, activeUser)
        ) {
          setErr(
            `Pilih akun beban yang sesuai dengan ${uName(S, activeUser)} atau Gabungan.`
          );
          return;
        }
      }

      const parsedRows: Array<{ a: number; d: number; k: number }> = [
        {
          a: hpAccountId,
          d: kind === 'h' ? payTotal : 0,
          k: kind === 'p' ? payTotal : 0,
        },
        ...(kind === 'h' && feeAmt > 0 && feeAccObj
          ? [{ a: feeAccObj.id, d: feeAmt, k: 0 }]
          : []),
        ...payLines.map((p, idx) => ({
          a: p.a,
          d: kind === 'p' ? p.amt : 0,
          k: kind === 'h' ? p.amt + (idx === 0 ? feeAmt : 0) : 0,
        })),
      ];
      const hp: Trx['hp'] = {
        k: kind,
        m: 'l',
        acc: hpAccountId,
        pay,
        ...(kind === 'h' && feeAmt > 0 && feeAccObj
          ? { fee: feeAmt, feeAcc: feeAccObj.id }
          : {}),
      };
      const msg = `${uName(S, activeUser)} · Melunasi ${pay.map((p) => p.no).join(', ')}`;
      onCommit(
        {
          id: editObj?.id,
          tgl: tglVal,
          ket: ket.trim(),
          jenis: mode,
          user: activeUser,
          orang,
          no: '',
          ref: '',
          hp,
          rows: parsedRows,
        },
        msg
      );
      return;
    }

    const parsedRows: Array<{ a: number; d: number; k: number }> = [];
    for (const r of rows) {
      const d = parseDigits(r.d);
      const k = parseDigits(r.k);
      if (r.hp) {
        const accObj = hpAcc
          ? getAkun(S, hpAcc)
          : hpAccs.find((x) => lbl(x) === r.v);
        if (!accObj) {
          setErr('Pilih akun hutang/piutang dari dropdown.');
          return;
        }
        parsedRows.push({ a: accObj.id, d, k });
        continue;
      }
      if (!r.v && !d && !k) continue;
      const a = S.akun.find(
        (x) => lbl(x) === r.v && isAccountAllowedForUser(x, activeUser)
      );
      if (!a) {
        setErr(
          `Pilih akun yang sesuai dengan ${uName(S, activeUser)} atau Gabungan.`
        );
        return;
      }
      if (d && k) {
        setErr('Isi debit atau kredit saja pada satu baris.');
        return;
      }
      parsedRows.push({ a: a.id, d, k });
    }

    if (parsedRows.filter((r) => r.d || r.k).length < 2) {
      setErr('Minimal ada dua akun yang terisi nominal.');
      return;
    }
    const D = parsedRows.reduce((s, r) => s + r.d, 0);
    const K = parsedRows.reduce((s, r) => s + r.k, 0);
    if (Math.round((D - K) * 100) !== 0) {
      setErr('Debit dan kredit belum seimbang.');
      return;
    }

    let hp: Trx['hp'] | undefined;
    let no = '';
    let ref = '';
    let msg = uName(S, activeUser);

    if (isU) {
      ref = refNo.trim();
    } else if (kind) {
      if (!orang) {
        setErr('Pilih nama dulu.');
        return;
      }
      const amt = parsedRows[0].d + parsedRows[0].k;
      if (!amt) {
        setErr('Isi nominal pada akun hutang/piutang.');
        return;
      }
      no = nextNo(S, kind, tglVal);
      hp = { k: kind, m: 'b', no, acc: parsedRows[0].a };
      msg = `${uName(S, activeUser)} · No. ${no}`;
    }

    onCommit(
      {
        id: editObj?.id,
        tgl: tglVal,
        ket: ket.trim(),
        jenis: mode,
        user: activeUser,
        orang: isU ? null : orang,
        no,
        ref,
        hp,
        rows: parsedRows,
      },
      msg
    );
  };

  const title =
    (editObj ? 'Edit ' : '') +
    (template ? `Template: ${template.nama}` : isU ? 'Transaksi Umum' : kind === 'h' ? 'Transaksi Hutang' : 'Transaksi Piutang');

  const sd = isU ? null : sideOf();
  const allowedAccounts = S.akun
    .filter((a) => isAccountAllowedForUser(a, activeUser))
    .sort(byKode);

  return (
    <div data-lenis-prevent>
      <div className="flex justify-between items-center gap-2 mb-3">
        <div>
          <h2 className="text-[18px] font-bold m-0">{title}</h2>
          <div className="text-[12.5px]" style={{ color: 'var(--mut)' }}>
            Pencatat: <b style={{ color: 'var(--acc)' }}>{uName(S, activeUser)}</b>
            {template ? ' · Akun sudah terisi dari template, tinggal isi nominal' : ''}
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

      {quickNote && (
        <div
          className="rounded-2xl border p-3 mb-3 text-[12.5px]"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--gold)' }}
        >
          <div className="font-bold" style={{ color: 'var(--acc)' }}>
            Dari catatan sementara ({uName(S, quickNote.user)}): {quickNote.ket} ·{' '}
            <span className="font-num">{rp(quickNote.nominal)}</span>
          </div>
          <div className="mt-0.5" style={{ color: 'var(--mut)' }}>
            {template
              ? 'Akun & nominal sudah terisi. Periksa lalu tekan Simpan — catatan otomatis dihapus setelah disimpan.'
              : 'Nominal & keterangan sudah terisi. Pilih akun Debit dan Kredit lalu tekan Simpan.'}
          </div>
        </div>
      )}

      {/* 2 Sheet Switcher: Hutang | Piutang */}
      {!isU && !editObj && (
        <div
          className="grid grid-cols-2 gap-1.5 mb-3 p-1 rounded-2xl border"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
        >
          {(
            [
              ['h', 'Hutang'],
              ['p', 'Piutang'],
            ] as const
          ).map(([val, label]) => {
            const active = kind === val;
            return (
              <button
                key={val}
                type="button"
                onClick={() => handleKindSwitch(val)}
                className="rounded-xl py-2.5 text-[14px] cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? 'var(--hero)' : 'transparent',
                  color: active ? 'var(--gold)' : 'var(--ink)',
                  fontWeight: active ? 800 : 600,
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {!isU && !hpAccs.length && (
        <div
          className="rounded-2xl border p-3 mb-3 text-[13px] font-bold"
          style={{
            backgroundColor: 'var(--card)',
            borderColor: 'var(--out)',
            color: 'var(--out)',
          }}
        >
          Belum ada akun {kind === 'h' ? 'hutang' : 'piutang'} di Kriteria Akun untuk{' '}
          {uName(S, activeUser)}.
        </div>
      )}

      {/* Main metadata card - NO redundant user selector! */}
      <div
        className="rounded-3xl border p-4 mb-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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

          {isU ? (
            <div>
              <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
                No. bukti (opsional)
              </label>
              <input
                value={refNo}
                onChange={(e) => setRefNo(e.target.value)}
                className="w-full rounded-xl border px-3 py-2 text-[14px]"
                style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
              />
            </div>
          ) : m === 'b' ? (
            <div>
              <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
                Nomor transaksi
              </label>
              <input
                readOnly
                value={noAuto}
                className="w-full rounded-xl border px-3 py-2 text-[14px] font-bold font-num"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}
              />
            </div>
          ) : null}
        </div>

        {!isU && (
          <>
            <div className="flex gap-2 mt-3">
              {(
                [
                  ['b', 'Pemberian'],
                  ['l', 'Pelunasan'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => handleModeSwitch(val)}
                  className="rounded-full border px-4 py-1.5 text-[13px] cursor-pointer"
                  style={{
                    backgroundColor: m === val ? 'var(--bg)' : 'var(--card)',
                    borderColor: m === val ? 'var(--gold)' : 'var(--line)',
                    fontWeight: m === val ? 700 : 500,
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            <label className="block text-[12.5px] mt-3 mb-1.5" style={{ color: 'var(--mut)' }}>
              Nama ({uName(S, activeUser)} / Gabungan)
            </label>
            {(() => {
              const allowedOrang = S.orang.filter(
                (o) => isOrangAllowedForUser(o, activeUser) || o.id === orang
              );
              return allowedOrang.length ? (
                <div className="flex flex-wrap gap-2">
                  {allowedOrang.map((o) => {
                    const active = orang === o.id;
                    return (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => {
                          setOrang(o.id);
                          setNos([]);
                          setLockedHpAcc(false);
                        }}
                        className="inline-flex items-center gap-2 rounded-full border pr-3.5 pl-1.5 py-1 text-[13px] cursor-pointer"
                        style={{
                          backgroundColor: active ? 'var(--bg)' : 'var(--card)',
                          borderColor: active ? 'var(--gold)' : 'var(--line)',
                          fontWeight: active ? 700 : 500,
                        }}
                      >
                        <span
                          className="w-6 h-6 rounded-full grid place-items-center text-[11.5px] font-bold"
                          style={{
                            backgroundColor: 'var(--hero)',
                            color: 'var(--gold)',
                          }}
                        >
                          {o.nama.charAt(0).toUpperCase()}
                        </span>
                        <span>{o.nama}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="text-[13px] font-bold" style={{ color: 'var(--out)' }}>
                  Belum ada nama untuk {uName(S, activeUser)}. Tambahkan di Daftar Nama Hutang Piutang.
                </div>
              );
            })()}
          </>
        )}

        <label className="block text-[12.5px] mt-3 mb-1" style={{ color: 'var(--mut)' }}>
          Keterangan
        </label>
        <input
          value={ket}
          onChange={(e) => setKet(e.target.value)}
          placeholder="Misal: Jual barang / bayar hutang / gajian"
          className="w-full rounded-xl border px-3 py-2 text-[14px]"
          style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
        />
      </div>

      {/* Entry Data Rows (or Simplified Pelunasan Card) */}
      {isPelunasan ? (
        <div
          className="rounded-3xl border p-4 mb-3 space-y-3"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
        >
          <div className="flex justify-between items-center gap-2 flex-wrap">
            <div>
              <h3 className="text-[16px] font-bold m-0">
                Pelunasan {kind === 'h' ? 'Hutang' : 'Piutang'}
              </h3>
              <div className="text-[12px]" style={{ color: 'var(--mut)' }}>
                {kind === 'h'
                  ? 'Pilih nomor transaksi & akun kas/bank yang membayar'
                  : 'Pilih nomor transaksi & akun kas/bank yang menerima'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!orang) {
                  setErr('Pilih nama orang/pihak terlebih dahulu.');
                  return;
                }
                setTempNos(nos);
                setShowPelunasanPicker(true);
              }}
              className="rounded-xl px-3.5 py-2 text-[12.5px] font-bold cursor-pointer"
              style={{ backgroundColor: 'var(--hero)', color: 'var(--gold)' }}
            >
              Pilih No. Transaksi ({nos.length})
            </button>
          </div>

          {orang ? (
            <div
              className="rounded-2xl border p-3 space-y-2"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}
            >
              {selectedOuts.length > 0 ? (
                <>
                  <div className="text-[12px] font-bold" style={{ color: 'var(--mut)' }}>
                    No. Transaksi Dipilih &amp; Sisa Saldo
                  </div>
                  <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
                    {selectedOuts.map((item) => (
                      <div
                        key={item.inv}
                        className="py-1.5 first:pt-0 last:pb-0 flex justify-between items-center gap-2 text-[13px]"
                        style={{ borderColor: 'var(--line)' }}
                      >
                        <div className="min-w-0">
                          <span className="font-bold font-num">No. {item.inv}</span>
                          <span className="text-[12px]" style={{ color: 'var(--mut)' }}>
                            {' '}
                            · {tgl(item.tgl)}
                            {item.ket ? ` · ${item.ket}` : ''}
                          </span>
                        </div>
                        <span
                          className="font-num font-bold shrink-0 tabular-nums"
                          style={{ color: kind === 'h' ? 'var(--out)' : 'var(--in)' }}
                        >
                          {rp(item.saldo)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div
                    className="pt-2 border-t flex justify-between items-center text-[13px]"
                    style={{ borderColor: 'var(--line)' }}
                  >
                    <span style={{ color: 'var(--mut)' }}>
                      Total Sisa {kind === 'h' ? 'Hutang' : 'Piutang'} Dipilih
                    </span>
                    <b
                      className="font-num text-[14.5px] tabular-nums"
                      style={{ color: kind === 'h' ? 'var(--out)' : 'var(--in)' }}
                    >
                      {rp(selectedSaldo)}
                    </b>
                  </div>
                </>
              ) : (
                <div className="flex justify-between items-center gap-2 flex-wrap text-[12.5px]">
                  <span style={{ color: 'var(--mut)' }}>
                    {outs.length
                      ? `Belum ada no. transaksi dipilih (${outs.length} transaksi belum lunas)`
                      : `Tidak ada ${kind === 'h' ? 'hutang' : 'piutang'} belum lunas untuk nama ini`}
                  </span>
                  {outs.length > 0 && (
                    <span className="font-num font-bold" style={{ color: 'var(--acc)' }}>
                      Total Sisa: {rp(totalOrangSaldo)}
                    </span>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div
              className="rounded-2xl border p-3 text-[12.5px]"
              style={{
                backgroundColor: 'var(--bg)',
                borderColor: 'var(--line)',
                color: 'var(--mut)',
              }}
            >
              Pilih <b>Nama</b> terlebih dahulu untuk memilih nomor transaksi yang akan dilunasi.
            </div>
          )}

          {/* Simple Akun Pelunasan Rows (No HP account shown, no Debit/Kredit columns!) */}
          <div className="space-y-2.5">
            <div className="text-[12.5px] font-bold" style={{ color: 'var(--mut)' }}>
              Akun Pelunasan
            </div>
            {rows.map((r, i) => {
              if (r.hp) return null;
              const q = r.v.toLowerCase().trim();
              const isExactMatch = allowedAccounts.some((a) => lbl(a) === r.v);
              const matches = allowedAccounts
                .filter((a) => !q || lbl(a).toLowerCase().includes(q))
                .slice(0, 6);
              const payVal = kind === 'h' ? r.k : r.d;
              const payRowCount = pelunasanRows.length;

              return (
                <div
                  key={i}
                  className="rounded-2xl border p-3 space-y-2"
                  style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}
                >
                  <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] gap-2 items-center">
                    <input
                      value={r.v}
                      onFocus={() => setOpenSgIdx(i)}
                      onChange={(e) => {
                        const v = e.target.value;
                        setRows((prev) =>
                          prev.map((row, idx) => (idx === i ? { ...row, v } : row))
                        );
                        setOpenSgIdx(i);
                      }}
                      placeholder="Pilih akun kas / bank pelunasan"
                      className="w-full rounded-xl border px-3 py-2 text-[13.5px]"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor: 'var(--line)',
                      }}
                    />
                    <NumericInput
                      placeholder="Nominal pelunasan"
                      value={payVal}
                      onChangeDigits={(val) =>
                        setRows((prev) =>
                          prev.map((row, idx) =>
                            idx === i
                              ? {
                                  ...row,
                                  d: kind === 'p' ? val : '',
                                  k: kind === 'h' ? val : '',
                                }
                              : row
                          )
                        )
                      }
                      className="!py-2 !px-3 !text-[13.5px]"
                    />
                    {payRowCount > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setRows((prev) => prev.filter((_, idx) => idx !== i))
                        }
                        aria-label="Hapus akun pelunasan"
                        className="px-2 py-2 text-sm font-bold cursor-pointer"
                        style={{ color: 'var(--out)' }}
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  {openSgIdx === i && !isExactMatch && (
                    <div
                      className="rounded-xl border overflow-hidden"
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
                                prev.map((row, idx) =>
                                  idx === i ? { ...row, v: lbl(a) } : row
                                )
                              );
                              setOpenSgIdx(null);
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
                          Akun tidak ditemukan untuk {uName(S, activeUser)} / Gabungan.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {kind === 'h' && (
              <div
                className="rounded-2xl border p-3 space-y-2"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}
              >
                <div className="flex justify-between items-center gap-2 flex-wrap">
                  <div className="text-[12.5px] font-bold" style={{ color: 'var(--mut)' }}>
                    Biaya Admin / Transfer (opsional)
                  </div>
                  {feeAmt > 0 && (
                    <span className="text-[11.5px] font-num font-bold" style={{ color: 'var(--out)' }}>
                      +{rp(feeAmt)}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-2 items-center">
                  <NumericInput
                    placeholder="Nominal biaya (0)"
                    value={feeDigits}
                    onChangeDigits={(val) => {
                      setFeeDigits(val);
                      if (parseDigits(val) > 0 && !feeAccId && bebanAccs.length > 0) {
                        const suggested =
                          bebanAccs.find((a) =>
                            /admin|transfer|tf|bank|biaya/i.test(a.nama)
                          ) || bebanAccs[0];
                        setFeeAccId(String(suggested.id));
                      }
                    }}
                    className="!py-2 !px-3 !text-[13.5px]"
                  />
                  <select
                    value={feeAccId}
                    onChange={(e) => setFeeAccId(e.target.value)}
                    disabled={feeAmt === 0 && !feeAccId}
                    className="w-full rounded-xl border px-3 py-2 text-[13.5px]"
                    style={{
                      backgroundColor:
                        feeAmt === 0 && !feeAccId ? 'var(--bg)' : 'var(--card)',
                      borderColor:
                        feeAmt > 0 && !feeAccId ? 'var(--out)' : 'var(--line)',
                      color: 'var(--ink)',
                    }}
                  >
                    <option value="">
                      {bebanAccs.length
                        ? '— Pilih akun beban —'
                        : '— Belum ada akun beban —'}
                    </option>
                    {bebanAccs.map((a) => (
                      <option key={a.id} value={String(a.id)}>
                        [{a.kode}] {a.nama} · {pemilikLabel(S, a.pemilik)}
                      </option>
                    ))}
                  </select>
                </div>
                {feeAmt > 0 && !bebanAccs.length && (
                  <div className="text-[11.5px] font-bold" style={{ color: 'var(--out)' }}>
                    Tambahkan akun jenis Beban terlebih dahulu untuk mencatat biaya admin/transfer.
                  </div>
                )}
                {feeAmt > 0 && totalPelunasan > 0 && (
                  <div className="text-[11.5px]" style={{ color: 'var(--mut)' }}>
                    Total keluar dari{' '}
                    <b style={{ color: 'var(--ink)' }}>
                      {firstPayAcc ? firstPayAcc.nama : 'akun pelunasan pertama'}
                    </b>
                    :{' '}
                    <b className="font-num tabular-nums" style={{ color: 'var(--ink)' }}>
                      {rp(totalKeluar)}
                    </b>{' '}
                    ({rp(totalPelunasan)} + {rp(feeAmt)})
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-between items-center gap-2 flex-wrap pt-1">
              <button
                type="button"
                onClick={() =>
                  setRows((prev) => [...prev, { v: '', d: '', k: '' }])
                }
                className="rounded-full border px-3 py-1.5 text-[12px] font-bold cursor-pointer"
                style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
              >
                + Tambah akun pelunasan
              </button>

              <div className="text-right text-[12.5px]">
                <div>
                  <span style={{ color: 'var(--mut)' }}>Total Pelunasan: </span>
                  <b className="font-num text-[14px] tabular-nums">
                    {rp(totalPelunasan)}
                  </b>
                </div>
                {feeAmt > 0 && (
                  <>
                    <div className="text-[12px]" style={{ color: 'var(--mut)' }}>
                      Biaya Admin / TF:{' '}
                      <span className="font-num tabular-nums">{rp(feeAmt)}</span>
                    </div>
                    <div className="text-[12.5px]">
                      <span style={{ color: 'var(--mut)' }}>Total Keluar: </span>
                      <b className="font-num text-[14px] tabular-nums" style={{ color: 'var(--out)' }}>
                        {rp(totalKeluar)}
                      </b>
                    </div>
                  </>
                )}
                {nos.length > 0 && totalPelunasan > 0 && (
                  <div
                    className="text-[11.5px] font-bold font-num"
                    style={{
                      color:
                        r2(totalPelunasan) > r2(selectedSaldo)
                          ? 'var(--out)'
                          : r2(selectedSaldo - totalPelunasan) === 0
                            ? 'var(--in)'
                            : 'var(--mut)',
                    }}
                  >
                    {r2(totalPelunasan) > r2(selectedSaldo)
                      ? `Melebihi sisa saldo (maks. ${rp(selectedSaldo)})`
                      : r2(selectedSaldo - totalPelunasan) === 0
                        ? 'Lunas penuh'
                        : `Sisa setelah bayar: ${rp(selectedSaldo - totalPelunasan)}`}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div
          className="rounded-3xl border p-4 mb-3"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
        >
          <div className="flex justify-between items-center gap-2 mb-2.5 flex-wrap">
            <h3 className="text-[16px] font-bold m-0">Entri data</h3>
          </div>

          <div
            className="grid grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)_minmax(0,1fr)_26px] gap-1.5 text-[12px] pb-1"
            style={{ color: 'var(--mut)' }}
          >
            <span>Nama akun</span>
            <span className="text-right">Debit</span>
            <span className="text-right">Kredit</span>
            <span />
          </div>

          <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
            {rows.map((r, i) => {
              if (r.hp) {
                const hpQuery = r.v.toLowerCase().trim();
                const hpMatches = hpAccs
                  .filter((a) => !hpQuery || lbl(a).toLowerCase().includes(hpQuery))
                  .slice(0, 6);
                return (
                  <div
                    key={i}
                    className="py-2"
                    style={{ borderColor: 'var(--line)' }}
                  >
                    <div className="grid grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)_minmax(0,1fr)_26px] gap-1.5 items-center">
                      <input
                        readOnly={lockedHpAcc}
                        value={r.v}
                        onFocus={() => !lockedHpAcc && setOpenSgIdx('hp')}
                        onChange={(e) => {
                          const v = e.target.value;
                          setHpAcc(null);
                          setRows((prev) =>
                            prev.map((row, idx) =>
                              idx === i ? { ...row, v } : row
                            )
                          );
                          setOpenSgIdx('hp');
                        }}
                        placeholder={`Cari akun ${kind === 'h' ? 'hutang' : 'piutang'}`}
                        className="w-full rounded-xl border px-2 py-2 text-[13px] font-bold"
                        style={{
                          backgroundColor: lockedHpAcc ? 'var(--bg)' : 'var(--inp)',
                          borderColor: 'var(--line)',
                        }}
                      />
                      <NumericInput
                        disabled={sd !== 'd'}
                        placeholder={sd === 'd' ? 'Debit' : '—'}
                        value={sd === 'd' ? r.d : ''}
                        onChangeDigits={(d) =>
                          setRows((prev) =>
                            prev.map((row, idx) => (idx === i ? { ...row, d } : row))
                          )
                        }
                        className="!py-2 !px-2 !text-[13px]"
                      />
                      <NumericInput
                        disabled={sd !== 'k'}
                        placeholder={sd === 'k' ? 'Kredit' : '—'}
                        value={sd === 'k' ? r.k : ''}
                        onChangeDigits={(k) =>
                          setRows((prev) =>
                            prev.map((row, idx) => (idx === i ? { ...row, k } : row))
                          )
                        }
                        className="!py-2 !px-2 !text-[13px]"
                      />
                      <span />
                    </div>
                    {lockedHpAcc ? (
                      <div className="text-[11.5px] mt-1" style={{ color: 'var(--mut)' }}>
                        Akun dikunci sesuai pemberian ({r.v})
                      </div>
                    ) : (
                      openSgIdx === 'hp' && (
                        <div
                          className="mt-1 rounded-xl border overflow-hidden"
                          style={{
                            backgroundColor: 'var(--card)',
                            borderColor: 'var(--line)',
                          }}
                        >
                          {hpMatches.length ? (
                            hpMatches.map((a) => (
                              <button
                                key={a.id}
                                type="button"
                                onClick={() => {
                                  setHpAcc(a.id);
                                  setRows((prev) =>
                                    prev.map((row, idx) =>
                                      idx === i ? { ...row, v: lbl(a) } : row
                                    )
                                  );
                                  setOpenSgIdx(null);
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
                              Tidak ada akun kriteria yang cocok.
                            </div>
                          )}
                        </div>
                      )
                    )}
                  </div>
                );
              }

              const q = r.v.toLowerCase().trim();
              const isExactMatch = allowedAccounts.some((a) => lbl(a) === r.v);
              const matches = allowedAccounts
                .filter((a) => !q || lbl(a).toLowerCase().includes(q))
                .slice(0, 6);

              return (
                <div
                  key={i}
                  className="py-2"
                  style={{ borderColor: 'var(--line)' }}
                >
                  <div className="grid grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)_minmax(0,1fr)_26px] gap-1.5 items-center">
                    <input
                      value={r.v}
                      onFocus={() => setOpenSgIdx(i)}
                      onChange={(e) => {
                        const v = e.target.value;
                        setRows((prev) =>
                          prev.map((row, idx) =>
                            idx === i ? { ...row, v } : row
                          )
                        );
                        setOpenSgIdx(i);
                      }}
                      placeholder="Kode / nama akun"
                      className="w-full rounded-xl border px-2 py-2 text-[13px]"
                      style={{
                        backgroundColor: 'var(--inp)',
                        borderColor: 'var(--line)',
                      }}
                    />
                    <NumericInput
                      placeholder={r.tplSide === 'd' ? 'Isi Debit' : 'Debit'}
                      value={r.d}
                      disabled={r.tplSide === 'k'}
                      autoFocus={Boolean(template && i === 0 && r.tplSide === 'd')}
                      onChangeDigits={(d) =>
                        setRows((prev) =>
                          prev.map((row, idx) => (idx === i ? { ...row, d } : row))
                        )
                      }
                      className={`!py-2 !px-2 !text-[13px] ${
                        r.tplSide === 'd' ? '!border-[var(--in)]' : ''
                      }`}
                    />
                    <NumericInput
                      placeholder={r.tplSide === 'k' ? 'Isi Kredit' : 'Kredit'}
                      value={r.k}
                      disabled={r.tplSide === 'd'}
                      autoFocus={Boolean(template && i === 0 && r.tplSide === 'k')}
                      onChangeDigits={(k) =>
                        setRows((prev) =>
                          prev.map((row, idx) => (idx === i ? { ...row, k } : row))
                        )
                      }
                      className={`!py-2 !px-2 !text-[13px] ${
                        r.tplSide === 'k' ? '!border-[var(--out)]' : ''
                      }`}
                    />
                    {rows.length > 2 ? (
                      <button
                        type="button"
                        onClick={() =>
                          setRows((prev) => prev.filter((_, idx) => idx !== i))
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

                  {openSgIdx === i && !isExactMatch && (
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
                                prev.map((row, idx) =>
                                  idx === i ? { ...row, v: lbl(a) } : row
                                )
                              );
                              setOpenSgIdx(null);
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
                          Akun tidak ditemukan untuk {uName(S, activeUser)} / Gabungan.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)_minmax(0,1fr)_26px] gap-1.5 mt-2.5 items-start">
            <div>
              <button
                type="button"
                onClick={() =>
                  setRows((prev) => [...prev, { v: '', d: '', k: '' }])
                }
                className="rounded-full border px-3 py-1.5 text-[12px] font-bold cursor-pointer"
                style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
              >
                Tambah data akun
              </button>
            </div>
            <div className="text-right">
              <b className="font-num text-[13px] block">{fmt(totalD)}</b>
              {selisih < 0 && (
                <div className="text-[11.5px] font-bold font-num" style={{ color: 'var(--out)' }}>
                  Kurang {fmt(-selisih)}
                </div>
              )}
            </div>
            <div className="text-right">
              <b className="font-num text-[13px] block">{fmt(totalK)}</b>
              {selisih > 0 && (
                <div className="text-[11.5px] font-bold font-num" style={{ color: 'var(--out)' }}>
                  Kurang {fmt(selisih)}
                </div>
              )}
            </div>
            <span />
          </div>
        </div>
      )}

      {err && (
        <div className="text-[13px] font-bold mb-2" style={{ color: 'var(--out)' }}>
          {err}
        </div>
      )}

      <motion.button
        whileTap={{ scale: 0.98 }}
        type="button"
        disabled={!canSave}
        onClick={handleSave}
        className="w-full rounded-full py-3 font-bold text-[15px] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        style={{ backgroundColor: 'var(--acc)', color: 'var(--onacc)' }}
      >
        Simpan
      </motion.button>

      {/* Pelunasan Picker Overlay */}
      {showPelunasanPicker && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(8,16,34,0.6)' }}
        >
          <div
            className="w-full max-w-[400px] rounded-2xl p-5 border-t-4 shadow-2xl"
            style={{
              backgroundColor: 'var(--card)',
              borderTopColor: 'var(--gold)',
            }}
          >
            <div className="flex justify-between items-center mb-2">
              <h3 className="text-[16px] font-bold m-0">
                Daftar {kind === 'h' ? 'Hutang' : 'Piutang'}
              </h3>
              <button
                type="button"
                onClick={() => setShowPelunasanPicker(false)}
                className="rounded-full border px-3 py-1 text-[12px] font-bold cursor-pointer"
                style={{ borderColor: 'var(--line)' }}
              >
                Tutup
              </button>
            </div>
            <div className="text-[12.5px] mb-2.5" style={{ color: 'var(--mut)' }}>
              Klik baris untuk memilih nomor bukti yang dilunasi:
            </div>
            <div
              className="max-h-[260px] overflow-auto rounded-xl border"
              style={{ borderColor: 'var(--line)' }}
            >
              {outs.length ? (
                outs.map((item) => {
                  const on = tempNos.includes(item.inv);
                  return (
                    <button
                      key={item.inv}
                      type="button"
                      onClick={() =>
                        setTempNos((prev) =>
                          prev.includes(item.inv)
                            ? prev.filter((x) => x !== item.inv)
                            : [...prev, item.inv]
                        )
                      }
                      className="w-full flex justify-between items-center gap-2 px-3 py-2.5 text-left border-b last:border-b-0 cursor-pointer"
                      style={{
                        borderColor: 'var(--line)',
                        backgroundColor: on ? 'var(--bg)' : 'transparent',
                      }}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[13.5px]">
                          <b>No. {item.inv}</b>{' '}
                          <span style={{ color: 'var(--mut)' }}>
                            · {tgl(item.tgl)}
                          </span>
                        </div>
                        <div
                          className="text-[12px] truncate"
                          style={{ color: 'var(--mut)' }}
                        >
                          {item.ket || '(tanpa keterangan)'}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div
                          className="font-num font-bold text-[13.5px]"
                          style={{
                            color: kind === 'h' ? 'var(--out)' : 'var(--in)',
                          }}
                        >
                          {rp(item.saldo)}
                        </div>
                        <div
                          className="text-[11px]"
                          style={{ color: 'var(--mut)' }}
                        >
                          {on ? '✓ Dipilih' : 'Pilih'}
                        </div>
                      </div>
                    </button>
                  );
                })
              ) : (
                <div className="p-4 text-[13px]" style={{ color: 'var(--mut)' }}>
                  Tidak ada daftar belum lunas untuk nama ini.
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={applyPelunasan}
              className="w-full mt-3 rounded-full py-2.5 font-bold text-[14px] cursor-pointer"
              style={{ backgroundColor: 'var(--acc)', color: 'var(--onacc)' }}
            >
              Terapkan Pilihan
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
