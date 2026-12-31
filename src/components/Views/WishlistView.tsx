import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  Copy,
  ExternalLink,
  Heart,
  Link2,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { FinanceState, UserKey, UserWishlistItem } from '../../types/finance';
import {
  formatWishlistHost,
  normalizeSafeWishlistUrl,
  rp,
  uName,
} from '../../utils/accounting';
import { AnimNominal, MotionCard, NominalAnimScope, ScrollRevealWords } from '../Animations';

interface WishlistViewProps {
  S: FinanceState;
  activeUser: UserKey;
  onOpenAddWishlist: (user: UserKey) => void;
  onEditWishlist: (item: UserWishlistItem) => void;
  onDeleteWishlist: (id: number) => void;
}

export const WishlistView: React.FC<WishlistViewProps> = ({
  S,
  activeUser,
  onOpenAddWishlist,
  onEditWishlist,
  onDeleteWishlist,
}) => {
  const [selectedUser, setSelectedUser] = useState<UserKey>(activeUser);
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<number | null>(null);

  useEffect(() => {
    setSelectedUser(activeUser);
  }, [activeUser]);

  const isOwner = selectedUser === activeUser;

  const summary = useMemo(() => {
    const all = S.userWishlist || [];
    const listA = all.filter((w) => (w.user || 'A') === 'A');
    const listB = all.filter((w) => (w.user || 'A') === 'B');
    return {
      A: {
        count: listA.length,
        total: listA.reduce((s, w) => s + (Number(w.target) || 0), 0),
        items: listA,
      },
      B: {
        count: listB.length,
        total: listB.reduce((s, w) => s + (Number(w.target) || 0), 0),
        items: listB,
      },
    };
  }, [S.userWishlist]);

  const currentData = summary[selectedUser];
  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return currentData.items;
    return currentData.items.filter(
      (w) =>
        w.nama.toLowerCase().includes(q) ||
        (w.link || '').toLowerCase().includes(q) ||
        (w.ket || '').toLowerCase().includes(q)
    );
  }, [currentData.items, search]);

  const handleCopyLink = (id: number, rawUrl: string) => {
    const check = normalizeSafeWishlistUrl(rawUrl);
    if (!check.ok || !check.url) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(check.url).then(() => {
        setCopiedId(id);
        setTimeout(() => {
          setCopiedId((curr) => (curr === id ? null : curr));
        }, 1600);
      }).catch(() => {
        // ignore clipboard permission errors
      });
    }
  };

  return (
    <NominalAnimScope scope={`wishlist-${selectedUser}`}>
      <div className="space-y-4">
        {/* Per-User Wishlist Selector Cards (User A vs User B) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(['A', 'B'] as const).map((u) => {
            const isSelected = selectedUser === u;
            const stat = summary[u];
            const isCurrentLogin = activeUser === u;
            return (
              <motion.button
                key={u}
                type="button"
                onClick={() => setSelectedUser(u)}
                whileTap={{ scale: 0.99 }}
                className="text-left rounded-[26px] p-4 sm:p-5 border transition-all cursor-pointer relative overflow-hidden"
                style={{
                  background: isSelected ? 'var(--herog)' : 'var(--card)',
                  color: isSelected ? 'var(--ht)' : 'var(--ink)',
                  borderColor: isSelected ? 'transparent' : 'var(--line)',
                  boxShadow: isSelected
                    ? '0 14px 30px -10px rgba(10,22,46,0.34)'
                    : '0 4px 16px rgba(16,32,61,0.05)',
                }}
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-9 h-9 rounded-xl grid place-items-center shrink-0"
                      style={{
                        backgroundColor: isSelected
                          ? 'rgba(255,255,255,0.14)'
                          : 'var(--bg)',
                        color: isSelected ? 'var(--gold)' : 'var(--acc)',
                      }}
                    >
                      <Heart size={18} />
                    </span>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-[15.5px] truncate">
                        Wishlist {uName(S, u)}
                      </div>
                      <div
                        className="text-[11.5px]"
                        style={{
                          color: isSelected ? 'rgba(255,255,255,0.75)' : 'var(--mut)',
                        }}
                      >
                        {isCurrentLogin ? 'Wishlist Anda (dapat diubah)' : 'Hanya lihat'}
                      </div>
                    </div>
                  </div>
                  <span
                    className="rounded-lg px-2.5 py-1 text-[11.5px] font-bold font-num shrink-0"
                    style={{
                      backgroundColor: isSelected
                        ? 'var(--gold)'
                        : 'var(--bg)',
                      color: isSelected ? 'var(--hero)' : 'var(--ink)',
                    }}
                  >
                    {stat.count} barang
                  </span>
                </div>

                <div className="pt-2 border-t flex items-baseline justify-between gap-2"
                  style={{
                    borderColor: isSelected ? 'rgba(255,255,255,0.16)' : 'var(--line)',
                  }}
                >
                  <span
                    className="text-[12px]"
                    style={{
                      color: isSelected ? 'rgba(255,255,255,0.78)' : 'var(--mut)',
                    }}
                  >
                    Total Nominal
                  </span>
                  <span
                    className="font-num font-bold text-[18px] sm:text-[20px] tabular-nums"
                    style={{ color: isSelected ? 'var(--gold)' : 'var(--ink)' }}
                  >
                    <AnimNominal text={rp(stat.total)} stepMs={22} />
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Main Wishlist Card for Selected User */}
        <MotionCard className="!mb-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-display text-[18px] font-bold m-0">
                <ScrollRevealWords
                  text={`Daftar Wishlist ${uName(S, selectedUser)}`}
                  immediate
                />
              </h2>
              <p className="text-[12.5px] m-0 mt-0.5" style={{ color: 'var(--mut)' }}>
                {currentData.count} barang · Total nominal{' '}
                <b className="font-num tabular-nums" style={{ color: 'var(--ink)' }}>
                  {rp(currentData.total)}
                </b>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isOwner ? (
                <button
                  type="button"
                  onClick={() => onOpenAddWishlist(activeUser)}
                  className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-bold cursor-pointer transition-transform active:scale-[0.98] whitespace-nowrap"
                  style={{ backgroundColor: 'var(--hero)', color: 'var(--gold)' }}
                >
                  <Plus size={16} />
                  <span>Tambah Barang</span>
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[12px] font-semibold"
                    style={{
                      borderColor: 'var(--line)',
                      backgroundColor: 'var(--bg)',
                      color: 'var(--mut)',
                    }}
                  >
                    <Lock size={13} />
                    <span>Hanya lihat (milik {uName(S, selectedUser)})</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedUser(activeUser)}
                    className="rounded-xl border px-3 py-1.5 text-[12px] font-bold cursor-pointer hover:bg-[var(--bg)]"
                    style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
                  >
                    Ke Wishlist {uName(S, activeUser)}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Search Filter */}
          {currentData.items.length > 0 && (
            <div className="relative mb-4">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--mut)' }}
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Cari barang atau link di wishlist ${uName(S, selectedUser)}...`}
                className="w-full rounded-xl border pl-9 pr-3 py-2.5 text-[13.5px]"
                style={{ backgroundColor: 'var(--inp)', borderColor: 'var(--line)' }}
              />
            </div>
          )}

          {filteredItems.length > 0 ? (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full border-collapse text-[13.5px]">
                  <thead>
                    <tr
                      className="border-b text-[12px] uppercase tracking-wide"
                      style={{ color: 'var(--mut)', borderColor: 'var(--line)' }}
                    >
                      <th className="text-left py-2.5 px-2 w-10">No</th>
                      <th className="text-left py-2.5 px-2">Nama Barang</th>
                      <th className="text-left py-2.5 px-2">Link Barang</th>
                      <th className="text-right py-2.5 px-2">Nominal</th>
                      {isOwner && <th className="text-right py-2.5 px-2 w-28">Aksi</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y" style={{ borderColor: 'var(--line)' }}>
                    {filteredItems.map((w, idx) => {
                      const urlCheck = normalizeSafeWishlistUrl(w.link || '');
                      const safeUrl = urlCheck.ok ? urlCheck.url : '';
                      const host = safeUrl ? formatWishlistHost(safeUrl) : '';
                      return (
                        <tr
                          key={w.id}
                          className="hover:bg-[var(--bg)]/65 transition-colors"
                          style={{ borderColor: 'var(--line)' }}
                        >
                          <td className="py-3 px-2 font-num text-[12.5px]" style={{ color: 'var(--mut)' }}>
                            {idx + 1}
                          </td>
                          <td className="py-3 px-2">
                            <div className="font-bold text-[14px]">{w.nama}</div>
                            {w.ket && (
                              <div className="text-[12px] mt-0.5" style={{ color: 'var(--mut)' }}>
                                {w.ket}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-2">
                            {safeUrl ? (
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <a
                                  href={safeUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={safeUrl}
                                  className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[12.5px] font-semibold no-underline hover:opacity-85 max-w-[230px]"
                                  style={{
                                    borderColor: 'var(--line)',
                                    backgroundColor: 'var(--bg)',
                                    color: 'var(--in)',
                                  }}
                                >
                                  <Link2 size={13} className="shrink-0" />
                                  <span className="truncate">{host || safeUrl}</span>
                                  <ExternalLink size={12} className="shrink-0 opacity-80" />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => handleCopyLink(w.id, safeUrl)}
                                  title="Salin link barang"
                                  className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11.5px] font-semibold cursor-pointer hover:bg-[var(--bg)]"
                                  style={{
                                    borderColor: 'var(--line)',
                                    color: copiedId === w.id ? 'var(--in)' : 'var(--mut)',
                                  }}
                                >
                                  {copiedId === w.id ? <Check size={12} /> : <Copy size={12} />}
                                  <span>{copiedId === w.id ? 'Tersalin' : 'Salin'}</span>
                                </button>
                              </div>
                            ) : (
                              <span className="text-[12.5px]" style={{ color: 'var(--mut)' }}>
                                — Belum ada link
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-2 text-right font-num font-bold text-[14.5px] tabular-nums whitespace-nowrap">
                            {rp(w.target)}
                          </td>
                          {isOwner && (
                            <td className="py-3 px-2 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onEditWishlist(w)}
                                  aria-label={`Edit ${w.nama}`}
                                  className="p-2 rounded-lg border cursor-pointer hover:bg-[var(--bg)]"
                                  style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
                                >
                                  <Pencil size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteWishlist(w.id)}
                                  aria-label={`Hapus ${w.nama}`}
                                  className="p-2 rounded-lg border cursor-pointer hover:bg-[var(--bg)]"
                                  style={{ borderColor: 'var(--line)', color: 'var(--out)' }}
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2" style={{ borderColor: 'var(--line)' }}>
                      <td colSpan={3} className="py-3 px-2 font-bold text-[13.5px]">
                        Total Wishlist {uName(S, selectedUser)} ({filteredItems.length} barang)
                      </td>
                      <td
                        className="py-3 px-2 text-right font-num font-bold text-[15px] tabular-nums whitespace-nowrap"
                        style={{ color: 'var(--acc)' }}
                      >
                        {rp(
                          filteredItems.reduce((s, w) => s + (Number(w.target) || 0), 0)
                        )}
                      </td>
                      {isOwner && <td />}
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Mobile Card Rows */}
              <div className="md:hidden divide-y" style={{ borderColor: 'var(--line)' }}>
                {filteredItems.map((w, idx) => {
                  const urlCheck = normalizeSafeWishlistUrl(w.link || '');
                  const safeUrl = urlCheck.ok ? urlCheck.url : '';
                  const host = safeUrl ? formatWishlistHost(safeUrl) : '';
                  return (
                    <div
                      key={w.id}
                      className="py-3.5 first:pt-1 last:pb-1 space-y-2"
                      style={{ borderColor: 'var(--line)' }}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0">
                          <div className="text-[11px] font-num font-semibold" style={{ color: 'var(--mut)' }}>
                            #{idx + 1} · {uName(S, selectedUser)}
                          </div>
                          <div className="font-bold text-[15px] leading-snug">
                            {w.nama}
                          </div>
                          {w.ket && (
                            <div className="text-[12.5px] mt-0.5" style={{ color: 'var(--mut)' }}>
                              {w.ket}
                            </div>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-[11px]" style={{ color: 'var(--mut)' }}>
                            Nominal
                          </div>
                          <div className="font-num font-bold text-[15px] tabular-nums">
                            {rp(w.target)}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
                        {safeUrl ? (
                          <div className="flex items-center gap-1.5 min-w-0">
                            <a
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] font-semibold no-underline max-w-[190px]"
                              style={{
                                borderColor: 'var(--line)',
                                backgroundColor: 'var(--bg)',
                                color: 'var(--in)',
                              }}
                            >
                              <Link2 size={13} className="shrink-0" />
                              <span className="truncate">{host || 'Buka Link'}</span>
                              <ExternalLink size={12} className="shrink-0" />
                            </a>
                            <button
                              type="button"
                              onClick={() => handleCopyLink(w.id, safeUrl)}
                              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[12px] font-semibold cursor-pointer"
                              style={{
                                borderColor: 'var(--line)',
                                color: copiedId === w.id ? 'var(--in)' : 'var(--mut)',
                              }}
                            >
                              {copiedId === w.id ? <Check size={12} /> : <Copy size={12} />}
                              <span>{copiedId === w.id ? 'Tersalin' : 'Salin'}</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[12px]" style={{ color: 'var(--mut)' }}>
                            Belum ada link barang
                          </span>
                        )}

                        {isOwner && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onEditWishlist(w)}
                              aria-label={`Edit ${w.nama}`}
                              className="min-w-[38px] min-h-[38px] grid place-items-center rounded-lg border cursor-pointer"
                              style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteWishlist(w.id)}
                              aria-label={`Hapus ${w.nama}`}
                              className="min-w-[38px] min-h-[38px] grid place-items-center rounded-lg border cursor-pointer"
                              style={{ borderColor: 'var(--line)', color: 'var(--out)' }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div
              className="rounded-2xl border border-dashed p-6 text-center"
              style={{ borderColor: 'var(--line)' }}
            >
              <p className="text-[13.5px] m-0 mb-3" style={{ color: 'var(--mut)' }}>
                {currentData.items.length === 0
                  ? isOwner
                    ? `${uName(S, selectedUser)} belum memiliki barang di wishlist.`
                    : `${uName(S, selectedUser)} belum memiliki barang di wishlist. Hanya ${uName(S, selectedUser)} yang dapat menambahkan barangnya sendiri.`
                  : 'Tidak ada barang yang cocok dengan kata kunci pencarian.'}
              </p>
              {currentData.items.length === 0 && isOwner && (
                <button
                  type="button"
                  onClick={() => onOpenAddWishlist(activeUser)}
                  className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-bold cursor-pointer"
                  style={{ backgroundColor: 'var(--hero)', color: 'var(--gold)' }}
                >
                  <Plus size={16} />
                  <span>Tambah Wishlist {uName(S, activeUser)}</span>
                </button>
              )}
            </div>
          )}
        </MotionCard>
      </div>
    </NominalAnimScope>
  );
};
