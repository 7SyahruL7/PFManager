import React, { useEffect, useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  BookMarked,
  BookOpenText,
  HandCoins,
  Scale,
  TrendingDown,
  X,
} from 'lucide-react';
import type { ViewName } from '../types/finance';

interface ReportBentoHubProps {
  open: boolean;
  currentView: ViewName;
  onSelectView: (v: ViewName) => void;
  onClose: () => void;
}

interface ReportCardItem {
  view: ViewName;
  title: string;
  accentColor: string;
  icon: React.ReactNode;
}

export const ReportBentoHub: React.FC<ReportBentoHubProps> = ({
  open,
  currentView,
  onSelectView,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const items: ReportCardItem[] = useMemo(
    () => [
      {
        view: 'jurnal',
        title: 'Keseluruhan Jurnal',
        accentColor: 'var(--in)',
        icon: <BookOpenText size={22} />,
      },
      {
        view: 'bb_detail',
        title: 'Buku Besar',
        accentColor: 'var(--acc)',
        icon: <BookMarked size={22} />,
      },
      {
        view: 'bb',
        title: 'Neraca Saldo',
        accentColor: 'var(--in)',
        icon: <Scale size={22} />,
      },
      {
        view: 'hp',
        title: 'Hutang & Piutang',
        accentColor: 'var(--out)',
        icon: <HandCoins size={22} />,
      },
      {
        view: 'bn',
        title: 'Beban',
        accentColor: 'var(--out)',
        icon: <TrendingDown size={22} />,
      },
      {
        view: 'lap',
        title: 'Laporan Keuangan',
        accentColor: 'var(--acc)',
        icon: <BarChart3 size={22} />,
      },
    ],
    []
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-[26] flex items-center justify-center p-4 pb-24 backdrop-blur-[4px]"
          style={{ backgroundColor: 'rgba(8,16,34,0.62)' }}
          role="dialog"
          aria-modal="true"
          aria-label="Pusat Laporan Keuangan"
        >
          <div className="w-full max-w-[560px]">
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ type: 'spring', stiffness: 380, damping: 28 }}
              className="flex items-center justify-between gap-3 mb-3 px-1"
            >
              <h2
                className="text-[19px] font-bold tracking-tight m-0"
                style={{ color: '#FFFFFF' }}
              >
                Pusat Laporan
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup pusat laporan"
                className="min-w-[44px] min-h-[44px] rounded-full grid place-items-center cursor-pointer transition-transform active:scale-95 border"
                style={{
                  backgroundColor: 'rgba(255,255,255,0.12)',
                  borderColor: 'rgba(255,255,255,0.2)',
                  color: '#FFFFFF',
                }}
              >
                <X size={20} />
              </button>
            </motion.div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
              {items.map((item, idx) => {
                const isActive =
                  currentView === item.view ||
                  (item.view === 'hp' && currentView === 'dh');
                return (
                  <motion.button
                    key={item.view}
                    type="button"
                    onClick={() => {
                      onSelectView(item.view);
                      onClose();
                    }}
                    initial={{ opacity: 0, y: -28, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -14, scale: 0.96 }}
                    transition={{
                      type: 'spring',
                      stiffness: 360,
                      damping: 25,
                      delay: idx * 0.04,
                    }}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.97 }}
                    className={`moving-border-tile ${
                      idx % 4 === 1
                        ? 'moving-border-delay-1'
                        : idx % 4 === 2
                          ? 'moving-border-delay-2'
                          : idx % 4 === 3
                            ? 'moving-border-delay-3'
                            : ''
                    } text-center rounded-[22px] p-4 border shadow-[0_12px_28px_rgba(8,16,34,0.22)] cursor-pointer flex flex-col items-center justify-center gap-2.5 min-h-[110px] transition-colors`}
                    style={{
                      backgroundColor: 'var(--card)',
                      borderColor: isActive ? 'var(--gold)' : 'var(--line)',
                      boxShadow: isActive
                        ? '0 0 0 1px var(--gold), 0 14px 30px rgba(8,16,34,0.28)'
                        : undefined,
                    }}
                  >
                    <span
                      className="w-11 h-11 rounded-2xl grid place-items-center shrink-0 float-gentle"
                      style={{
                        backgroundColor: 'var(--bg)',
                        color: item.accentColor,
                        animationDelay: `${idx * 0.35}s`,
                      }}
                    >
                      {item.icon}
                    </span>

                    <div
                      className="text-[13.5px] sm:text-[14px] font-bold leading-snug"
                      style={{ color: 'var(--ink)' }}
                    >
                      {item.title}
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
