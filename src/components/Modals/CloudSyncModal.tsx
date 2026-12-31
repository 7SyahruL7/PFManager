import React, { useState } from 'react';
import { Check, Cloud, Copy, Loader2, LogOut, RefreshCw } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { WorkspaceMeta } from '../../utils/cloudSync';

export type SyncStatus = 'synced' | 'syncing' | 'offline' | 'error';

interface CloudSyncModalProps {
  googleUser: User;
  meta: WorkspaceMeta | null;
  syncStatus: SyncStatus;
  syncError: string;
  onRotateCode: () => Promise<string>;
  onSignOutGoogle: () => Promise<void>;
  onClose: () => void;
}

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  googleUser,
  meta,
  syncStatus,
  syncError,
  onRotateCode,
  onSignOutGoogle,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [localMsg, setLocalMsg] = useState('');
  const [localErr, setLocalErr] = useState('');

  const isOwner = Boolean(meta?.ownerUid && meta.ownerUid === googleUser.uid);

  const handleCopy = async () => {
    if (!meta?.joinCode) return;
    try {
      await navigator.clipboard.writeText(meta.joinCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setLocalMsg(`Salin manual kode ini: ${meta.joinCode}`);
    }
  };

  const handleRotate = async () => {
    if (!isOwner || rotating) return;
    setLocalErr('');
    setLocalMsg('');
    setRotating(true);
    try {
      const nextCode = await onRotateCode();
      setLocalMsg(`Kode Sambung baru: ${nextCode}`);
    } catch (e) {
      setLocalErr(e instanceof Error ? e.message : 'Gagal mengganti kode.');
    } finally {
      setRotating(false);
    }
  };

  const statusLabel: Record<SyncStatus, string> = {
    synced: 'Tersinkron ke Cloud',
    syncing: 'Menyimpan perubahan...',
    offline: 'Mode Offline',
    error: 'Gagal Sinkronisasi',
  };

  return (
    <div data-lenis-prevent>
      <div className="flex justify-between items-center gap-2 mb-3">
        <h2 className="text-[18px] font-bold m-0">Sinkronisasi Perangkat</h2>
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
        className="rounded-2xl border p-4 mb-3 space-y-3"
        style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
      >
        <div className="flex items-start gap-3">
          <span
            className="w-10 h-10 rounded-xl grid place-items-center shrink-0"
            style={{ backgroundColor: 'var(--hero)', color: 'var(--gold)' }}
          >
            <Cloud size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[14.5px] font-bold truncate">
              {meta?.name || 'Ruang Keuangan'}
            </div>
            <div className="text-[12.5px] truncate" style={{ color: 'var(--mut)' }}>
              {googleUser.email}
            </div>
            <div
              className="text-[12px] font-semibold mt-0.5"
              style={{
                color:
                  syncStatus === 'error'
                    ? 'var(--out)'
                    : syncStatus === 'synced'
                      ? 'var(--in)'
                      : 'var(--acc)',
              }}
            >
              {statusLabel[syncStatus]}
            </div>
          </div>
        </div>

        {syncError && (
          <div
            className="rounded-xl border px-3 py-2 text-[12.5px] font-semibold"
            style={{ borderColor: 'var(--out)', color: 'var(--out)', backgroundColor: 'var(--bg)' }}
          >
            {syncError}
          </div>
        )}
      </div>

      {meta?.joinCode && (
        <div
          className="rounded-2xl border p-4 mb-3"
          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--line)' }}
        >
          <div className="text-[12px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--mut)' }}>
            Kode Sambung (Bagikan ke User Lain)
          </div>
          <div className="flex items-center gap-2 mt-2">
            <div
              className="flex-1 rounded-xl border px-3 py-2.5 text-[18px] font-mono font-bold tracking-widest text-center select-all"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}
            >
              {meta.joinCode}
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="rounded-xl px-3.5 py-2.5 font-bold text-[13px] flex items-center gap-1.5 cursor-pointer shrink-0 min-h-[46px]"
              style={{ backgroundColor: 'var(--gold)', color: 'var(--hero)' }}
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
              <span>{copied ? 'Disalin' : 'Salin'}</span>
            </button>
          </div>

          {isOwner && (
            <button
              type="button"
              onClick={handleRotate}
              disabled={rotating}
              className="mt-2.5 inline-flex items-center gap-1.5 text-[12.5px] font-semibold cursor-pointer disabled:opacity-60"
              style={{ color: 'var(--acc)' }}
            >
              {rotating ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
              <span>Ganti Kode Sambung</span>
            </button>
          )}

          {localMsg && (
            <div className="mt-2 text-[12.5px] font-semibold" style={{ color: 'var(--in)' }}>
              {localMsg}
            </div>
          )}
          {localErr && (
            <div className="mt-2 text-[12.5px] font-semibold" style={{ color: 'var(--out)' }}>
              {localErr}
            </div>
          )}

          <p className="text-[12.5px] mt-3 mb-0 leading-relaxed" style={{ color: 'var(--mut)' }}>
            <b>Cara sambungkan HP / laptop lain:</b>
            <br />
            1. Jika pakai <b>akun Google yang sama</b>, cukup login — data otomatis langsung sinkron.
            <br />
            2. Jika pasangan pakai <b>akun Google berbeda</b>, login lalu pilih <b>Gabung Kode</b> dan masukkan kode di atas.
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={onSignOutGoogle}
        className="w-full rounded-xl border py-3 px-4 font-bold text-[14px] flex items-center justify-center gap-2 cursor-pointer"
        style={{
          borderColor: 'var(--line)',
          backgroundColor: 'var(--card)',
          color: 'var(--out)',
        }}
      >
        <LogOut size={16} />
        <span>Keluar Akun Google</span>
      </button>
    </div>
  );
};
