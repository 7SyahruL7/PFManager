import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Eye, EyeOff, NotebookPen, Wallet } from 'lucide-react';
import type { QuickNote, UserKey } from '../types/finance';
import {
  authUsersGet,
  createInitialDualAuth,
  hasAuthConfigured,
  parseDigits,
  today,
  verifyDualLogin,
  type AuthUsersMap,
} from '../utils/accounting';
import { NumericInput } from './Animations';

interface LoginScreenProps {
  userNames: { A: string; B: string };
  pendingNotesCount?: number;
  authUsers?: AuthUsersMap | null;
  onAuthSaved?: (authUsers: AuthUsersMap) => void;
  onAddQuickNote: (note: Omit<QuickNote, 'id' | 'createdAt'>) => void;
  onSuccess: (user: UserKey) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  userNames,
  pendingNotesCount = 0,
  authUsers,
  onAuthSaved,
  onAddQuickNote,
  onSuccess,
}) => {
  const existingUsers = authUsers || authUsersGet();
  const configured = Boolean(existingUsers) || hasAuthConfigured();

  // Login form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  // First-time dual setup state
  const [uA, setUA] = useState('');
  const [pwA, setPwA] = useState('');
  const [uB, setUB] = useState('');
  const [pwB, setPwB] = useState('');

  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Quick Note ("Catat") modal state
  const [catOpen, setCatOpen] = useState(false);
  const [noteUser, setNoteUser] = useState<UserKey>('A');
  const [noteTgl, setNoteTgl] = useState<string>(() => today());
  const [noteKet, setNoteKet] = useState('');
  const [noteNominal, setNoteNominal] = useState('');
  const [noteErr, setNoteErr] = useState('');
  const [noteSavedMsg, setNoteSavedMsg] = useState('');

  const openCatat = () => {
    setNoteUser('A');
    setNoteTgl(today());
    setNoteKet('');
    setNoteNominal('');
    setNoteErr('');
    setCatOpen(true);
  };

  const handleSaveQuickNote = (e: React.FormEvent) => {
    e.preventDefault();
    setNoteErr('');
    const ketClean = noteKet.trim();
    const nom = parseDigits(noteNominal);
    if (!noteTgl) {
      setNoteErr('Tanggal wajib diisi.');
      return;
    }
    if (!ketClean) {
      setNoteErr('Keterangan pengeluaran wajib diisi.');
      return;
    }
    if (nom <= 0) {
      setNoteErr('Nominal pengeluaran harus lebih dari 0.');
      return;
    }
    onAddQuickNote({
      user: noteUser,
      tgl: noteTgl,
      ket: ketClean,
      nominal: nom,
    });
    setCatOpen(false);
    setNoteSavedMsg(
      `Catatan "${ketClean}" untuk ${noteUser === 'B' ? userNames.B : userNames.A} tersimpan. Notifikasi akan muncul setelah login.`
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);

    if (!configured) {
      const res = await createInitialDualAuth(
        { u: uA, pw: pwA },
        { u: uB, pw: pwB }
      );
      setBusy(false);
      if (!res.ok || !res.user) {
        setError(res.error || 'Gagal membuat akun.');
        return;
      }
      const saved = authUsersGet();
      if (saved && onAuthSaved) onAuthSaved(saved);
      onSuccess(res.user);
      return;
    }

    const res = await verifyDualLogin(username, password);
    setBusy(false);
    if (!res.ok || !res.user) {
      setError(res.error || 'Gagal masuk.');
      return;
    }
    setPassword('');
    onSuccess(res.user);
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-5 overflow-auto"
      style={{
        backgroundColor: 'var(--bg)',
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-[400px] text-center my-auto"
      >
        <div
          className="w-[70px] h-[70px] rounded-[24px] grid place-items-center mx-auto mb-3.5 shadow-[0_12px_28px_rgba(16,32,61,0.26)]"
          style={{ backgroundColor: 'var(--hero)', color: 'var(--gold)' }}
        >
          <Wallet size={32} strokeWidth={2} />
        </div>

        <h1
          className="font-display text-[21px] font-bold tracking-tight mb-1"
          style={{ color: 'var(--ink)' }}
        >
          PERSONAL FINANCIAL MANAGER
        </h1>
        <div
          className="text-[11px] font-bold tracking-wider mb-5"
          style={{ color: 'var(--mut)' }}
        >
          PROGRAM BY : MOCHAMAD SYAHRUL RAMADHAN
        </div>

        <form
          onSubmit={handleSubmit}
          className="atelier-card p-6 text-left shadow-[0_14px_34px_rgba(16,32,61,0.12)]"
        >
          {!configured ? (
            <>
              <p className="text-[13px] mb-3 mt-0" style={{ color: 'var(--mut)' }}>
                Pertama kali: buat username dan password login untuk{' '}
                <b>{userNames.A}</b> dan <b>{userNames.B}</b>.
              </p>

              <div
                className="rounded-2xl border p-3 mb-3"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}
              >
                <div className="text-[12.5px] font-bold mb-2">
                  Akun {userNames.A} (User A)
                </div>
                <label
                  htmlFor="setup-ua"
                  className="block text-[12px] mb-1"
                  style={{ color: 'var(--mut)' }}
                >
                  Username {userNames.A}
                </label>
                <input
                  id="setup-ua"
                  value={uA}
                  onChange={(e) => setUA(e.target.value)}
                  placeholder="Contoh: syahrul"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="w-full rounded-xl border px-3 py-2 text-[14px] mb-2 outline-none focus:border-[var(--acc)]"
                  style={{
                    backgroundColor: 'var(--inp)',
                    borderColor: 'var(--line)',
                    color: 'var(--ink)',
                  }}
                />
                <label
                  htmlFor="setup-pwa"
                  className="block text-[12px] mb-1"
                  style={{ color: 'var(--mut)' }}
                >
                  Password {userNames.A}
                </label>
                <input
                  id="setup-pwa"
                  type={showPw ? 'text' : 'password'}
                  value={pwA}
                  onChange={(e) => setPwA(e.target.value)}
                  placeholder="Minimal 4 karakter"
                  className="w-full rounded-xl border px-3 py-2 text-[14px] outline-none focus:border-[var(--acc)]"
                  style={{
                    backgroundColor: 'var(--inp)',
                    borderColor: 'var(--line)',
                    color: 'var(--ink)',
                  }}
                />
              </div>

              <div
                className="rounded-2xl border p-3 mb-2"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}
              >
                <div className="text-[12.5px] font-bold mb-2">
                  Akun {userNames.B} (User B)
                </div>
                <label
                  htmlFor="setup-ub"
                  className="block text-[12px] mb-1"
                  style={{ color: 'var(--mut)' }}
                >
                  Username {userNames.B}
                </label>
                <input
                  id="setup-ub"
                  value={uB}
                  onChange={(e) => setUB(e.target.value)}
                  placeholder="Contoh: pasangan"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="w-full rounded-xl border px-3 py-2 text-[14px] mb-2 outline-none focus:border-[var(--acc)]"
                  style={{
                    backgroundColor: 'var(--inp)',
                    borderColor: 'var(--line)',
                    color: 'var(--ink)',
                  }}
                />
                <label
                  htmlFor="setup-pwb"
                  className="block text-[12px] mb-1"
                  style={{ color: 'var(--mut)' }}
                >
                  Password {userNames.B}
                </label>
                <input
                  id="setup-pwb"
                  type={showPw ? 'text' : 'password'}
                  value={pwB}
                  onChange={(e) => setPwB(e.target.value)}
                  placeholder="Minimal 4 karakter"
                  className="w-full rounded-xl border px-3 py-2 text-[14px] outline-none focus:border-[var(--acc)]"
                  style={{
                    backgroundColor: 'var(--inp)',
                    borderColor: 'var(--line)',
                    color: 'var(--ink)',
                  }}
                />
              </div>

              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="text-[12.5px] font-semibold flex items-center gap-1.5 cursor-pointer mt-1"
                style={{ color: 'var(--acc)' }}
              >
                {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
                <span>{showPw ? 'Sembunyikan password' : 'Lihat password'}</span>
              </button>
            </>
          ) : (
            <>
              <label
                htmlFor="login-user"
                className="block text-[13px] mb-1"
                style={{ color: 'var(--mut)' }}
              >
                Username ({userNames.A} / {userNames.B})
              </label>
              <input
                id="login-user"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={
                  existingUsers
                    ? `${existingUsers.A.u} atau ${existingUsers.B.u}`
                    : 'Masukkan username'
                }
                className="w-full rounded-xl border px-3 py-2.5 text-[15px] outline-none transition-colors focus:border-[var(--acc)]"
                style={{
                  backgroundColor: 'var(--inp)',
                  borderColor: 'var(--line)',
                  color: 'var(--ink)',
                }}
              />

              <label
                htmlFor="login-pw"
                className="block text-[13px] mt-3 mb-1"
                style={{ color: 'var(--mut)' }}
              >
                Password
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="login-pw"
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  className="flex-1 rounded-xl border px-3 py-2.5 text-[15px] outline-none transition-colors focus:border-[var(--acc)]"
                  style={{
                    backgroundColor: 'var(--inp)',
                    borderColor: 'var(--line)',
                    color: 'var(--ink)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="px-3 py-2.5 rounded-xl border text-[13px] font-semibold flex items-center gap-1.5 min-h-[42px] cursor-pointer transition-colors hover:opacity-80"
                  style={{
                    borderColor: 'var(--line)',
                    color: 'var(--acc)',
                    backgroundColor: 'var(--bg)',
                  }}
                  aria-label={showPw ? 'Sembunyikan password' : 'Lihat password'}
                >
                  {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                  <span>{showPw ? 'Tutup' : 'Lihat'}</span>
                </button>
              </div>
            </>
          )}

          <div
            className="min-h-[20px] mt-2.5 text-[13px] font-bold"
            style={{ color: 'var(--out)' }}
          >
            {error}
          </div>

          <motion.button
            whileTap={{ scale: 0.98 }}
            type="submit"
            disabled={busy}
            className="w-full mt-2 rounded-full py-3.5 font-bold text-[15.5px] cursor-pointer shadow-sm transition-opacity disabled:opacity-60"
            style={{
              backgroundColor: 'var(--gold)',
              color: 'var(--hero)',
            }}
          >
            {configured ? 'Masuk' : 'Buat Akun & Masuk'}
          </motion.button>

          {configured && (
            <>
              <div className="my-3 flex items-center gap-2.5">
                <div className="h-px flex-1" style={{ backgroundColor: 'var(--line)' }} />
                <span className="text-[11.5px]" style={{ color: 'var(--mut)' }}>
                  atau catat cepat
                </span>
                <div className="h-px flex-1" style={{ backgroundColor: 'var(--line)' }} />
              </div>

              <button
                type="button"
                onClick={openCatat}
                className="w-full rounded-xl border py-2.5 px-3 font-bold text-[14px] flex items-center justify-center gap-2 cursor-pointer min-h-[46px] transition-colors hover:opacity-90"
                style={{
                  borderColor: 'var(--line)',
                  backgroundColor: 'var(--bg)',
                  color: 'var(--acc)',
                }}
              >
                <NotebookPen size={16} />
                <span>Catat Pengeluaran Sementara</span>
              </button>

              {pendingNotesCount > 0 && (
                <div className="text-center text-[12px] mt-2" style={{ color: 'var(--mut)' }}>
                  <b className="font-num">{pendingNotesCount}</b> catatan sementara menunggu dijurnal setelah login
                </div>
              )}

              {noteSavedMsg && (
                <div
                  className="mt-2.5 rounded-xl border px-3 py-2 text-[12.5px] flex items-start gap-2"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: 'var(--in)',
                    color: 'var(--in)',
                  }}
                >
                  <Check size={15} className="shrink-0 mt-0.5" />
                  <span className="font-semibold">{noteSavedMsg}</span>
                </div>
              )}
            </>
          )}
        </form>
      </motion.div>

      {/* Catat Sementara Overlay */}
      <AnimatePresence>
        {catOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setCatOpen(false);
            }}
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 backdrop-blur-[3px]"
            style={{ backgroundColor: 'rgba(8,16,34,0.62)' }}
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.94, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 10 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onSubmit={handleSaveQuickNote}
              className="w-full max-w-[400px] rounded-[24px] p-5 border-t-4 shadow-2xl text-left"
              style={{
                backgroundColor: 'var(--card)',
                borderTopColor: 'var(--gold)',
              }}
            >
              <div className="flex justify-between items-start gap-2 mb-3">
                <div>
                  <h2 className="font-display text-[18px] font-bold m-0">
                    Catat Pengeluaran Sementara
                  </h2>
                  <div className="text-[12px]" style={{ color: 'var(--mut)' }}>
                    Simpan cepat tanpa login, nanti bisa dijurnal manual atau pakai template.
                  </div>
                </div>
              </div>

              <label className="block text-[12.5px] mb-1.5" style={{ color: 'var(--mut)' }}>
                Nama User
              </label>
              <div className="grid grid-cols-2 gap-2 mb-3">
                {(['A', 'B'] as const).map((u) => {
                  const active = noteUser === u;
                  return (
                    <button
                      key={u}
                      type="button"
                      onClick={() => setNoteUser(u)}
                      className="rounded-xl border py-2 px-3 text-[13.5px] min-h-[44px] cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--hero)' : 'var(--bg)',
                        borderColor: active ? 'var(--hero)' : 'var(--line)',
                        color: active ? 'var(--gold)' : 'var(--ink)',
                        fontWeight: active ? 700 : 500,
                      }}
                    >
                      {u === 'A' ? userNames.A : userNames.B}
                    </button>
                  );
                })}
              </div>

              <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
                Tanggal
              </label>
              <input
                type="date"
                value={noteTgl}
                onChange={(e) => setNoteTgl(e.target.value)}
                className="w-full rounded-xl border px-3 py-2 text-[14px] mb-3"
                style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
              />

              <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
                Keterangan
              </label>
              <input
                value={noteKet}
                onChange={(e) => setNoteKet(e.target.value)}
                placeholder="Misal: Beli bensin / makan siang"
                className="w-full rounded-xl border px-3 py-2 text-[14px] mb-3"
                style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
              />

              <label className="block text-[12.5px] mb-1" style={{ color: 'var(--mut)' }}>
                Nominal (Rp)
              </label>
              <NumericInput
                placeholder="0"
                value={noteNominal}
                onChangeDigits={(d) => setNoteNominal(d)}
                className="mb-3"
              />

              {noteErr && (
                <div className="text-[12.5px] font-bold mb-2.5" style={{ color: 'var(--out)' }}>
                  {noteErr}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setCatOpen(false)}
                  className="rounded-xl border py-2.5 min-h-[44px] font-bold text-[14px] cursor-pointer"
                  style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl py-2.5 min-h-[44px] font-bold text-[14px] cursor-pointer"
                  style={{ backgroundColor: 'var(--gold)', color: 'var(--hero)' }}
                >
                  Simpan Catatan
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

