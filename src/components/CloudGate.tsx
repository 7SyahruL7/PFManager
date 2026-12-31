import React, { useState } from 'react';
import { motion } from 'motion/react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import { Cloud, KeyRound, Loader2, LogOut, PlusCircle, Wallet } from 'lucide-react';
import type { FinanceState, UserKey } from '../types/finance';
import { auth, googleProvider } from '../firebase';
import { createDefaultState, loadState } from '../utils/accounting';
import {
  createWorkspaceWithSeed,
  joinWorkspaceByCode,
  normalizeJoinCode,
  type WorkspaceMeta,
} from '../utils/cloudSync';

interface CloudGateProps {
  mode: 'checking' | 'unauthenticated' | 'needs_workspace' | 'hydrating';
  user: User | null;
  errorMessage?: string;
  onRetry?: () => void;
  onWorkspaceReady: (result: {
    workspaceId: string;
    preferredUserKey: UserKey;
    seedMeta?: WorkspaceMeta;
    seedState?: FinanceState;
  }) => void;
}

function mapAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  if (code === 'auth/popup-closed-by-user') {
    return 'Jendela login Google ditutup sebelum selesai.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Popup login diblokir browser. Izinkan popup untuk situs ini lalu coba lagi.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'Domain ini belum terdaftar di Firebase Authorized Domains.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Koneksi internet bermasalah. Coba lagi sebentar.';
  }
  return err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
}

function hasLocalFinanceData(): boolean {
  try {
    const raw = localStorage.getItem('keu1');
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<FinanceState> | null;
    if (!parsed) return false;
    const trxCount = Array.isArray(parsed.trx) ? parsed.trx.length : 0;
    const akunCount = Array.isArray(parsed.akun) ? parsed.akun.length : 0;
    return trxCount > 0 || akunCount > 6;
  } catch {
    return false;
  }
}

export const CloudGate: React.FC<CloudGateProps> = ({
  mode,
  user,
  errorMessage,
  onRetry,
  onWorkspaceReady,
}) => {
  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [wsName, setWsName] = useState('Keuangan Bersama');
  const [importLocal, setImportLocal] = useState<boolean>(() => hasLocalFinanceData());
  const [joinCode, setJoinCode] = useState('');
  const [joinUserKey, setJoinUserKey] = useState<UserKey>('B');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const handleGoogleSignIn = async () => {
    if (busy) return;
    setErr('');
    setBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (e) {
      setErr(mapAuthError(e));
    } finally {
      setBusy(false);
    }
  };

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || busy) return;
    setErr('');
    const nameClean = wsName.trim();
    if (!nameClean) {
      setErr('Nama ruang keuangan wajib diisi.');
      return;
    }
    setBusy(true);
    try {
      const seedState = importLocal ? loadState() : createDefaultState();
      const { workspaceId, meta } = await createWorkspaceWithSeed(
        user,
        nameClean,
        seedState
      );
      onWorkspaceReady({
        workspaceId,
        preferredUserKey: 'A',
        seedMeta: meta,
        seedState,
      });
    } catch (e2) {
      setErr(
        e2 instanceof Error
          ? e2.message
          : 'Gagal membuat ruang keuangan. Coba lagi.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleJoinWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || busy) return;
    setErr('');
    const clean = normalizeJoinCode(joinCode);
    if (clean.length < 6) {
      setErr('Masukkan Kode Sambung yang valid (contoh: PFM-AB12CD).');
      return;
    }
    setBusy(true);
    try {
      const { workspaceId } = await joinWorkspaceByCode(user, clean, joinUserKey);
      onWorkspaceReady({
        workspaceId,
        preferredUserKey: joinUserKey,
      });
    } catch (e2) {
      setErr(
        e2 instanceof Error
          ? e2.message
          : 'Kode Sambung tidak cocok atau akses ditolak.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setErr('');
    await signOut(auth);
  };

  const localHasData = hasLocalFinanceData();

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-5 overflow-auto"
      style={{ backgroundColor: 'var(--bg)' }}
    >
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-[420px] text-center my-auto"
      >
        <div
          className="w-[68px] h-[68px] rounded-[22px] grid place-items-center mx-auto mb-3.5 shadow-[0_12px_28px_rgba(16,32,61,0.26)]"
          style={{ backgroundColor: 'var(--hero)', color: 'var(--gold)' }}
        >
          <Wallet size={30} strokeWidth={2} />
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
          SINKRONISASI CLOUD ANTAR PERANGKAT
        </div>

        <div className="atelier-card p-6 text-left shadow-[0_14px_34px_rgba(16,32,61,0.12)]">
          {(mode === 'checking' || mode === 'hydrating') && (
            <div className="py-8 flex flex-col items-center justify-center gap-3 text-center">
              <Loader2 size={28} className="animate-spin" style={{ color: 'var(--acc)' }} />
              <div className="text-[14px] font-semibold" style={{ color: 'var(--ink)' }}>
                {mode === 'checking'
                  ? 'Memeriksa sesi Google...'
                  : 'Menghubungkan data keuangan...'}
              </div>
              {errorMessage && (
                <div className="mt-2 text-[12.5px] font-semibold" style={{ color: 'var(--out)' }}>
                  {errorMessage}
                </div>
              )}
              {errorMessage && onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="mt-2 rounded-full border px-4 py-2 text-[13px] font-bold cursor-pointer"
                  style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
                >
                  Coba Lagi
                </button>
              )}
            </div>
          )}

          {mode === 'unauthenticated' && (
            <div className="text-center">
              <div
                className="w-12 h-12 rounded-2xl grid place-items-center mx-auto mb-3"
                style={{ backgroundColor: 'var(--bg)', color: 'var(--acc)' }}
              >
                <Cloud size={24} />
              </div>
              <h2 className="font-display text-[18px] font-bold m-0 mb-1.5">
                Masuk dengan Google
              </h2>
              <p className="text-[13px] mb-5 mt-0 leading-relaxed" style={{ color: 'var(--mut)' }}>
                Gunakan akun Google untuk menyambungkan dan mengamankan data keuangan di semua HP dan laptop Anda secara real-time.
              </p>

              {(err || errorMessage) && (
                <div
                  className="mb-3 rounded-xl border px-3 py-2 text-[12.5px] font-semibold text-left"
                  style={{
                    borderColor: 'var(--out)',
                    color: 'var(--out)',
                    backgroundColor: 'var(--bg)',
                  }}
                >
                  {err || errorMessage}
                </div>
              )}

              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                disabled={busy}
                onClick={handleGoogleSignIn}
                className="w-full rounded-full py-3.5 px-4 font-bold text-[15px] flex items-center justify-center gap-2.5 cursor-pointer shadow-sm disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--gold)',
                  color: 'var(--hero)',
                }}
              >
                {busy ? <Loader2 size={18} className="animate-spin" /> : <Cloud size={18} />}
                <span>{busy ? 'Menghubungkan...' : 'Masuk dengan Akun Google'}</span>
              </motion.button>
            </div>
          )}

          {mode === 'needs_workspace' && user && (
            <div>
              <div
                className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 mb-4"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}
              >
                <div className="min-w-0">
                  <div className="text-[11px]" style={{ color: 'var(--mut)' }}>
                    Akun Google aktif
                  </div>
                  <div className="text-[13px] font-bold truncate">{user.email}</div>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="shrink-0 p-2 rounded-lg cursor-pointer hover:opacity-75"
                  style={{ color: 'var(--out)' }}
                  title="Ganti akun Google"
                  aria-label="Keluar akun Google"
                >
                  <LogOut size={16} />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5 mb-4">
                <button
                  type="button"
                  onClick={() => {
                    setTab('create');
                    setErr('');
                  }}
                  className="rounded-xl border py-2 px-2 text-[13px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    backgroundColor: tab === 'create' ? 'var(--hero)' : 'var(--bg)',
                    borderColor: tab === 'create' ? 'var(--hero)' : 'var(--line)',
                    color: tab === 'create' ? 'var(--gold)' : 'var(--ink)',
                  }}
                >
                  <PlusCircle size={15} />
                  <span>Buat Baru</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('join');
                    setErr('');
                  }}
                  className="rounded-xl border py-2 px-2 text-[13px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{
                    backgroundColor: tab === 'join' ? 'var(--hero)' : 'var(--bg)',
                    borderColor: tab === 'join' ? 'var(--hero)' : 'var(--line)',
                    color: tab === 'join' ? 'var(--gold)' : 'var(--ink)',
                  }}
                >
                  <KeyRound size={15} />
                  <span>Gabung Kode</span>
                </button>
              </div>

              {tab === 'create' ? (
                <form onSubmit={handleCreateWorkspace}>
                  <label
                    htmlFor="ws-name"
                    className="block text-[12.5px] mb-1"
                    style={{ color: 'var(--mut)' }}
                  >
                    Nama Ruang Keuangan
                  </label>
                  <input
                    id="ws-name"
                    value={wsName}
                    onChange={(e) => setWsName(e.target.value)}
                    placeholder="Contoh: Keuangan Rumah Tangga"
                    maxLength={100}
                    className="w-full rounded-xl border px-3 py-2.5 text-[14.5px] mb-3 outline-none focus:border-[var(--acc)]"
                    style={{
                      backgroundColor: 'var(--inp)',
                      borderColor: 'var(--line)',
                      color: 'var(--ink)',
                    }}
                  />

                  {localHasData && (
                    <label
                      className="flex items-start gap-2.5 rounded-xl border p-3 mb-3 cursor-pointer"
                      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}
                    >
                      <input
                        type="checkbox"
                        checked={importLocal}
                        onChange={(e) => setImportLocal(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-[var(--hero)] shrink-0"
                      />
                      <span className="text-[12.5px] leading-snug">
                        <b>Impor data dari perangkat ini</b>
                        <br />
                        <span style={{ color: 'var(--mut)' }}>
                          Akun, transaksi, wishlist, dan catatan lokal akan ikut diunggah ke cloud.
                        </span>
                      </span>
                    </label>
                  )}

                  {err && (
                    <div className="mb-2.5 text-[12.5px] font-bold" style={{ color: 'var(--out)' }}>
                      {err}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded-full py-3 font-bold text-[14.5px] cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
                    style={{ backgroundColor: 'var(--gold)', color: 'var(--hero)' }}
                  >
                    {busy && <Loader2 size={16} className="animate-spin" />}
                    <span>Buat Ruang &amp; Mulai</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleJoinWorkspace}>
                  <label
                    htmlFor="join-code-input"
                    className="block text-[12.5px] mb-1"
                    style={{ color: 'var(--mut)' }}
                  >
                    Kode Sambung dari Pemilik Ruang
                  </label>
                  <input
                    id="join-code-input"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="Contoh: PFM-AB12CD"
                    autoCapitalize="characters"
                    spellCheck={false}
                    className="w-full rounded-xl border px-3 py-2.5 text-[15px] font-mono tracking-wider mb-3 outline-none focus:border-[var(--acc)]"
                    style={{
                      backgroundColor: 'var(--inp)',
                      borderColor: 'var(--line)',
                      color: 'var(--ink)',
                    }}
                  />

                  <label className="block text-[12.5px] mb-1.5" style={{ color: 'var(--mut)' }}>
                    Pilih Posisi Pengguna Anda
                  </label>
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    {(['A', 'B'] as const).map((k) => {
                      const active = joinUserKey === k;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setJoinUserKey(k)}
                          className="rounded-xl border py-2 text-[13.5px] cursor-pointer"
                          style={{
                            backgroundColor: active ? 'var(--hero)' : 'var(--bg)',
                            borderColor: active ? 'var(--hero)' : 'var(--line)',
                            color: active ? 'var(--gold)' : 'var(--ink)',
                            fontWeight: active ? 700 : 500,
                          }}
                        >
                          User {k}
                        </button>
                      );
                    })}
                  </div>

                  {err && (
                    <div className="mb-2.5 text-[12.5px] font-bold" style={{ color: 'var(--out)' }}>
                      {err}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded-full py-3 font-bold text-[14.5px] cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
                    style={{ backgroundColor: 'var(--gold)', color: 'var(--hero)' }}
                  >
                    {busy && <Loader2 size={16} className="animate-spin" />}
                    <span>Gabung Ruang Keuangan</span>
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
