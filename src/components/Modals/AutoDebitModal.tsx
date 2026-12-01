import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  CalendarClock,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash2,
  Zap,
} from 'lucide-react';
import type {
  AutoDebitFreq,
  AutoDebitRule,
  FinanceState,
  TrxRow,
  UserKey,
} from '../../types/finance';
import {
  byKode,
  fmt,
  formatAutoDebitScheduleLabel,
  getAkun,
  getAutoDebitFreq,
  getScheduledDateForMonth,
  getWeekdayOfIso,
  isAccountAllowedForUser,
  lbl,
  parseDigits,
  pemilikLabel,
  rp,
  tgl,
  today,
  uName,
  WEEKDAY_NAMES,
} from '../../utils/accounting';
import { NumericInput } from '../Animations';

interface AutoDebitModalProps {
  S: FinanceState;
  activeUser: UserKey;
  onSaveRule: (
    rule: Omit<AutoDebitRule, 'id'> & { id?: number },
    postImmediately?: boolean
  ) => void;
  onDeleteRule: (id: number) => void;
  onToggleActive: (id: number) => void;
  onRunNow: (id: number) => void;
  onClose: () => void;
}

interface RowDraft {
  v: string;
  d: string;
  k: string;
}

const WEEKDAY_OPTIONS: Array<{ value: number; short: string; full: string }> = [
  { value: 1, short: 'Sen', full: 'Senin' },
  { value: 2, short: 'Sel', full: 'Selasa' },
  { value: 3, short: 'Rab', full: 'Rabu' },
  { value: 4, short: 'Kam', full: 'Kamis' },
  { value: 5, short: 'Jum', full: 'Jumat' },
  { value: 6, short: 'Sab', full: 'Sabtu' },
  { value: 0, short: 'Min', full: 'Minggu' },
];

export const AutoDebitModal: React.FC<AutoDebitModalProps> = ({
  S,
  activeUser,
  onSaveRule,
  onDeleteRule,
  onToggleActive,
  onRunNow,
  onClose,
}) => {
  const [editing, setEditing] = useState(false);
  const [editId, setEditId] = useState<number | undefined>(undefined);
  const [nama, setNama] = useState('');
  const [freq, setFreq] = useState<AutoDebitFreq>('monthly');
  const [day, setDay] = useState<string>('1');
  const [weekday, setWeekday] = useState<number>(1);
  const [ruleUser, setRuleUser] = useState<UserKey>(activeUser);
  const [ket, setKet] = useState('');
  const [active, setActive] = useState(true);
  const [startDate, setStartDate] = useState<string | undefined>(undefined);
  const [lastPostedDate, setLastPostedDate] = useState<string | undefined>(undefined);
  const [lastPostedMonth, setLastPostedMonth] = useState<string | undefined>(undefined);
  const [postNowChecked, setPostNowChecked] = useState(true);
  const [rows, setRows] = useState<RowDraft[]>([
    { v: '', d: '', k: '' },
    { v: '', d: '', k: '' },
  ]);
  const [openSgIdx, setOpenSgIdx] = useState<number | null>(null);
  const [err, setErr] = useState('');

  const todayStr = today();
  const currYM = todayStr.slice(0, 7);
  const [currY, currM] = currYM.split('-').map(Number);
  const todayWeekday = getWeekdayOfIso(todayStr);

  const allowedAccounts = useMemo(
    () =>
      S.akun
        .filter((a) => isAccountAllowedForUser(a, ruleUser))
        .sort(byKode),
    [S.akun, ruleUser]
  );

  const startCreate = () => {
    setEditId(undefined);
    setNama('');
    setFreq('monthly');
    setDay(String(Number(todayStr.slice(8, 10)) || 1));
    setWeekday(todayWeekday);
    setRuleUser(activeUser);
    setKet('');
    setActive(true);
    setStartDate(undefined);
    setLastPostedDate(undefined);
    setLastPostedMonth(undefined);
    setPostNowChecked(true);
    setRows([
      { v: '', d: '', k: '' },
      { v: '', d: '', k: '' },
    ]);
    setOpenSgIdx(null);
    setErr('');
    setEditing(true);
  };

  const startEdit = (rule: AutoDebitRule) => {
    setEditId(rule.id);
    setNama(rule.nama);
    setFreq(getAutoDebitFreq(rule));
    setDay(String(rule.day));
    setWeekday(
      typeof rule.weekday === 'number' && rule.weekday >= 0 && rule.weekday <= 6
        ? rule.weekday
        : 1
    );
    setRuleUser(rule.user || activeUser);
    setKet(rule.ket || '');
    setActive(rule.active !== false);
    setStartDate(rule.startDate);
    setLastPostedDate(rule.lastPostedDate);
    setLastPostedMonth(rule.lastPostedMonth);
    setPostNowChecked(false);
    setRows(
      rule.rows.length >= 2
        ? rule.rows.map((r) => {
            const a = getAkun(S, r.a);
            return {
              v: a ? lbl(a) : '',
              d: r.d ? String(Math.round(r.d)) : '',
              k: r.k ? String(Math.round(r.k)) : '',
            };
          })
        : [
            { v: '', d: '', k: '' },
            { v: '', d: '', k: '' },
          ]
    );
    setOpenSgIdx(null);
    setErr('');
    setEditing(true);
  };

  const totalD = rows.reduce((s, r) => s + parseDigits(r.d), 0);
  const totalK = rows.reduce((s, r) => s + parseDigits(r.k), 0);
  const selisih = Math.round((totalD - totalK) * 100) / 100;
  const parsedDay = Math.min(31, Math.max(1, parseInt(day, 10) || 1));
  const scheduledThisMonth = getScheduledDateForMonth(currY, currM, parsedDay);

  const isDueNow = useMemo(() => {
    if (!active) return false;
    if (freq === 'daily') {
      return lastPostedDate !== todayStr;
    }
    if (freq === 'weekly') {
      return todayWeekday === weekday && lastPostedDate !== todayStr;
    }
    const alreadyThisMonth =
      lastPostedMonth === currYM ||
      (lastPostedDate ? lastPostedDate.slice(0, 7) === currYM : false);
    return !alreadyThisMonth && scheduledThisMonth <= todayStr;
  }, [
    active,
    freq,
    weekday,
    todayWeekday,
    lastPostedDate,
    lastPostedMonth,
    todayStr,
    currYM,
    scheduledThisMonth,
  ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    const cleanName = nama.trim();
    if (!cleanName) {
      setErr('Nama auto debit wajib diisi.');
      return;
    }

    const parsedRows: TrxRow[] = [];
    for (const r of rows) {
      const d = parseDigits(r.d);
      const k = parseDigits(r.k);
      if (!r.v && !d && !k) continue;
      const a = S.akun.find(
        (x) => lbl(x) === r.v && isAccountAllowedForUser(x, ruleUser)
      );
      if (!a) {
        setErr(`Pilih akun yang sesuai untuk ${uName(S, ruleUser)} atau Gabungan.`);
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
    const sumD = parsedRows.reduce((s, r) => s + r.d, 0);
    const sumK = parsedRows.reduce((s, r) => s + r.k, 0);
    if (sumD <= 0 || Math.round((sumD - sumK) * 100) !== 0) {
      setErr('Total Debit dan Kredit harus sama dan lebih dari 0.');
      return;
    }

    onSaveRule(
      {
        id: editId,
        nama: cleanName,
        freq,
        day: parsedDay,
        weekday,
        user: ruleUser,
        ket: ket.trim(),
        rows: parsedRows,
        active,
        startDate,
        lastPostedDate,
        lastPostedMonth,
      },
      isDueNow && postNowChecked
    );
    setEditing(false);
  };

  return (
    <div data-lenis-prevent>
      <div className="flex justify-between items-center gap-2 mb-3">
        <div>
          <h2 className="font-display text-[19px] font-bold m-0">
            {editing
              ? editId
                ? 'Edit Auto Debit'
                : 'Buat Auto Debit Baru'
              : 'Auto Debit Otomatis'}
          </h2>
          <div className="text-[12.5px]" style={{ color: 'var(--mut)' }}>
            {editing
              ? 'Atur nama, jadwal harian/mingguan/bulanan, akun jurnal, dan nominalnya.'
              : 'Jurnal otomatis dicatat sesuai jadwal harian (bunga harian), mingguan, atau bulanan.'}
          </div>
        </div>
        <button
          type="button"
          onClick={editing ? () => setEditing(false) : onClose}
          className="rounded-xl border px-3.5 min-h-[40px] text-[12.5px] font-bold cursor-pointer inline-flex items-center gap-1.5"
          style={{ borderColor: 'var(--line)', color: 'var(--acc)', backgroundColor: 'var(--card)' }}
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
          <motion.button
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={startCreate}
            className="w-full rounded-2xl py-3 px-4 mb-3 font-bold text-[14px] flex items-center justify-center gap-2 cursor-pointer min-h-[46px]"
            style={{ backgroundColor: 'var(--hero)', color: 'var(--gold)' }}
          >
            <CalendarClock size={18} />
            <span>+ Tambah Jadwal Auto Debit</span>
          </motion.button>

          {S.autoDebits.length ? (
            <div className="space-y-3">
              {S.autoDebits.map((rule) => {
                const totalRule = rule.rows.reduce((s, r) => s + r.d, 0);
                const ruleFreq = getAutoDebitFreq(rule);
                const postedToday = rule.lastPostedDate === todayStr;
                const postedThisMonth =
                  rule.lastPostedMonth === currYM ||
                  (rule.lastPostedDate ? rule.lastPostedDate.slice(0, 7) === currYM : false);
                const alreadyDoneCurrentCycle =
                  ruleFreq === 'monthly' ? postedThisMonth : postedToday;
                const statusText =
                  ruleFreq === 'daily'
                    ? postedToday
                      ? 'Hari ini tercatat'
                      : 'Menunggu jadwal harian'
                    : ruleFreq === 'weekly'
                      ? postedToday
                        ? 'Hari ini tercatat'
                        : `Menunggu hari ${WEEKDAY_NAMES[rule.weekday ?? 1]}`
                      : postedThisMonth
                        ? 'Bulan ini tercatat'
                        : 'Menunggu jadwal';

                return (
                  <div
                    key={rule.id}
                    className="atelier-card p-4"
                    style={{ opacity: rule.active ? 1 : 0.72 }}
                  >
                    <div className="flex justify-between items-start gap-2 mb-2">
                      <div className="min-w-0 flex-1">
                        <div className="font-display font-bold text-[16px] truncate">
                          {rule.nama}
                        </div>
                        <div className="text-[12px] mt-0.5" style={{ color: 'var(--mut)' }}>
                          {formatAutoDebitScheduleLabel(rule)} · {uName(S, rule.user)} ·{' '}
                          <span
                            className="font-bold"
                            style={{ color: rule.active ? 'var(--in)' : 'var(--out)' }}
                          >
                            {rule.active ? 'Aktif' : 'Dijeda'}
                          </span>
                          {rule.lastPostedDate
                            ? ` · Terakhir dicatat ${tgl(rule.lastPostedDate)}`
                            : rule.lastPostedMonth
                              ? ` · Terakhir dicatat ${rule.lastPostedMonth}`
                              : ' · Belum pernah dicatat'}
                        </div>
                        {rule.ket && (
                          <div className="text-[12.5px] mt-1" style={{ color: 'var(--mut)' }}>
                            Ket: {rule.ket}
                          </div>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <div
                          className="font-num font-bold text-[15px]"
                          style={{ color: 'var(--acc)' }}
                        >
                          {rp(totalRule)}
                        </div>
                        <div className="text-[11px]" style={{ color: 'var(--mut)' }}>
                          {statusText}
                        </div>
                      </div>
                    </div>

                    <div
                      className="rounded-xl border px-3 py-2 mb-3 space-y-1"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}
                    >
                      {rule.rows.map((r, idx) => {
                        const acc = getAkun(S, r.a);
                        const isDebit = r.d > 0;
                        return (
                          <div
                            key={idx}
                            className="flex justify-between items-center gap-2 text-[12.5px]"
                          >
                            <div className="min-w-0 truncate">
                              <span
                                className="font-bold mr-2"
                                style={{ color: isDebit ? 'var(--in)' : 'var(--out)' }}
                              >
                                {isDebit ? 'D' : 'K'}
                              </span>
                              <span>{acc ? lbl(acc) : '(akun dihapus)'}</span>
                            </div>
                            <span className="font-num font-semibold shrink-0">
                              {rp(isDebit ? r.d : r.k)}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap gap-2 justify-end">
                      <button
                        type="button"
                        onClick={() => onRunNow(rule.id)}
                        className="rounded-xl px-3 min-h-[40px] text-[12.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        style={{ backgroundColor: 'var(--acc)', color: 'var(--onacc)' }}
                      >
                        <Zap size={14} />
                        <span>{alreadyDoneCurrentCycle ? 'Catat Lagi' : 'Jalankan Sekarang'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleActive(rule.id)}
                        className="rounded-xl border px-3 min-h-[40px] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        style={{ borderColor: 'var(--line)', backgroundColor: 'var(--card)' }}
                      >
                        {rule.active ? <Pause size={14} /> : <Play size={14} />}
                        <span>{rule.active ? 'Jeda' : 'Aktifkan'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => startEdit(rule)}
                        className="rounded-xl border px-3 min-h-[40px] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
                      >
                        <Pencil size={14} />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteRule(rule.id)}
                        className="rounded-xl border px-3 min-h-[40px] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        style={{ borderColor: 'var(--line)', color: 'var(--out)' }}
                      >
                        <Trash2 size={14} />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="atelier-card p-5 text-center">
              <p className="text-[13.5px] m-0" style={{ color: 'var(--mut)' }}>
                Belum ada jadwal auto debit. Tambahkan jadwal seperti{' '}
                <b>Bunga Harian</b>, <b>Tabungan Mingguan</b>, <b>Cicilan</b>, atau <b>WiFi</b> agar transaksi rutin tercatat otomatis.
              </p>
            </div>
          )}
        </>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="atelier-card p-4 mb-3 space-y-3">
            <div>
              <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
                Nama Auto Debit
              </label>
              <input
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Contoh: Bunga Harian / Tabungan Senin / Cicilan"
                className="w-full rounded-xl border px-3 py-2 text-[14px]"
                style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
              />
            </div>

            <div>
              <label className="block text-[12.5px] mb-1.5" style={{ color: 'var(--mut)' }}>
                Frekuensi Jadwal
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['daily', 'Setiap Hari', 'Bunga harian'],
                    ['weekly', 'Mingguan', '1x seminggu'],
                    ['monthly', 'Bulanan', 'Tanggal tetap'],
                  ] as const
                ).map(([key, title, sub]) => {
                  const on = freq === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFreq(key)}
                      className="rounded-xl border py-2 px-2.5 text-center cursor-pointer transition-colors"
                      style={{
                        backgroundColor: on ? 'var(--hero)' : 'var(--card)',
                        borderColor: on ? 'var(--hero)' : 'var(--line)',
                        color: on ? 'var(--gold)' : 'var(--ink)',
                      }}
                    >
                      <div className="text-[13px] font-bold leading-tight">{title}</div>
                      <div
                        className="text-[10.5px] mt-0.5"
                        style={{ opacity: on ? 0.9 : 0.72 }}
                      >
                        {sub}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {freq === 'daily' && (
              <div
                className="rounded-xl border px-3 py-2.5 text-[12.5px]"
                style={{
                  backgroundColor: 'var(--bg)',
                  borderColor: 'var(--line)',
                  color: 'var(--mut)',
                }}
              >
                Otomatis dicatat <b>1 kali setiap hari</b> (termasuk bunga harian / setoran harian). Jika aplikasi tidak dibuka beberapa hari, hari yang terlewat akan otomatis dicatat sesuai tanggalnya saat aplikasi dibuka.
              </div>
            )}

            {freq === 'weekly' && (
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="text-[12.5px]" style={{ color: 'var(--mut)' }}>
                    Pilih Hari Setiap Minggu
                  </label>
                  <span className="text-[12px] font-bold" style={{ color: 'var(--acc)' }}>
                    Setiap hari {WEEKDAY_NAMES[weekday]}
                  </span>
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                  {WEEKDAY_OPTIONS.map((opt) => {
                    const on = weekday === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setWeekday(opt.value)}
                        className="rounded-xl border py-2 px-1 text-[12.5px] cursor-pointer min-h-[40px]"
                        style={{
                          backgroundColor: on ? 'var(--hero)' : 'var(--card)',
                          borderColor: on ? 'var(--hero)' : 'var(--line)',
                          color: on ? 'var(--gold)' : 'var(--ink)',
                          fontWeight: on ? 700 : 500,
                        }}
                      >
                        {opt.short}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {freq === 'monthly' && (
              <div>
                <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
                  Tanggal Auto Debit Tiap Bulan (1–31)
                </label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={day}
                  onChange={(e) => setDay(e.target.value)}
                  className="w-full rounded-xl border px-3 py-2 text-[14px] font-num font-bold"
                  style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
                  User Pencatat
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['A', 'B'] as const).map((u) => {
                    const on = ruleUser === u;
                    return (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setRuleUser(u)}
                        className="rounded-xl border py-2 px-3 text-[13px] cursor-pointer min-h-[42px]"
                        style={{
                          backgroundColor: on ? 'var(--hero)' : 'var(--card)',
                          borderColor: on ? 'var(--hero)' : 'var(--line)',
                          color: on ? 'var(--gold)' : 'var(--ink)',
                          fontWeight: on ? 700 : 500,
                        }}
                      >
                        {uName(S, u)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
                  Keterangan Tambahan (opsional)
                </label>
                <input
                  value={ket}
                  onChange={(e) => setKet(e.target.value)}
                  placeholder="Misal: Bunga harian / Tagihan rutin"
                  className="w-full rounded-xl border px-3 py-2 text-[14px]"
                  style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
                />
              </div>
            </div>
          </div>

          <div className="atelier-card p-4 mb-3">
            <div className="flex justify-between items-center gap-2 mb-2.5">
              <h3 className="text-[15.5px] font-bold m-0">Jurnal Akun &amp; Nominal</h3>
              <button
                type="button"
                onClick={() => setRows((prev) => [...prev, { v: '', d: '', k: '' }])}
                className="rounded-xl border px-3 py-1.5 text-[12px] font-bold cursor-pointer inline-flex items-center gap-1"
                style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
              >
                <Plus size={13} />
                <span>Tambah baris</span>
              </button>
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
                const q = r.v.toLowerCase().trim();
                const isExactMatch = allowedAccounts.some((a) => lbl(a) === r.v);
                const matches = allowedAccounts
                  .filter((a) => !q || lbl(a).toLowerCase().includes(q))
                  .slice(0, 6);

                return (
                  <div key={i} className="py-2" style={{ borderColor: 'var(--line)' }}>
                    <div className="grid grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)_minmax(0,1fr)_26px] gap-1.5 items-center">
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
                        placeholder="Kode / nama akun"
                        className="w-full rounded-xl border px-2 py-2 text-[13px]"
                        style={{
                          backgroundColor: 'var(--inp)',
                          borderColor: 'var(--line)',
                        }}
                      />
                      <NumericInput
                        placeholder="Debit"
                        value={r.d}
                        onChangeDigits={(d) =>
                          setRows((prev) =>
                            prev.map((row, idx) => (idx === i ? { ...row, d } : row))
                          )
                        }
                        className="!py-2 !px-2 !text-[13px]"
                      />
                      <NumericInput
                        placeholder="Kredit"
                        value={r.k}
                        onChangeDigits={(k) =>
                          setRows((prev) =>
                            prev.map((row, idx) => (idx === i ? { ...row, k } : row))
                          )
                        }
                        className="!py-2 !px-2 !text-[13px]"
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
                              <span className="text-[11.5px]" style={{ color: 'var(--mut)' }}>
                                {pemilikLabel(S, a.pemilik)}
                              </span>
                            </button>
                          ))
                        ) : (
                          <div className="px-3 py-2 text-[12px]" style={{ color: 'var(--mut)' }}>
                            Akun tidak ditemukan untuk {uName(S, ruleUser)} / Gabungan.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)_minmax(0,1fr)_26px] gap-1.5 mt-2.5 items-start">
              <div className="text-[11.5px]" style={{ color: 'var(--mut)' }}>
                {selisih === 0 && totalD > 0 ? (
                  <span className="font-bold" style={{ color: 'var(--in)' }}>
                    Seimbang ✓
                  </span>
                ) : (
                  'Debit dan kredit harus seimbang'
                )}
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

          {isDueNow && (
            <label
              className="flex items-start gap-2.5 rounded-2xl border p-3 mb-3 cursor-pointer text-[13px]"
              style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
            >
              <input
                type="checkbox"
                checked={postNowChecked}
                onChange={(e) => setPostNowChecked(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[var(--acc)]"
              />
              <span>
                {freq === 'daily' ? (
                  <>
                    Hari ini ({tgl(todayStr)}) belum dicatat.{' '}
                    <b>Langsung catat transaksi untuk hari ini sekarang?</b>
                  </>
                ) : freq === 'weekly' ? (
                  <>
                    Hari ini hari {WEEKDAY_NAMES[weekday]} ({tgl(todayStr)}).{' '}
                    <b>Langsung catat transaksi untuk hari ini sekarang?</b>
                  </>
                ) : (
                  <>
                    Tanggal {parsedDay} bulan ini ({currYM}) sudah terlewati/hari ini.{' '}
                    <b>Langsung catat transaksi untuk bulan ini sekarang?</b>
                  </>
                )}
              </span>
            </label>
          )}

          {err && (
            <div className="text-[13px] font-bold mb-2" style={{ color: 'var(--out)' }}>
              {err}
            </div>
          )}

          <motion.button
            whileTap={{ scale: 0.98 }}
            type="submit"
            disabled={!(totalD > 0 && selisih === 0)}
            className="w-full rounded-full py-3 font-bold text-[15px] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ backgroundColor: 'var(--acc)', color: 'var(--onacc)' }}
          >
            Simpan Auto Debit
          </motion.button>
        </form>
      )}
    </div>
  );
};
