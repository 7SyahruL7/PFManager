import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  ArrowUpDown,
  BarChart3,
  Bell,
  CalendarClock,
  Check,
  Download,
  FileText,
  Heart,
  Home,
  LayoutTemplate,
  MoreVertical,
  PiggyBank,
  Plus,
  Target,
  Wallet,
} from 'lucide-react';
import type {
  Akun,
  AnggaranItem,
  AutoDebitRule,
  FinanceState,
  Kriteria,
  LapMode,
  Orang,
  PeriodRange,
  QuickNote,
  ThemeConfig,
  Trx,
  TrxTemplate,
  UserFilter,
  UserKey,
  UserWishlistItem,
  ViewName,
  WishlistItem,
} from './types/finance';
import {
  addDays,
  applyThemeVars,
  authUsersGet,
  buildAutoDebitTrx,
  createQuickNoteId,
  exportToExcel,
  getLoggedInUser,
  hasAuthConfigured,
  loadFromGoogleScript,
  loadState,
  loadTheme,
  processDueAutoDebits,
  saveState,
  saveTheme,
  setAuthUsersCache,
  setLoggedInUser,
  sortAkunByKode,
  today,
  uName,
} from './utils/accounting';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { auth, testConnection } from './firebase';
import {
  getUserPrivateProfile,
  pushStateDiff,
  rotateJoinCode,
  saveWorkspaceLocalAuth,
  subscribeWorkspaceState,
  type WorkspaceMeta,
} from './utils/cloudSync';
import { NominalAnimScope, useLenisSmoothScroll } from './components/Animations';
import { CloudGate } from './components/CloudGate';
import { LoginScreen } from './components/LoginScreen';
import { ReportBentoHub } from './components/ReportBentoHub';
import { HomeView } from './components/Views/HomeView';
import { NeracaSaldoView } from './components/Views/NeracaSaldoView';
import { BukuBesarView } from './components/Views/BukuBesarView';
import { JurnalView } from './components/Views/JurnalView';
import { TabunganView } from './components/Views/TabunganView';
import { WishlistView } from './components/Views/WishlistView';
import { AnggaranView, InputAnggaranModal } from './components/Views/AnggaranView';
import {
  BebanView,
  DaftarHPView,
  HutangPiutangView,
  LaporanView,
} from './components/Views/ReportViews';
import { TransactionModal } from './components/Modals/TransactionModal';
import { TemplateModal } from './components/Modals/TemplateModal';
import {
  TabunganModal,
  TransferModal,
} from './components/Modals/TransferAndTabunganModals';
import {
  AddUserWishlistModal,
  AddWishlistModal,
  AkunModal,
  DetailBBModal,
  ExportModal,
  FlowHPModal,
  KritEditModal,
  KritModal,
  OrangModal,
  PinModal,
  RenameUsersModal,
  TemaModal,
} from './components/Modals/SettingsModals';
import { AutoDebitModal } from './components/Modals/AutoDebitModal';
import { CloudSyncModal, type SyncStatus } from './components/Modals/CloudSyncModal';
import { NotifNotesModal } from './components/Modals/NotifNotesModal';

type ActiveModal =
  | null
  | {
      type: 'trx';
      mode: 'u' | 'h' | 'p';
      user: UserKey;
      editObj?: Trx | null;
      template?: TrxTemplate | null;
      quickNote?: QuickNote | null;
    }
  | { type: 'template'; user: UserKey; quickNote?: QuickNote | null }
  | { type: 'transfer'; user: UserKey; editObj?: Trx | null }
  | { type: 'tabungan'; user: UserKey }
  | { type: 'add_wishlist'; editItem?: WishlistItem | null }
  | { type: 'add_user_wishlist'; editItem?: UserWishlistItem | null }
  | { type: 'input_anggaran' }
  | { type: 'autodebit' }
  | { type: 'notif_notes' }
  | { type: 'pins'; sheet: UserKey }
  | { type: 'akun' }
  | { type: 'orang' }
  | { type: 'krit'; g: keyof Kriteria }
  | { type: 'krit_edit'; onlyTabungan?: boolean }
  | { type: 'rename_users' }
  | { type: 'export' }
  | { type: 'tema' }
  | { type: 'bb'; id: number }
  | { type: 'flow'; pid: number; kind: 'h' | 'p' }
  | { type: 'cloud_sync' };

type ActiveDialog =
  | null
  | { type: 'confirm'; title: string; msg: string; yesLabel: string; onYes: () => void }
  | { type: 'info'; title: string; msg: string }
  | { type: 'success'; msg: string };

const TITLES: Record<ViewName, string> = {
  home: 'Menu Utama',
  bb: 'Neraca Saldo',
  bb_detail: 'Buku Besar',
  jurnal: 'Keseluruhan Jurnal',
  tabungan: 'Tabungan Bersama',
  wishlist: 'Wishlist Per User',
  hp: 'Hutang & Piutang',
  lap: 'Laporan Keuangan',
  dh: 'Daftar Hutang & Piutang',
  bn: 'Beban',
  anggaran: 'Anggaran',
};

const VIEW_EXCEL_MAP: Partial<Record<ViewName, { keys: string[]; label: string }>> = {
  bb: { keys: ['bb'], label: 'Neraca-Saldo' },
  bb_detail: { keys: ['bbd'], label: 'Buku-Besar' },
  jurnal: { keys: ['trx'], label: 'Keseluruhan-Jurnal' },
  lap: { keys: ['lr', 'nr'], label: 'Laporan-Keuangan' },
  hp: { keys: ['hp'], label: 'Hutang-Piutang' },
  dh: { keys: ['hp'], label: 'Daftar-Hutang-Piutang' },
  bn: { keys: ['bn'], label: 'Laporan-Beban' },
  anggaran: { keys: ['anggaran'], label: 'Laporan-Anggaran' },
  tabungan: { keys: ['tabungan'], label: 'Tabungan-Bersama' },
  wishlist: { keys: ['wishlist'], label: 'Wishlist-Per-User' },
};

export default function App() {
  const [activeUser, setActiveUser] = useState<UserKey | null>(() =>
    hasAuthConfigured() ? getLoggedInUser() : null
  );
  const [S, setS] = useState<FinanceState>(() => loadState());
  const [theme, setTheme] = useState<ThemeConfig>(() => loadTheme());

  const [view, setView] = useState<ViewName>('home');
  const [homeSheet, setHomeSheet] = useState<UserFilter>('all');
  const [lapMode, setLapMode] = useState<LapMode>('gabung');
  const [per, setPer] = useState<PeriodRange>(() => ({
    a: today().slice(0, 8) + '01',
    b: today(),
  }));
  const [dl, setDl] = useState<{ k: 'h' | 'p'; f: 'open' | 'paid' }>({
    k: 'h',
    f: 'open',
  });

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [radOpen, setRadOpen] = useState(false);
  const [reportHubOpen, setReportHubOpen] = useState(false);
  const [radUser, setRadUser] = useState<UserKey>('A');
  const [fabRect, setFabRect] = useState<{ cx: number; cy: number }>({
    cx: 200,
    cy: 600,
  });
  const fabbRef = useRef<HTMLButtonElement | null>(null);

  const [modal, setModal] = useState<ActiveModal>(null);
  const [dialog, setDialog] = useState<ActiveDialog>(null);

  // Cloud auth & real-time Firestore sync state
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [workspaceChecked, setWorkspaceChecked] = useState(false);
  const [workspaceMeta, setWorkspaceMeta] = useState<WorkspaceMeta | null>(null);
  const [cloudHydrated, setCloudHydrated] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('synced');
  const [syncError, setSyncError] = useState('');
  const [gateError, setGateError] = useState('');
  const [checkNonce, setCheckNonce] = useState(0);

  const stateRef = useRef<FinanceState>(S);
  const lastSyncedStateRef = useRef<FinanceState>(S);
  const writeChainRef = useRef<Promise<void>>(Promise.resolve());
  const autoDebitCheckedWsRef = useRef<string | null>(null);

  useEffect(() => {
    stateRef.current = S;
  }, [S]);

  useEffect(() => {
    applyThemeVars(theme);
  }, [theme]);

  useEffect(() => {
    testConnection().then((ok) => {
      if (!ok) setSyncStatus('offline');
    });
  }, []);

  useEffect(() => {
    loadFromGoogleScript().then(({ hydrated }) => {
      if (hydrated) {
        const loaded = loadState();
        stateRef.current = loaded;
        setS(loaded);
        const t = loadTheme();
        setTheme(t);
        applyThemeVars(t);
        setActiveUser(hasAuthConfigured() ? getLoggedInUser() : null);
      }
    });
  }, []);

  // Firebase Google Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setGoogleUser(u);
      setAuthReady(true);
      if (!u) {
        setWorkspaceId(null);
        setWorkspaceMeta(null);
        setCloudHydrated(false);
        setWorkspaceChecked(true);
        setGateError('');
        autoDebitCheckedWsRef.current = null;
      } else {
        setWorkspaceChecked(false);
        setGateError('');
      }
    });
    return () => unsub();
  }, []);

  // Resolve active workspace for signed-in Google account
  useEffect(() => {
    if (!googleUser) return;
    let cancelled = false;
    setWorkspaceChecked(false);
    setGateError('');
    getUserPrivateProfile(googleUser.uid)
      .then((profile) => {
        if (cancelled) return;
        setWorkspaceId(profile?.workspaceId || null);
        setWorkspaceChecked(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setGateError(
          err instanceof Error
            ? err.message
            : 'Gagal memeriksa ruang keuangan cloud.'
        );
        setWorkspaceChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, [googleUser, checkNonce]);

  // Subscribe to real-time Firestore workspace data
  useEffect(() => {
    if (!googleUser || !workspaceId) return;
    setCloudHydrated(false);
    setGateError('');
    const unsub = subscribeWorkspaceState(workspaceId, {
      onReady: (remoteState, meta) => {
        if (meta.localAuth) {
          setAuthUsersCache(meta.localAuth);
        } else {
          const localOnly = authUsersGet();
          if (localOnly) {
            saveWorkspaceLocalAuth(workspaceId, localOnly).catch(() => {});
            meta = { ...meta, localAuth: localOnly };
          }
        }
        stateRef.current = remoteState;
        lastSyncedStateRef.current = remoteState;
        setS(remoteState);
        saveState(remoteState);
        setWorkspaceMeta(meta);
        setCloudHydrated(true);
        setSyncStatus('synced');
        setSyncError('');
      },
      onUpdate: (remoteState, meta) => {
        if (meta.localAuth) {
          setAuthUsersCache(meta.localAuth);
        }
        stateRef.current = remoteState;
        lastSyncedStateRef.current = remoteState;
        setS(remoteState);
        saveState(remoteState);
        setWorkspaceMeta(meta);
        setSyncStatus('synced');
        setSyncError('');
      },
      onError: (msg) => {
        setSyncStatus('error');
        setSyncError(msg);
        setGateError(msg);
      },
    });
    return () => unsub();
  }, [googleUser, workspaceId, checkNonce]);

  const queueCloudPush = useCallback(
    (wsId: string, prevSnap: FinanceState, nextSnap: FinanceState) => {
      setSyncStatus('syncing');
      writeChainRef.current = writeChainRef.current
        .then(async () => {
          await pushStateDiff(wsId, prevSnap, nextSnap);
          setSyncStatus('synced');
          setSyncError('');
        })
        .catch((err) => {
          setSyncStatus('error');
          setSyncError(
            err instanceof Error
              ? err.message
              : 'Gagal menyimpan perubahan ke cloud.'
          );
        });
    },
    []
  );

  const updateState = useCallback(
    (updater: (prev: FinanceState) => FinanceState) => {
      const prev = stateRef.current;
      const next = updater(prev);
      stateRef.current = next;
      saveState(next);
      setS(next);
      if (workspaceId && cloudHydrated) {
        const diffBase = lastSyncedStateRef.current;
        lastSyncedStateRef.current = next;
        queueCloudPush(workspaceId, diffBase, next);
      }
    },
    [workspaceId, cloudHydrated, queueCloudPush]
  );

  // Automatically post due auto-debits once cloud hydration completes
  useEffect(() => {
    if (!activeUser || !workspaceId || !cloudHydrated) return;
    if (autoDebitCheckedWsRef.current === workspaceId) return;
    autoDebitCheckedWsRef.current = workspaceId;
    const prev = stateRef.current;
    const res = processDueAutoDebits(prev, today());
    if (res.postedNames.length > 0) {
      stateRef.current = res.nextState;
      saveState(res.nextState);
      setS(res.nextState);
      const diffBase = lastSyncedStateRef.current;
      lastSyncedStateRef.current = res.nextState;
      queueCloudPush(workspaceId, diffBase, res.nextState);
      setDialog({
        type: 'success',
        msg: `Auto debit otomatis dicatat: ${res.postedNames.join(', ')}`,
      });
    }
  }, [activeUser, workspaceId, cloudHydrated, queueCloudPush]);

  // Smooth scrolling via Lenis + GSAP ScrollTrigger sync
  useLenisSmoothScroll(Boolean(activeUser), [
    view,
    homeSheet,
    lapMode,
    S.trx.length,
    S.wishlist.length,
    (S.userWishlist || []).length,
  ]);

  const setPerPreset = (k: 'w' | 'm' | 'l' | 'y') => {
    const iso = (x: Date) =>
      new Date(x.getTime() - x.getTimezoneOffset() * 6e4)
        .toISOString()
        .slice(0, 10);
    const d = new Date();
    const y = d.getFullYear();
    const m = d.getMonth();
    if (k === 'm') setPer({ a: iso(new Date(y, m, 1)), b: today() });
    if (k === 'l') setPer({ a: iso(new Date(y, m - 1, 1)), b: iso(new Date(y, m, 0)) });
    if (k === 'w') setPer({ a: iso(new Date(d.getTime() - 6 * 864e5)), b: today() });
    if (k === 'y') setPer({ a: `${y}-01-01`, b: today() });
  };

  const showSuccess = (msg: string) => {
    setDialog({ type: 'success', msg });
    setTimeout(() => {
      setDialog((curr) => (curr?.type === 'success' ? null : curr));
    }, 2200);
  };

  const onFabClick = () => {
    if (!activeUser) return;
    setReportHubOpen(false);
    if (radOpen) {
      setRadOpen(false);
      return;
    }
    if (fabbRef.current) {
      const r = fabbRef.current.getBoundingClientRect();
      setFabRect({ cx: r.left + r.width / 2, cy: r.top + r.height / 2 });
    }
    setRadUser(activeUser);
    setRadOpen(true);
  };

  const handleRadSelect = (kind: 'u' | 'h' | 'p' | 't' | 's' | 'tpl' | 'ad') => {
    setRadOpen(false);
    if (kind === 'tpl') {
      setModal({ type: 'template', user: radUser });
    } else if (kind === 'ad') {
      setModal({ type: 'autodebit' });
    } else if (kind === 't') {
      setModal({ type: 'transfer', user: radUser });
    } else if (kind === 's') {
      setModal({ type: 'tabungan', user: radUser });
    } else {
      setModal({ type: 'trx', mode: kind, user: radUser });
    }
  };

  const handleEditTrx = (t: Trx) => {
    const u = t.user || 'A';
    if (t.jenis === 't') {
      setModal({ type: 'transfer', user: u, editObj: t });
    } else if (t.jenis === 's') {
      setModal({ type: 'tabungan', user: u });
    } else {
      setModal({
        type: 'trx',
        mode: t.jenis === 'h' || t.jenis === 'p' ? t.jenis : 'u',
        user: u,
        editObj: t,
      });
    }
  };

  const handleDeleteTrx = (id: number) => {
    setDialog({
      type: 'confirm',
      title: 'Hapus transaksi?',
      msg: 'Transaksi ini akan dihapus dan saldo akun berubah.',
      yesLabel: 'Hapus',
      onYes: () => {
        updateState((prev) => ({
          ...prev,
          trx: prev.trx.filter((t) => t.id !== id),
        }));
      },
    });
  };

  const handleCommitTrx = (
    payload: Omit<Trx, 'id'> & { id?: number },
    msg: string
  ) => {
    const noteIdToClear = modal?.type === 'trx' ? modal.quickNote?.id : undefined;
    updateState((prev) => {
      const nextSeq = payload.id ? prev.seq : prev.seq + 1;
      const finalTrx: Trx = {
        ...payload,
        id: payload.id || nextSeq,
      };
      const exists = prev.trx.some((x) => x.id === finalTrx.id);
      return {
        ...prev,
        seq: nextSeq,
        trx: exists
          ? prev.trx.map((x) => (x.id === finalTrx.id ? finalTrx : x))
          : [...prev.trx, finalTrx],
        quickNotes: noteIdToClear
          ? prev.quickNotes.filter((n) => n.id !== noteIdToClear)
          : prev.quickNotes,
      };
    });
    setModal(null);
    showSuccess(msg);
  };

  const handleAddQuickNote = (note: Omit<QuickNote, 'id' | 'createdAt'>) => {
    updateState((prev) => {
      const nextSeq = prev.seq + 1;
      const newNote: QuickNote = {
        ...note,
        id: createQuickNoteId(nextSeq),
        createdAt: new Date().toISOString(),
      };
      return {
        ...prev,
        seq: nextSeq,
        quickNotes: [...(prev.quickNotes || []), newNote],
      };
    });
  };

  const handleDeleteQuickNote = (id: number) => {
    updateState((prev) => ({
      ...prev,
      quickNotes: (prev.quickNotes || []).filter((n) => n.id !== id),
    }));
  };

  const handleSaveAutoDebitRule = (
    rule: Omit<AutoDebitRule, 'id'> & { id?: number },
    postImmediately?: boolean
  ) => {
    const todayStr = today();
    const currYM = todayStr.slice(0, 7);
    const freq = rule.freq === 'daily' || rule.freq === 'weekly' ? rule.freq : 'monthly';
    updateState((prev) => {
      let nextSeq = rule.id ? prev.seq : prev.seq + 1;
      const defaultStart =
        !postImmediately && !rule.id
          ? addDays(todayStr, 1)
          : rule.startDate || todayStr;
      const finalRule: AutoDebitRule = {
        ...rule,
        freq,
        id: rule.id || nextSeq,
        startDate: postImmediately ? todayStr : defaultStart,
        lastPostedDate: postImmediately ? todayStr : rule.lastPostedDate,
        lastPostedMonth: postImmediately ? currYM : rule.lastPostedMonth,
      };
      const exists = (prev.autoDebits || []).some((x) => x.id === finalRule.id);
      let nextTrx = prev.trx;
      if (postImmediately) {
        nextSeq += 1;
        nextTrx = [...prev.trx, buildAutoDebitTrx(finalRule, todayStr, nextSeq)];
      }
      return {
        ...prev,
        seq: nextSeq,
        trx: nextTrx,
        autoDebits: exists
          ? prev.autoDebits.map((x) => (x.id === finalRule.id ? finalRule : x))
          : [...(prev.autoDebits || []), finalRule],
      };
    });
    showSuccess(
      postImmediately
        ? `Auto debit "${rule.nama}" disimpan & langsung dicatat`
        : `Auto debit "${rule.nama}" disimpan`
    );
  };

  const handleDeleteAutoDebitRule = (id: number) => {
    setDialog({
      type: 'confirm',
      title: 'Hapus Auto Debit?',
      msg: 'Jadwal auto debit ini akan dihapus. Transaksi yang sudah tercatat sebelumnya tetap aman.',
      yesLabel: 'Hapus',
      onYes: () => {
        updateState((prev) => ({
          ...prev,
          autoDebits: (prev.autoDebits || []).filter((r) => r.id !== id),
        }));
      },
    });
  };

  const handleToggleAutoDebitActive = (id: number) => {
    const todayStr = today();
    updateState((prev) => ({
      ...prev,
      autoDebits: (prev.autoDebits || []).map((r) => {
        if (r.id !== id) return r;
        const nextActive = !r.active;
        const freq = r.freq === 'daily' || r.freq === 'weekly' ? r.freq : 'monthly';
        return {
          ...r,
          active: nextActive,
          startDate:
            nextActive && (freq === 'daily' || freq === 'weekly')
              ? todayStr
              : r.startDate,
        };
      }),
    }));
  };

  const handleRunAutoDebitNow = (id: number) => {
    const todayStr = today();
    const currYM = todayStr.slice(0, 7);
    const rule = S.autoDebits.find((r) => r.id === id);
    if (!rule) return;
    updateState((prev) => {
      const target = prev.autoDebits.find((r) => r.id === id);
      if (!target) return prev;
      const nextSeq = prev.seq + 1;
      return {
        ...prev,
        seq: nextSeq,
        trx: [...prev.trx, buildAutoDebitTrx(target, todayStr, nextSeq)],
        autoDebits: prev.autoDebits.map((r) =>
          r.id === id
            ? {
                ...r,
                startDate:
                  r.startDate && r.startDate > todayStr ? todayStr : r.startDate,
                lastPostedDate: todayStr,
                lastPostedMonth: currYM,
              }
            : r
        ),
      };
    });
    showSuccess(`Auto debit "${rule.nama}" dicatat hari ini`);
  };

  const handleSaveTemplate = (
    tpl: Omit<TrxTemplate, 'id'> & { id?: number }
  ) => {
    updateState((prev) => {
      const nextSeq = tpl.id ? prev.seq : prev.seq + 1;
      const finalTpl: TrxTemplate = {
        ...tpl,
        id: tpl.id || nextSeq,
      };
      const exists = prev.templates.some((x) => x.id === finalTpl.id);
      return {
        ...prev,
        seq: nextSeq,
        templates: exists
          ? prev.templates.map((x) => (x.id === finalTpl.id ? finalTpl : x))
          : [...prev.templates, finalTpl],
      };
    });
  };

  const handleDeleteTemplate = (id: number) => {
    setDialog({
      type: 'confirm',
      title: 'Hapus template?',
      msg: 'Template ini akan dihapus dari daftar user.',
      yesLabel: 'Hapus',
      onYes: () => {
        updateState((prev) => ({
          ...prev,
          templates: prev.templates.filter((t) => t.id !== id),
        }));
      },
    });
  };

  const handleSaveWishlist = (
    nama: string,
    target: number,
    ket: string,
    editId?: number
  ) => {
    if (editId) {
      updateState((prev) => ({
        ...prev,
        wishlist: prev.wishlist.map((w) =>
          w.id === editId ? { ...w, nama, target, ket } : w
        ),
      }));
      showSuccess(`Target ${nama} diperbarui`);
      return;
    }
    updateState((prev) => {
      const nextSeq = prev.seq + 1;
      return {
        ...prev,
        seq: nextSeq,
        wishlist: [...prev.wishlist, { id: nextSeq, nama, target, ket }],
      };
    });
    showSuccess(`Target ${nama} ditambahkan`);
  };

  const handleDeleteWishlist = (id: number) => {
    setDialog({
      type: 'confirm',
      title: 'Hapus target?',
      msg: 'Target wishlist bersama ini akan dihapus.',
      yesLabel: 'Hapus',
      onYes: () => {
        updateState((prev) => ({
          ...prev,
          wishlist: prev.wishlist.filter((w) => w.id !== id),
        }));
      },
    });
  };

  const handleSaveUserWishlist = (payload: {
    user: UserKey;
    nama: string;
    link: string;
    target: number;
    ket: string;
    editId?: number;
  }) => {
    if (!activeUser) return;
    const owner: UserKey = activeUser;
    const { nama, link, target, ket, editId } = payload;
    if (editId) {
      updateState((prev) => ({
        ...prev,
        userWishlist: (prev.userWishlist || []).map((w) =>
          w.id === editId && (w.user || 'A') === owner
            ? { ...w, user: owner, nama, link, target, ket }
            : w
        ),
      }));
      showSuccess(`Wishlist ${nama} (${uName(S, owner)}) diperbarui`);
      return;
    }
    updateState((prev) => {
      const nextSeq = prev.seq + 1;
      return {
        ...prev,
        seq: nextSeq,
        userWishlist: [
          ...(prev.userWishlist || []),
          { id: nextSeq, user: owner, nama, link, target, ket },
        ],
      };
    });
    showSuccess(`${nama} ditambahkan ke wishlist ${uName(S, owner)}`);
  };

  const handleDeleteUserWishlist = (id: number) => {
    if (!activeUser) return;
    const targetItem = (S.userWishlist || []).find((w) => w.id === id);
    if (!targetItem || (targetItem.user || 'A') !== activeUser) return;
    setDialog({
      type: 'confirm',
      title: 'Hapus barang wishlist?',
      msg: 'Barang ini akan dihapus dari daftar wishlist Anda.',
      yesLabel: 'Hapus',
      onYes: () => {
        updateState((prev) => ({
          ...prev,
          userWishlist: (prev.userWishlist || []).filter(
            (w) => !(w.id === id && (w.user || 'A') === activeUser)
          ),
        }));
      },
    });
  };

  const handleTogglePin = (id: number, targetSheet?: UserKey) => {
    if (!activeUser) return;
    const sheet: UserKey = targetSheet || activeUser;
    if (sheet !== activeUser) return;
    updateState((prev) => {
      const cur = prev.pinsU?.[sheet] || [];
      const next = cur.includes(id)
        ? cur.filter((p) => p !== id)
        : [...cur, id];
      return {
        ...prev,
        pinsU: {
          A: prev.pinsU?.A || [],
          B: prev.pinsU?.B || [],
          [sheet]: next,
        },
      };
    });
  };

  const handleSaveAkunList = (nextAkun: Akun[], nextSeq: number) => {
    const validIds = new Set(nextAkun.map((a) => a.id));
    updateState((prev) => {
      const nextAnggaran: Record<number, AnggaranItem> = {};
      for (const [k, v] of Object.entries(prev.anggaran || {})) {
        const id = Number(k);
        if (validIds.has(id)) nextAnggaran[id] = v;
      }
      return {
        ...prev,
        seq: Math.max(prev.seq, nextSeq),
        akun: sortAkunByKode(nextAkun),
        pins: prev.pins.filter((id) => validIds.has(id)),
        pinsU: {
          A: (prev.pinsU?.A || []).filter((id) => validIds.has(id)),
          B: (prev.pinsU?.B || []).filter((id) => validIds.has(id)),
        },
        krit: {
          kas: prev.krit.kas.filter((id) => validIds.has(id)),
          hutang: prev.krit.hutang.filter((id) => validIds.has(id)),
          piutang: prev.krit.piutang.filter((id) => validIds.has(id)),
          tabungan: prev.krit.tabungan.filter((id) => validIds.has(id)),
          anggaran: (prev.krit.anggaran || []).filter((id) => validIds.has(id)),
          modalAwal: (prev.krit.modalAwal || []).filter((id) => validIds.has(id)),
        },
        anggaran: nextAnggaran,
      };
    });
    setModal(null);
    showSuccess('Daftar akun disimpan');
  };

  const handleSaveOrangList = (
    nextOrang: Orang[],
    nextSeq: number,
    newTrx: Trx[] = []
  ) => {
    updateState((prev) => ({
      ...prev,
      seq: Math.max(prev.seq, nextSeq),
      orang: nextOrang,
      trx: newTrx.length ? [...prev.trx, ...newTrx] : prev.trx,
    }));
    setModal(null);
    showSuccess(
      newTrx.length
        ? `Daftar nama & ${newTrx.length} saldo awal hutang/piutang disimpan`
        : 'Daftar nama hutang piutang disimpan'
    );
  };

  const handleSaveKrit = (nextKrit: Kriteria) => {
    updateState((prev) => ({
      ...prev,
      krit: nextKrit,
    }));
    setModal(null);
    showSuccess('Kriteria akun disimpan');
  };

  const handleSaveAnggaran = (nextAnggaran: Record<number, AnggaranItem>) => {
    updateState((prev) => ({
      ...prev,
      anggaran: nextAnggaran,
    }));
    setModal(null);
    showSuccess('Nominal anggaran disimpan');
  };

  const handleLogout = () => {
    setLoggedInUser(null);
    setDrawerOpen(false);
    setModal(null);
    setRadOpen(false);
    setReportHubOpen(false);
    setActiveUser(null);
  };

  const handleSignOutGoogle = async () => {
    setModal(null);
    setDrawerOpen(false);
    setRadOpen(false);
    setReportHubOpen(false);
    await signOut(auth);
  };

  const handleRotateJoinCode = async (): Promise<string> => {
    if (!googleUser || !workspaceId || !workspaceMeta) {
      throw new Error('Ruang cloud belum siap.');
    }
    const nextCode = await rotateJoinCode(
      googleUser,
      workspaceId,
      workspaceMeta.joinCode
    );
    setWorkspaceMeta((prev) => (prev ? { ...prev, joinCode: nextCode } : prev));
    return nextCode;
  };

  if (!authReady || (googleUser && !workspaceChecked)) {
    return (
      <CloudGate
        mode="checking"
        user={googleUser}
        onWorkspaceReady={() => {}}
      />
    );
  }

  if (!googleUser) {
    return (
      <CloudGate
        mode="unauthenticated"
        user={null}
        errorMessage={gateError}
        onWorkspaceReady={() => {}}
      />
    );
  }

  if (!workspaceId) {
    return (
      <CloudGate
        mode="needs_workspace"
        user={googleUser}
        errorMessage={gateError}
        onRetry={() => setCheckNonce((n) => n + 1)}
        onWorkspaceReady={({ workspaceId: wsId, seedMeta, seedState }) => {
          if (seedMeta) setWorkspaceMeta(seedMeta);
          if (seedState) {
            stateRef.current = seedState;
            lastSyncedStateRef.current = seedState;
            setS(seedState);
            saveState(seedState);
          }
          setWorkspaceId(wsId);
        }}
      />
    );
  }

  if (!cloudHydrated) {
    return (
      <CloudGate
        mode="hydrating"
        user={googleUser}
        errorMessage={gateError}
        onRetry={() => setCheckNonce((n) => n + 1)}
        onWorkspaceReady={() => {}}
      />
    );
  }

  if (!activeUser) {
    return (
      <LoginScreen
        userNames={S.users}
        pendingNotesCount={S.quickNotes.length}
        authUsers={workspaceMeta?.localAuth || null}
        onAuthSaved={(saved) => {
          setWorkspaceMeta((prev) => (prev ? { ...prev, localAuth: saved } : prev));
          if (workspaceId) {
            saveWorkspaceLocalAuth(workspaceId, saved).catch(() => {});
          }
        }}
        onAddQuickNote={handleAddQuickNote}
        onSuccess={(user) => {
          setActiveUser(user);
          setView('home');
          if (S.quickNotes.length > 0) {
            setModal({ type: 'notif_notes' });
          }
        }}
      />
    );
  }

  // Full 360-degree radial coordinates around the screen center!
  const radDefs: Array<{
    key: 'u' | 'h' | 't' | 's' | 'tpl' | 'ad';
    label: string;
    icon: React.ReactNode;
  }> = [
    { key: 'u', label: 'Umum', icon: <FileText size={20} /> },
    { key: 'h', label: 'Hutang/Piutang', icon: <ArrowUpDown size={20} /> },
    { key: 't', label: 'Transfer', icon: <ArrowLeftRight size={20} /> },
    { key: 's', label: 'Tabungan', icon: <PiggyBank size={20} /> },
    { key: 'tpl', label: 'Template', icon: <LayoutTemplate size={20} /> },
    { key: 'ad', label: 'Auto Debit', icon: <CalendarClock size={20} /> },
  ];
  const radItems = radDefs.map((item, idx) => ({
    ...item,
    angle: -90 + (idx * 360) / radDefs.length,
  }));

  const winW = typeof window !== 'undefined' ? window.innerWidth : 400;
  const winH = typeof window !== 'undefined' ? window.innerHeight : 720;
  const centerX = winW / 2;
  const centerY = winH / 2;
  const R = Math.min(142, Math.max(116, Math.min(winW, winH) * 0.29));

  return (
    <div className="min-h-screen" style={{ backgroundColor: 'var(--bg)' }}>
      {/* Sticky Top Header */}
      <header
        className="sticky top-0 z-10 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg) 88%, transparent)',
          borderColor: 'var(--line)',
        }}
      >
        <div className="max-w-[1160px] mx-auto flex items-center justify-between px-4 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-9 h-9 rounded-xl grid place-items-center shrink-0 shadow-sm"
              style={{ backgroundColor: 'var(--hero)', color: 'var(--gold)' }}
            >
              <Wallet size={19} className="float-gentle" />
            </span>
            <div className="min-w-0">
              <div className="font-display font-bold text-[15px] leading-tight truncate">
                Personal Financial Manager
              </div>
              <div className="text-[11.5px] truncate" style={{ color: 'var(--mut)' }}>
                Mochamad Syahrul Ramadhan · {uName(S, activeUser)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setModal({ type: 'notif_notes' })}
              aria-label="Buka notifikasi catatan sementara"
              className="relative p-2 rounded-xl cursor-pointer transition-colors hover:bg-black/5 min-w-[44px] min-h-[44px] flex items-center justify-center"
            >
              <Bell size={20} />
              {S.quickNotes.length > 0 && (
                <span
                  className="absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold font-num grid place-items-center shadow-sm"
                  style={{
                    backgroundColor: 'var(--gold)',
                    color: 'var(--hero)',
                  }}
                >
                  {S.quickNotes.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu pengaturan"
              className="p-2 rounded-xl cursor-pointer transition-colors hover:bg-black/5 min-w-[44px] min-h-[44px] flex items-center justify-center"
            >
              <MoreVertical size={21} />
            </button>
          </div>
        </div>
      </header>

      {/* Page Title, Gabung/Pisah Toggle & Direct Excel Export */}
      <div className="max-w-[1160px] mx-auto px-4 pt-4 flex justify-between items-center gap-2 flex-wrap">
        <h1 className="font-display text-[24px] sm:text-[26px] font-bold m-0">
          {TITLES[view]}
        </h1>
        <div className="flex flex-wrap items-center gap-1.5">
          {(['bb', 'bb_detail', 'lap'] as ViewName[]).includes(view) && (
            <>
              <button
                type="button"
                onClick={() => setLapMode('gabung')}
                className="rounded-xl border px-3.5 py-1.5 text-[12.5px] cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: lapMode === 'gabung' ? 'var(--hero)' : 'var(--card)',
                  borderColor: lapMode === 'gabung' ? 'var(--hero)' : 'var(--line)',
                  color: lapMode === 'gabung' ? 'var(--gold)' : 'var(--ink)',
                  fontWeight: lapMode === 'gabung' ? 700 : 500,
                }}
              >
                Gabung
              </button>
              <button
                type="button"
                onClick={() => setLapMode('pisah')}
                className="rounded-xl border px-3.5 py-1.5 text-[12.5px] cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: lapMode === 'pisah' ? 'var(--hero)' : 'var(--card)',
                  borderColor: lapMode === 'pisah' ? 'var(--hero)' : 'var(--line)',
                  color: lapMode === 'pisah' ? 'var(--gold)' : 'var(--ink)',
                  fontWeight: lapMode === 'pisah' ? 700 : 500,
                }}
              >
                Pisah ({uName(S, 'A')} | {uName(S, 'B')})
              </button>
            </>
          )}
          {VIEW_EXCEL_MAP[view] && (
            <button
              type="button"
              onClick={() => {
                const cfg = VIEW_EXCEL_MAP[view];
                if (cfg) exportToExcel(S, cfg.keys, per, cfg.label);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[12.5px] font-bold cursor-pointer whitespace-nowrap transition-opacity hover:opacity-85"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--line)',
                color: 'var(--acc)',
              }}
            >
              <Download size={14} />
              <span>Ekspor Excel</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      <main
        className={`max-w-[1160px] mx-auto px-4 pt-3.5 transition-all duration-300 ${
          radOpen || reportHubOpen ? 'scale-[0.975] -translate-y-1.5 opacity-85' : ''
        }`}
      >
        <NominalAnimScope scope={view}>
        {view === 'home' && (
          <HomeView
            S={S}
            activeUser={activeUser}
            homeSheet={homeSheet}
            setHomeSheet={setHomeSheet}
            per={per}
            setPer={setPer}
            setPerPreset={setPerPreset}
            onOpenKrit={(g) => setModal({ type: 'krit', g })}
            onOpenPinModal={(sheet) => {
              if (sheet === activeUser) setModal({ type: 'pins', sheet });
            }}
            onTogglePin={(id, sheet) => handleTogglePin(id, sheet)}
            onOpenBB={(id) => setModal({ type: 'bb', id })}
            onOpenDaftar={(k) => {
              setDl((prev) => ({ ...prev, k }));
              setView('dh');
            }}
            onOpenBeban={() => setView('bn')}
            onEditTrx={handleEditTrx}
            onDeleteTrx={handleDeleteTrx}
          />
        )}

        {view === 'bb' && (
          <NeracaSaldoView
            S={S}
            lapMode={lapMode}
            per={per}
            setPer={setPer}
            setPerPreset={setPerPreset}
            onOpenBB={(id) => setModal({ type: 'bb', id })}
          />
        )}

        {view === 'bb_detail' && <BukuBesarView S={S} lapMode={lapMode} />}

        {view === 'jurnal' && (
          <JurnalView
            S={S}
            onEditTrx={handleEditTrx}
            onDeleteTrx={handleDeleteTrx}
          />
        )}

        {view === 'tabungan' && (
          <TabunganView
            S={S}
            onOpenSetor={() => setModal({ type: 'tabungan', user: activeUser })}
            onOpenAddWishlist={() => setModal({ type: 'add_wishlist' })}
            onEditWishlist={(item) =>
              setModal({ type: 'add_wishlist', editItem: item })
            }
            onDeleteWishlist={handleDeleteWishlist}
          />
        )}

        {view === 'wishlist' && (
          <WishlistView
            S={S}
            activeUser={activeUser}
            onOpenAddWishlist={() => setModal({ type: 'add_user_wishlist' })}
            onEditWishlist={(item) => {
              if ((item.user || 'A') !== activeUser) return;
              setModal({
                type: 'add_user_wishlist',
                editItem: item,
              });
            }}
            onDeleteWishlist={handleDeleteUserWishlist}
          />
        )}

        {view === 'lap' && (
          <LaporanView
            S={S}
            lapMode={lapMode}
            per={per}
            setPer={setPer}
            setPerPreset={setPerPreset}
          />
        )}

        {view === 'hp' && (
          <HutangPiutangView
            S={S}
            dl={dl}
            setDl={setDl}
            onOpenFlow={(pid, kind) => setModal({ type: 'flow', pid, kind })}
          />
        )}

        {view === 'dh' && <DaftarHPView S={S} dl={dl} setDl={setDl} />}

        {view === 'bn' && (
          <BebanView
            S={S}
            per={per}
            setPer={setPer}
            setPerPreset={setPerPreset}
            onOpenBB={(id) => setModal({ type: 'bb', id })}
          />
        )}

        {view === 'anggaran' && (
          <AnggaranView
            S={S}
            per={per}
            setPer={setPer}
            setPerPreset={setPerPreset}
            onOpenBB={(id) => setModal({ type: 'bb', id })}
            onOpenInputAnggaran={() => setModal({ type: 'input_anggaran' })}
            onOpenKritEdit={() => setModal({ type: 'krit_edit' })}
          />
        )}
        </NominalAnimScope>
      </main>

      {/* Bottom Floating Navigation Dock: Menu Utama, +, Anggaran, Laporan, Wishlist, Tabungan */}
      <nav
        aria-label="Navigasi utama"
        className={`fixed bottom-2.5 left-2.5 right-2.5 max-w-[720px] mx-auto grid grid-cols-6 items-center gap-0.5 sm:gap-1 rounded-[26px] border px-1.5 sm:px-2 py-1.5 shadow-[0_14px_34px_rgba(10,22,46,0.34)] transition-transform ${
          radOpen || reportHubOpen ? 'z-[24]' : 'z-12'
        }`}
        style={{
          background: 'var(--herog)',
          borderColor: 'rgba(255,255,255,0.14)',
        }}
      >
        {/* 1. Menu Utama */}
        <button
          type="button"
          onClick={() => {
            setReportHubOpen(false);
            setRadOpen(false);
            setView('home');
          }}
          className="min-h-[44px] rounded-[16px] py-1 px-0.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all whitespace-nowrap"
          style={{
            color: view === 'home' && !reportHubOpen ? 'var(--gold)' : 'var(--ht)',
            opacity: view === 'home' && !reportHubOpen ? 1 : 0.8,
            fontWeight: view === 'home' && !reportHubOpen ? 700 : 500,
            backgroundColor:
              view === 'home' && !reportHubOpen ? 'rgba(255,255,255,0.14)' : 'transparent',
          }}
        >
          <Home size={16} />
          <span className="text-[9px] sm:text-[10px] leading-none">Menu Utama</span>
        </button>

        {/* 2. Tombol + (Entry Transaksi Radial) di sebelah Menu Utama */}
        <div className="flex justify-center relative z-10">
          <button
            ref={fabbRef}
            type="button"
            onClick={onFabClick}
            aria-label="Entry Transaksi"
            title="Entry Transaksi"
            className={`relative w-[44px] h-[44px] sm:w-[48px] sm:h-[48px] rounded-full -mt-3.5 grid place-items-center shadow-[0_8px_18px_rgba(0,0,0,0.34)] cursor-pointer transition-all duration-200 border-4 ${
              radOpen ? 'opacity-0 pointer-events-none scale-75' : 'opacity-100 scale-100'
            }`}
            style={{
              backgroundColor: 'var(--gold)',
              color: 'var(--hero)',
              borderColor: 'var(--bg)',
            }}
          >
            {!radOpen && (
              <motion.span
                aria-hidden="true"
                animate={{ scale: [1, 1.28, 1], opacity: [0.55, 0, 0.55] }}
                transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute -inset-1.5 rounded-full pointer-events-none"
                style={{ border: '2px solid var(--gold)' }}
              />
            )}
            <Plus size={22} strokeWidth={2.6} />
          </button>
        </div>

        {/* 3. Anggaran */}
        <button
          type="button"
          onClick={() => {
            setReportHubOpen(false);
            setRadOpen(false);
            setView('anggaran');
          }}
          className="min-h-[44px] rounded-[16px] py-1 px-0.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all whitespace-nowrap"
          style={{
            color: view === 'anggaran' && !reportHubOpen ? 'var(--gold)' : 'var(--ht)',
            opacity: view === 'anggaran' && !reportHubOpen ? 1 : 0.8,
            fontWeight: view === 'anggaran' && !reportHubOpen ? 700 : 500,
            backgroundColor:
              view === 'anggaran' && !reportHubOpen ? 'rgba(255,255,255,0.14)' : 'transparent',
          }}
        >
          <Target size={16} />
          <span className="text-[9px] sm:text-[10px] leading-none">Anggaran</span>
        </button>

        {/* 4. Tombol Laporan (Cascading Bento Grid Hub) */}
        {(() => {
          const isReportView = (
            ['bb', 'bb_detail', 'jurnal', 'hp', 'dh', 'bn', 'lap'] as ViewName[]
          ).includes(view);
          const on = reportHubOpen || isReportView;
          return (
            <button
              type="button"
              onClick={() => {
                setRadOpen(false);
                setReportHubOpen((prev) => !prev);
              }}
              aria-expanded={reportHubOpen}
              className="min-h-[44px] rounded-[16px] py-1 px-0.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all whitespace-nowrap"
              style={{
                color: on ? 'var(--gold)' : 'var(--ht)',
                opacity: on ? 1 : 0.8,
                fontWeight: on ? 700 : 500,
                backgroundColor: on ? 'rgba(255,255,255,0.14)' : 'transparent',
              }}
            >
              <BarChart3 size={16} />
              <span className="text-[9px] sm:text-[10px] leading-none">Laporan</span>
            </button>
          );
        })()}

        {/* 5. Wishlist Per User (sebelah Laporan & Tabungan) */}
        <button
          type="button"
          onClick={() => {
            setReportHubOpen(false);
            setRadOpen(false);
            setView('wishlist');
          }}
          className="min-h-[44px] rounded-[16px] py-1 px-0.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all whitespace-nowrap"
          style={{
            color: view === 'wishlist' && !reportHubOpen ? 'var(--gold)' : 'var(--ht)',
            opacity: view === 'wishlist' && !reportHubOpen ? 1 : 0.8,
            fontWeight: view === 'wishlist' && !reportHubOpen ? 700 : 500,
            backgroundColor:
              view === 'wishlist' && !reportHubOpen ? 'rgba(255,255,255,0.14)' : 'transparent',
          }}
        >
          <Heart size={16} />
          <span className="text-[9px] sm:text-[10px] leading-none">Wishlist</span>
        </button>

        {/* 6. Tabungan */}
        <button
          type="button"
          onClick={() => {
            setReportHubOpen(false);
            setRadOpen(false);
            setView('tabungan');
          }}
          className="min-h-[44px] rounded-[16px] py-1 px-0.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all whitespace-nowrap"
          style={{
            color: view === 'tabungan' && !reportHubOpen ? 'var(--gold)' : 'var(--ht)',
            opacity: view === 'tabungan' && !reportHubOpen ? 1 : 0.8,
            fontWeight: view === 'tabungan' && !reportHubOpen ? 700 : 500,
            backgroundColor:
              view === 'tabungan' && !reportHubOpen ? 'rgba(255,255,255,0.14)' : 'transparent',
          }}
        >
          <PiggyBank size={16} />
          <span className="text-[9px] sm:text-[10px] leading-none">Tabungan</span>
        </button>
      </nav>

      {/* Simplified 2x3 Bento Grid Report Hub */}
      <ReportBentoHub
        open={reportHubOpen}
        currentView={view}
        onSelectView={(v) => {
          setView(v);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onClose={() => setReportHubOpen(false)}
      />

      {/* Centered 360-degree Radial Action Menu (includes Template!) */}
      <AnimatePresence>
        {radOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setRadOpen(false);
            }}
            className="fixed inset-0 z-[25] backdrop-blur-[3px]"
            style={{ backgroundColor: 'rgba(8,16,34,0.58)' }}
          >
            <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[28]">
              <span
                className="inline-block rounded-full px-4 py-1.5 text-[12.5px] font-bold shadow-lg whitespace-nowrap"
                style={{ backgroundColor: 'var(--gold)', color: 'var(--hero)' }}
              >
                Mencatat sebagai: {uName(S, radUser)}
              </span>
            </div>

            {/* Central + button animated from bottom bar to screen center */}
            <motion.button
              type="button"
              onClick={() => setRadOpen(false)}
              aria-label="Tutup menu transaksi"
              initial={{
                left: fabRect.cx,
                top: fabRect.cy,
                rotate: 0,
                scale: 0.9,
              }}
              animate={{
                left: centerX,
                top: centerY,
                rotate: 45,
                scale: 1.08,
              }}
              exit={{
                left: fabRect.cx,
                top: fabRect.cy,
                rotate: 0,
                scale: 0.85,
              }}
              transition={{ type: 'spring', stiffness: 320, damping: 26 }}
              className="fixed -translate-x-1/2 -translate-y-1/2 w-[58px] h-[58px] rounded-full grid place-items-center shadow-[0_10px_28px_rgba(0,0,0,0.4)] cursor-pointer border-4 z-[27]"
              style={{
                backgroundColor: 'var(--gold)',
                color: 'var(--hero)',
                borderColor: 'var(--card)',
              }}
            >
              <Plus size={26} strokeWidth={2.8} />
            </motion.button>

            {/* 6 buttons orbiting 360 degrees around the centered + button */}
            {radItems.map((item, idx) => {
              const targetX = centerX + R * Math.cos((item.angle * Math.PI) / 180);
              const targetY = centerY + R * Math.sin((item.angle * Math.PI) / 180);
              return (
                <motion.div
                  key={item.key}
                  initial={{ opacity: 0, scale: 0.3, left: centerX, top: centerY }}
                  animate={{ opacity: 1, scale: 1, left: targetX, top: targetY }}
                  exit={{ opacity: 0, scale: 0.3, left: centerX, top: centerY }}
                  transition={{
                    type: 'spring',
                    stiffness: 310,
                    damping: 24,
                    delay: idx * 0.03,
                  }}
                  className="fixed -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 z-[27]"
                >
                  <button
                    type="button"
                    onClick={() => handleRadSelect(item.key)}
                    aria-label={item.label}
                    className="w-[52px] h-[52px] rounded-full grid place-items-center shadow-[0_8px_20px_rgba(0,0,0,0.34)] cursor-pointer transition-transform hover:scale-105 active:scale-95"
                    style={{ backgroundColor: 'var(--gold)', color: 'var(--hero)' }}
                  >
                    {item.icon}
                  </button>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-bold shadow whitespace-nowrap"
                    style={{ backgroundColor: 'var(--card)', color: 'var(--ink)' }}
                  >
                    {item.label}
                  </span>
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Drawer Menu (Only settings & management — no duplicated dashboard pages!) */}
      <AnimatePresence>
        {drawerOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 z-20 backdrop-blur-[2px]"
              style={{ backgroundColor: 'rgba(0,0,0,0.45)' }}
            />
            <motion.aside
              data-lenis-prevent
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              aria-label="Menu"
              className="fixed top-0 right-0 bottom-0 w-[min(310px,86vw)] z-[21] p-5 overflow-auto shadow-2xl"
              style={{ backgroundColor: 'var(--card)' }}
            >
              <div className="px-4 pb-2 text-[12px] font-bold uppercase tracking-wider" style={{ color: 'var(--mut)' }}>
                Pengaturan &amp; Data
              </div>

              {(
                [
                  ['cloud_sync', 'Sinkronisasi Perangkat'],
                  ['rename_users', 'Ubah Nama User & Password'],
                  ['akun', 'Daftar Akun (Pemilik & Impor)'],
                  ['krit', 'Kriteria Akun'],
                  ['orang', 'Daftar Nama Hutang Piutang'],
                  ['export', 'Ekspor ke Excel'],
                  ['tema', 'Tema Warna'],
                ] as const
              ).map(([action, label]) => (
                <button
                  key={action}
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    if (action === 'cloud_sync') setModal({ type: 'cloud_sync' });
                    else if (action === 'rename_users') setModal({ type: 'rename_users' });
                    else if (action === 'akun') setModal({ type: 'akun' });
                    else if (action === 'krit') setModal({ type: 'krit_edit' });
                    else if (action === 'orang') setModal({ type: 'orang' });
                    else if (action === 'export') setModal({ type: 'export' });
                    else if (action === 'tema') setModal({ type: 'tema' });
                  }}
                  className="block w-full text-left px-4 py-3 rounded-xl text-[14.5px] cursor-pointer hover:bg-[var(--bg)] transition-colors"
                >
                  {label}
                </button>
              ))}

              <hr className="my-2 border-0 border-t" style={{ borderColor: 'var(--line)' }} />

              <button
                type="button"
                onClick={handleLogout}
                className="block w-full text-left px-4 py-3 rounded-xl text-[14.5px] font-bold cursor-pointer hover:bg-[var(--bg)]"
                style={{ color: 'var(--out)' }}
              >
                Keluar
              </button>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Modal Sheet */}
      <AnimatePresence>
        {modal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setModal(null);
            }}
            className="fixed inset-0 z-30 flex items-start justify-center p-3 pt-[3vh] backdrop-blur-[2px]"
            style={{ backgroundColor: 'rgba(8,16,34,0.55)' }}
          >
            <motion.div
              data-lenis-prevent
              initial={{ opacity: 0, scale: 0.94, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 10 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-[800px] max-h-[90vh] overflow-auto custom-scroll rounded-[26px] p-4 sm:p-5 shadow-2xl"
              style={{ backgroundColor: 'var(--bg)' }}
            >
              {modal.type === 'trx' && (
                <TransactionModal
                  S={S}
                  mode={modal.mode}
                  activeUser={modal.user}
                  editObj={modal.editObj}
                  template={modal.template}
                  quickNote={modal.quickNote}
                  onClose={() => setModal(null)}
                  onCommit={handleCommitTrx}
                  onSwitchMode={(nextMode) =>
                    setModal((prev) =>
                      prev?.type === 'trx' ? { ...prev, mode: nextMode } : prev
                    )
                  }
                />
              )}

              {modal.type === 'template' && (
                <TemplateModal
                  S={S}
                  activeUser={modal.user}
                  quickNote={modal.quickNote}
                  onClose={() => setModal(null)}
                  onUseTemplate={(tpl) =>
                    setModal({
                      type: 'trx',
                      mode: 'u',
                      user: modal.user,
                      template: tpl,
                      quickNote: modal.quickNote,
                    })
                  }
                  onSaveTemplate={handleSaveTemplate}
                  onDeleteTemplate={handleDeleteTemplate}
                />
              )}

              {modal.type === 'autodebit' && (
                <AutoDebitModal
                  S={S}
                  activeUser={activeUser}
                  onSaveRule={handleSaveAutoDebitRule}
                  onDeleteRule={handleDeleteAutoDebitRule}
                  onToggleActive={handleToggleAutoDebitActive}
                  onRunNow={handleRunAutoDebitNow}
                  onClose={() => setModal(null)}
                />
              )}

              {modal.type === 'notif_notes' && (
                <NotifNotesModal
                  S={S}
                  activeUser={activeUser}
                  onCatatManual={(note) =>
                    setModal({
                      type: 'trx',
                      mode: 'u',
                      user: note.user,
                      quickNote: note,
                    })
                  }
                  onUseTemplate={(note) =>
                    setModal({
                      type: 'template',
                      user: note.user,
                      quickNote: note,
                    })
                  }
                  onDeleteNote={handleDeleteQuickNote}
                  onClose={() => setModal(null)}
                />
              )}

              {modal.type === 'transfer' && (
                <TransferModal
                  S={S}
                  activeUser={modal.user}
                  editObj={modal.editObj}
                  onClose={() => setModal(null)}
                  onSave={handleCommitTrx}
                />
              )}

              {modal.type === 'tabungan' && (
                <TabunganModal
                  S={S}
                  activeUser={modal.user}
                  onClose={() => setModal(null)}
                  onSave={handleCommitTrx}
                />
              )}

              {modal.type === 'pins' && (
                <PinModal
                  S={S}
                  sheet={modal.sheet}
                  onTogglePin={(id) => handleTogglePin(id, modal.sheet)}
                  onClose={() => setModal(null)}
                />
              )}

              {modal.type === 'add_wishlist' && (
                <AddWishlistModal
                  editItem={modal.editItem}
                  onSave={handleSaveWishlist}
                  onClose={() => setModal(null)}
                />
              )}

              {modal.type === 'add_user_wishlist' && (
                <AddUserWishlistModal
                  S={S}
                  activeUser={activeUser}
                  editItem={modal.editItem}
                  onSave={handleSaveUserWishlist}
                  onClose={() => setModal(null)}
                />
              )}

              {modal.type === 'input_anggaran' && (
                <InputAnggaranModal
                  S={S}
                  onSaveAnggaran={handleSaveAnggaran}
                  onOpenKritEdit={() => setModal({ type: 'krit_edit' })}
                  onClose={() => setModal(null)}
                />
              )}

              {modal.type === 'akun' && (
                <AkunModal
                  S={S}
                  onSaveAkunList={handleSaveAkunList}
                  onClose={() => setModal(null)}
                />
              )}

              {modal.type === 'orang' && (
                <OrangModal
                  S={S}
                  activeUser={activeUser}
                  onSaveOrangList={handleSaveOrangList}
                  onClose={() => setModal(null)}
                />
              )}

              {modal.type === 'krit' && (
                <KritModal
                  S={S}
                  g={modal.g}
                  homeSheet={homeSheet}
                  onOpenBB={(id) => setModal({ type: 'bb', id })}
                  onOpenEdit={() => setModal({ type: 'krit_edit' })}
                  onClose={() => setModal(null)}
                />
              )}

              {modal.type === 'krit_edit' && (
                <KritEditModal
                  S={S}
                  onlyTabungan={modal.onlyTabungan}
                  onSaveKrit={handleSaveKrit}
                  onClose={() => setModal(null)}
                />
              )}

              {modal.type === 'rename_users' && (
                <RenameUsersModal
                  S={S}
                  onSaveUsersAndAuth={(A, B) => {
                    updateState((prev) => ({ ...prev, users: { A, B } }));
                    const updatedAuth = authUsersGet();
                    if (updatedAuth && workspaceId) {
                      setWorkspaceMeta((prev) =>
                        prev ? { ...prev, localAuth: updatedAuth } : prev
                      );
                      saveWorkspaceLocalAuth(workspaceId, updatedAuth).catch(() => {});
                    }
                    setModal(null);
                    showSuccess(`Nama user & login diperbarui: ${A} & ${B}`);
                  }}
                  onClose={() => setModal(null)}
                />
              )}

              {modal.type === 'export' && (
                <ExportModal S={S} per={per} onClose={() => setModal(null)} />
              )}

              {modal.type === 'tema' && (
                <TemaModal
                  theme={theme}
                  onChangeTheme={(next) => {
                    setTheme(next);
                    saveTheme(next);
                    showSuccess('Tema warna disimpan');
                  }}
                  onClose={() => setModal(null)}
                />
              )}

              {modal.type === 'bb' && (
                <DetailBBModal
                  S={S}
                  akunId={modal.id}
                  onClose={() => setModal(null)}
                />
              )}

              {modal.type === 'flow' && (
                <FlowHPModal
                  S={S}
                  pid={modal.pid}
                  kind={modal.kind}
                  onClose={() => setModal(null)}
                />
              )}

              {modal.type === 'cloud_sync' && googleUser && (
                <CloudSyncModal
                  googleUser={googleUser}
                  meta={workspaceMeta}
                  syncStatus={syncStatus}
                  syncError={syncError}
                  onRotateCode={handleRotateJoinCode}
                  onSignOutGoogle={handleSignOutGoogle}
                  onClose={() => setModal(null)}
                />
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dialog Box */}
      <AnimatePresence>
        {dialog && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-45 flex items-center justify-center p-5 backdrop-blur-[2px]"
            style={{ backgroundColor: 'rgba(8,16,34,0.62)' }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-[390px] rounded-[20px] p-5 text-center border-t-4 shadow-2xl"
              style={{
                backgroundColor: 'var(--card)',
                borderTopColor: 'var(--gold)',
              }}
            >

              {dialog.type === 'confirm' && (
                <>
                  <h3 className="text-[18px] font-bold mb-1.5">{dialog.title}</h3>
                  <p className="text-[13px] mb-4" style={{ color: 'var(--mut)' }}>
                    {dialog.msg}
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setDialog(null)}
                      className="rounded-full border py-2.5 font-bold text-[14px] cursor-pointer"
                      style={{ borderColor: 'var(--line)', color: 'var(--acc)' }}
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        dialog.onYes();
                        setDialog(null);
                      }}
                      className="rounded-full py-2.5 font-bold text-[14px] text-white cursor-pointer"
                      style={{ backgroundColor: 'var(--out)' }}
                    >
                      {dialog.yesLabel}
                    </button>
                  </div>
                </>
              )}

              {dialog.type === 'info' && (
                <>
                  <h3 className="text-[18px] font-bold mb-1.5">{dialog.title}</h3>
                  <p className="text-[13px] mb-4" style={{ color: 'var(--mut)' }}>
                    {dialog.msg}
                  </p>
                  <button
                    type="button"
                    onClick={() => setDialog(null)}
                    className="w-full rounded-full py-2.5 font-bold text-[14px] cursor-pointer"
                    style={{ backgroundColor: 'var(--acc)', color: 'var(--onacc)' }}
                  >
                    Mengerti
                  </button>
                </>
              )}

              {dialog.type === 'success' && (
                <>
                  <div
                    className="w-14 h-14 rounded-full grid place-items-center mx-auto mb-3"
                    style={{ backgroundColor: 'var(--hero)', color: 'var(--gold)' }}
                  >
                    <Check size={28} strokeWidth={2.6} />
                  </div>
                  <h3 className="text-[18px] font-bold mb-1">Tersimpan</h3>
                  <p className="text-[13px] mb-4" style={{ color: 'var(--mut)' }}>
                    {dialog.msg ? (
                      <>
                        {dialog.msg}
                        <br />
                      </>
                    ) : null}
                    Saldo dan laporan sudah diperbarui.
                  </p>
                  <button
                    type="button"
                    onClick={() => setDialog(null)}
                    className="w-full rounded-full py-2.5 font-bold text-[14px] cursor-pointer"
                    style={{ backgroundColor: 'var(--acc)', color: 'var(--onacc)' }}
                  >
                    Selesai
                  </button>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
