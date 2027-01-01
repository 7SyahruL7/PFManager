import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  Akun,
  AnggaranItem,
  AutoDebitRule,
  FinanceState,
  Kriteria,
  Orang,
  QuickNote,
  Trx,
  TrxTemplate,
  UserKey,
  UserWishlistItem,
  WishlistItem,
} from '../types/finance';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  authUsersGet,
  createDefaultState,
  sortAkunByKode,
  type AuthUsersMap,
} from './accounting';

export interface UserPrivateProfile {
  uid: string;
  email: string;
  workspaceId: string;
  preferredUserKey: UserKey;
}

export interface WorkspaceMeta {
  workspaceId: string;
  ownerUid: string;
  name: string;
  joinCode: string;
  seq: number;
  users: { A: string; B: string };
  pins: number[];
  pinsU: { A: number[]; B: number[] };
  krit: Kriteria;
  anggaran: Record<number, AnggaranItem>;
  localAuth?: AuthUsersMap | null;
}

function parseLocalAuth(raw: unknown): AuthUsersMap | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as { A?: { u?: unknown; h?: unknown }; B?: { u?: unknown; h?: unknown } };
  const uA = typeof obj.A?.u === 'string' ? obj.A.u.trim() : '';
  const hA = typeof obj.A?.h === 'string' ? obj.A.h.trim() : '';
  const uB = typeof obj.B?.u === 'string' ? obj.B.u.trim() : '';
  const hB = typeof obj.B?.h === 'string' ? obj.B.h.trim() : '';
  if (!uA || !hA || !uB || !hB) return null;
  return { A: { u: uA, h: hA }, B: { u: uB, h: hB } };
}

export async function saveWorkspaceLocalAuth(
  workspaceId: string,
  localAuth: AuthUsersMap
): Promise<void> {
  const clean: AuthUsersMap = {
    A: { u: String(localAuth.A.u).slice(0, 60), h: String(localAuth.A.h).slice(0, 128) },
    B: { u: String(localAuth.B.u).slice(0, 60), h: String(localAuth.B.h).slice(0, 128) },
  };
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId), {
      localAuth: clean,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `workspaces/${workspaceId}`);
    throw err;
  }
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateJoinCode(): string {
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let suffix = '';
  for (let i = 0; i < bytes.length; i++) {
    suffix += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `PFM-${suffix}`;
}

export function normalizeJoinCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_\-]/g, '');
}

function createWorkspaceId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return 'ws_' + crypto.randomUUID().replace(/-/g, '').slice(0, 20);
  }
  return 'ws_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (!v || typeof v !== 'object') return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

function stripUndefined<T>(val: T): T {
  if (Array.isArray(val)) {
    return val.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (typeof val === 'number') {
    return (Number.isFinite(val) ? val : 0) as unknown as T;
  }
  if (isPlainObject(val)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return val;
}

function toFirestoreAnggaran(
  anggaran: Record<number, AnggaranItem>
): Record<string, AnggaranItem> {
  const out: Record<string, AnggaranItem> = {};
  for (const [k, v] of Object.entries(anggaran || {})) {
    if (v && typeof v === 'object') {
      out[String(k)] = {
        A: Number(v.A) || 0,
        B: Number(v.B) || 0,
      };
    }
  }
  return out;
}

function fromFirestoreAnggaran(raw: unknown): Record<number, AnggaranItem> {
  const out: Record<number, AnggaranItem> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const id = Number(k);
    if (Number.isFinite(id) && v && typeof v === 'object') {
      const obj = v as { A?: unknown; B?: unknown };
      out[id] = {
        A: Number(obj.A) || 0,
        B: Number(obj.B) || 0,
      };
    }
  }
  return out;
}

function sanitizeAkun(a: Akun) {
  return stripUndefined({
    id: Number(a.id) || 0,
    kode: String(a.kode || '').slice(0, 32) || '000',
    nama: String(a.nama || '').slice(0, 120) || 'Akun',
    jenis: Math.min(5, Math.max(1, Math.round(Number(a.jenis) || 1))),
    awal: Number(a.awal) || 0,
    pemilik: a.pemilik === 'A' || a.pemilik === 'B' ? a.pemilik : 'all',
  });
}

function sanitizeOrang(o: Orang) {
  return stripUndefined({
    id: Number(o.id) || 0,
    nama: String(o.nama || '').slice(0, 120) || 'Kontak',
    pemilik: o.pemilik === 'A' || o.pemilik === 'B' ? o.pemilik : 'all',
  });
}

function sanitizeTrx(t: Trx) {
  return stripUndefined({
    id: Number(t.id) || 0,
    tgl: String(t.tgl || '').slice(0, 20),
    ket: String(t.ket || '').slice(0, 500),
    jenis:
      t.jenis === 'h' || t.jenis === 'p' || t.jenis === 't' || t.jenis === 's'
        ? t.jenis
        : 'u',
    user: t.user === 'B' ? 'B' : 'A',
    orang: t.orang === null || t.orang === undefined ? null : Number(t.orang),
    no: String(t.no || '').slice(0, 80),
    ...(t.inv !== undefined ? { inv: String(t.inv).slice(0, 80) } : {}),
    ref: String(t.ref || '').slice(0, 80),
    ...(t.hp ? { hp: stripUndefined(t.hp) } : {}),
    ...(t.tf ? { tf: stripUndefined(t.tf) } : {}),
    rows: Array.isArray(t.rows) ? t.rows.slice(0, 100).map((r) => ({
      a: Number(r.a) || 0,
      d: Number(r.d) || 0,
      k: Number(r.k) || 0,
    })) : [],
  });
}

function sanitizeWishlist(w: WishlistItem) {
  return stripUndefined({
    id: Number(w.id) || 0,
    nama: String(w.nama || '').slice(0, 150) || 'Target',
    target: Math.max(0, Number(w.target) || 0),
    ket: String(w.ket || '').slice(0, 400),
  });
}

function sanitizeUserWishlist(w: UserWishlistItem) {
  return stripUndefined({
    id: Number(w.id) || 0,
    user: w.user === 'B' ? 'B' : 'A',
    nama: String(w.nama || '').slice(0, 150) || 'Barang',
    link: String(w.link || '').slice(0, 600),
    target: Math.max(0, Number(w.target) || 0),
    ket: String(w.ket || '').slice(0, 400),
  });
}

function sanitizeTemplate(t: TrxTemplate) {
  return stripUndefined({
    id: Number(t.id) || 0,
    user: t.user === 'B' ? 'B' : 'A',
    nama: String(t.nama || '').slice(0, 120) || 'Template',
    ket: String(t.ket || '').slice(0, 400),
    rows: Array.isArray(t.rows)
      ? t.rows.slice(0, 60).map((r) => ({
          akunId: Number(r.akunId) || 0,
          side: r.side === 'k' ? 'k' : 'd',
        }))
      : [],
  });
}

function sanitizeAutoDebit(r: AutoDebitRule) {
  return stripUndefined({
    id: Number(r.id) || 0,
    nama: String(r.nama || '').slice(0, 120) || 'Auto Debit',
    ...(r.freq ? { freq: r.freq === 'daily' || r.freq === 'weekly' ? r.freq : 'monthly' } : {}),
    day: Math.min(31, Math.max(1, Number(r.day) || 1)),
    ...(r.weekday !== undefined ? { weekday: Math.min(6, Math.max(0, Math.round(Number(r.weekday) || 0))) } : {}),
    user: r.user === 'B' ? 'B' : 'A',
    ket: String(r.ket || '').slice(0, 400),
    rows: Array.isArray(r.rows)
      ? r.rows.slice(0, 60).map((x) => ({
          a: Number(x.a) || 0,
          d: Number(x.d) || 0,
          k: Number(x.k) || 0,
        }))
      : [],
    active: r.active !== false,
    ...(r.startDate !== undefined ? { startDate: String(r.startDate).slice(0, 20) } : {}),
    ...(r.lastPostedDate !== undefined ? { lastPostedDate: String(r.lastPostedDate).slice(0, 20) } : {}),
    ...(r.lastPostedMonth !== undefined ? { lastPostedMonth: String(r.lastPostedMonth).slice(0, 20) } : {}),
  });
}

function sanitizeQuickNote(n: QuickNote) {
  return stripUndefined({
    id: Number(n.id) || 0,
    user: n.user === 'B' ? 'B' : 'A',
    tgl: String(n.tgl || '').slice(0, 20),
    ket: String(n.ket || '').slice(0, 300) || 'Catatan',
    nominal: Math.max(0, Number(n.nominal) || 0),
    createdAt: String(n.createdAt || new Date().toISOString()).slice(0, 40),
  });
}

function normalizeMetaPayload(state: FinanceState) {
  return {
    seq: Math.max(0, Number(state.seq) || 0),
    users: {
      A: String(state.users?.A || 'User A').slice(0, 60),
      B: String(state.users?.B || 'User B').slice(0, 60),
    },
    pins: Array.isArray(state.pins) ? state.pins.slice(0, 200) : [],
    pinsU: {
      A: Array.isArray(state.pinsU?.A) ? state.pinsU.A.slice(0, 200) : [],
      B: Array.isArray(state.pinsU?.B) ? state.pinsU.B.slice(0, 200) : [],
    },
    krit: {
      kas: Array.isArray(state.krit?.kas) ? state.krit.kas.slice(0, 200) : [],
      hutang: Array.isArray(state.krit?.hutang) ? state.krit.hutang.slice(0, 200) : [],
      piutang: Array.isArray(state.krit?.piutang) ? state.krit.piutang.slice(0, 200) : [],
      tabungan: Array.isArray(state.krit?.tabungan) ? state.krit.tabungan.slice(0, 200) : [],
      anggaran: Array.isArray(state.krit?.anggaran) ? state.krit.anggaran.slice(0, 200) : [],
      modalAwal: Array.isArray(state.krit?.modalAwal) ? state.krit.modalAwal.slice(0, 200) : [],
    },
    anggaran: toFirestoreAnggaran(state.anggaran || {}),
  };
}

export async function getUserPrivateProfile(
  uid: string
): Promise<UserPrivateProfile | null> {
  const path = `users/${uid}/private/info`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
    if (!snap.exists()) return null;
    const d = snap.data();
    if (!d?.workspaceId) return null;
    return {
      uid: String(d.uid || uid),
      email: String(d.email || ''),
      workspaceId: String(d.workspaceId),
      preferredUserKey: d.preferredUserKey === 'B' ? 'B' : 'A',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
    throw err;
  }
}

export async function createWorkspaceWithSeed(
  user: User,
  workspaceName: string,
  seedState: FinanceState
): Promise<{ workspaceId: string; joinCode: string; meta: WorkspaceMeta }> {
  const workspaceId = createWorkspaceId();
  const joinCode = generateJoinCode();
  const cleanName = workspaceName.trim().slice(0, 100) || 'Keuangan Keluarga';
  const email = user.email || '';
  const metaPayload = normalizeMetaPayload(seedState);
  const existingLocalAuth = authUsersGet();

  // Batch 1: workspace + owner membership + join code + user private profile
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'workspaces', workspaceId), {
      ownerUid: user.uid,
      name: cleanName,
      joinCode,
      ...metaPayload,
      ...(existingLocalAuth ? { localAuth: existingLocalAuth } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'workspaces', workspaceId, 'members', user.uid), {
      uid: user.uid,
      role: 'owner',
      userKey: 'A',
      joinCode,
      joinedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'joinCodes', joinCode), {
      code: joinCode,
      workspaceId,
      ownerUid: user.uid,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', user.uid, 'private', 'info'), {
      uid: user.uid,
      email,
      workspaceId,
      preferredUserKey: 'A',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `workspaces/${workspaceId}`);
    throw err;
  }

  // Batch 2+: seed subcollections (membership doc now exists in DB)
  const empty = createDefaultState();
  empty.akun = [];
  empty.orang = [];
  empty.trx = [];
  empty.wishlist = [];
  empty.userWishlist = [];
  empty.templates = [];
  empty.autoDebits = [];
  empty.quickNotes = [];
  await pushStateDiff(workspaceId, empty, seedState, { skipMeta: true });

  return {
    workspaceId,
    joinCode,
    meta: {
      workspaceId,
      ownerUid: user.uid,
      name: cleanName,
      joinCode,
      ...metaPayload,
      localAuth: existingLocalAuth,
    },
  };
}

export async function joinWorkspaceByCode(
  user: User,
  rawCode: string,
  userKey: UserKey
): Promise<{ workspaceId: string }> {
  const code = normalizeJoinCode(rawCode);
  if (code.length < 6 || code.length > 20) {
    throw new Error('Format Kode Sambung tidak valid.');
  }
  const codePath = `joinCodes/${code}`;
  let workspaceId = '';
  try {
    const codeSnap = await getDoc(doc(db, 'joinCodes', code));
    if (!codeSnap.exists()) {
      throw new Error('Kode Sambung tidak ditemukan. Periksa kembali kode dari pemilik ruang.');
    }
    workspaceId = String(codeSnap.data()?.workspaceId || '');
    if (!workspaceId) {
      throw new Error('Data Kode Sambung tidak valid.');
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, codePath);
    throw err;
  }

  try {
    const memberRef = doc(db, 'workspaces', workspaceId, 'members', user.uid);
    const existingMember = await getDoc(memberRef).catch(() => null);
    if (!existingMember || !existingMember.exists()) {
      await setDoc(memberRef, {
        uid: user.uid,
        role: 'member',
        userKey,
        joinCode: code,
        joinedAt: serverTimestamp(),
      });
    }
    await setDoc(doc(db, 'users', user.uid, 'private', 'info'), {
      uid: user.uid,
      email: user.email || '',
      workspaceId,
      preferredUserKey: userKey,
      updatedAt: serverTimestamp(),
    });
    return { workspaceId };
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.WRITE,
      `workspaces/${workspaceId}/members/${user.uid}`
    );
    throw new Error(
      'Gagal bergabung ke ruang. Pastikan Kode Sambung benar dan masih berlaku.'
    );
  }
}

export async function rotateJoinCode(
  user: User,
  workspaceId: string,
  oldCode: string
): Promise<string> {
  const newCode = generateJoinCode();
  try {
    const batch = writeBatch(db);
    if (oldCode && oldCode !== newCode) {
      batch.delete(doc(db, 'joinCodes', oldCode));
    }
    batch.update(doc(db, 'workspaces', workspaceId), {
      joinCode: newCode,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'joinCodes', newCode), {
      code: newCode,
      workspaceId,
      ownerUid: user.uid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return newCode;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `workspaces/${workspaceId}`);
    throw err;
  }
}

export async function unlinkLocalWorkspace(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'private', 'info'));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/private/info`);
  }
}

type DiffOp =
  | { kind: 'set'; col: string; docId: string; data: Record<string, unknown> }
  | { kind: 'delete'; col: string; docId: string };

function diffCollection<T extends { id: number }>(
  colName: string,
  prevList: T[],
  nextList: T[],
  sanitize: (item: T) => Record<string, unknown>
): DiffOp[] {
  const ops: DiffOp[] = [];
  const prevMap = new Map<string, string>();
  for (const item of prevList || []) {
    const docId = String(item.id);
    prevMap.set(docId, JSON.stringify(sanitize(item)));
  }
  const nextIds = new Set<string>();
  for (const item of nextList || []) {
    const docId = String(item.id);
    nextIds.add(docId);
    const clean = sanitize(item);
    const serialized = JSON.stringify(clean);
    if (prevMap.get(docId) !== serialized) {
      ops.push({ kind: 'set', col: colName, docId, data: clean });
    }
  }
  for (const oldId of prevMap.keys()) {
    if (!nextIds.has(oldId)) {
      ops.push({ kind: 'delete', col: colName, docId: oldId });
    }
  }
  return ops;
}

export async function pushStateDiff(
  workspaceId: string,
  prev: FinanceState,
  next: FinanceState,
  opts?: { skipMeta?: boolean }
): Promise<boolean> {
  const ops: DiffOp[] = [
    ...diffCollection('accounts', prev.akun || [], next.akun || [], sanitizeAkun),
    ...diffCollection('contacts', prev.orang || [], next.orang || [], sanitizeOrang),
    ...diffCollection('transactions', prev.trx || [], next.trx || [], sanitizeTrx),
    ...diffCollection('wishlist', prev.wishlist || [], next.wishlist || [], sanitizeWishlist),
    ...diffCollection(
      'userWishlist',
      prev.userWishlist || [],
      next.userWishlist || [],
      sanitizeUserWishlist
    ),
    ...diffCollection('templates', prev.templates || [], next.templates || [], sanitizeTemplate),
    ...diffCollection('autoDebits', prev.autoDebits || [], next.autoDebits || [], sanitizeAutoDebit),
    ...diffCollection('quickNotes', prev.quickNotes || [], next.quickNotes || [], sanitizeQuickNote),
  ];

  const prevMeta = normalizeMetaPayload(prev);
  const nextMeta = normalizeMetaPayload(next);
  const metaChanged =
    !opts?.skipMeta && JSON.stringify(prevMeta) !== JSON.stringify(nextMeta);

  if (!metaChanged && ops.length === 0) return false;

  const CHUNK_SIZE = 400;
  try {
    if (metaChanged) {
      const metaBatch = writeBatch(db);
      metaBatch.update(doc(db, 'workspaces', workspaceId), {
        ...nextMeta,
        updatedAt: serverTimestamp(),
      });
      const head = ops.slice(0, CHUNK_SIZE - 1);
      for (const op of head) {
        const ref = doc(db, 'workspaces', workspaceId, op.col, op.docId);
        if (op.kind === 'set') {
          metaBatch.set(ref, { ...op.data, updatedAt: serverTimestamp() });
        } else {
          metaBatch.delete(ref);
        }
      }
      await metaBatch.commit();
      for (let i = head.length; i < ops.length; i += CHUNK_SIZE) {
        const chunk = ops.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(db);
        for (const op of chunk) {
          const ref = doc(db, 'workspaces', workspaceId, op.col, op.docId);
          if (op.kind === 'set') {
            batch.set(ref, { ...op.data, updatedAt: serverTimestamp() });
          } else {
            batch.delete(ref);
          }
        }
        await batch.commit();
      }
    } else {
      for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
        const chunk = ops.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(db);
        for (const op of chunk) {
          const ref = doc(db, 'workspaces', workspaceId, op.col, op.docId);
          if (op.kind === 'set') {
            batch.set(ref, { ...op.data, updatedAt: serverTimestamp() });
          } else {
            batch.delete(ref);
          }
        }
        await batch.commit();
      }
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `workspaces/${workspaceId}`);
    throw err;
  }
}

export interface WorkspaceSubscriptionHandlers {
  onReady: (state: FinanceState, meta: WorkspaceMeta) => void;
  onUpdate: (state: FinanceState, meta: WorkspaceMeta) => void;
  onError: (message: string, raw: unknown) => void;
}

export function subscribeWorkspaceState(
  workspaceId: string,
  handlers: WorkspaceSubscriptionHandlers
): Unsubscribe {
  const loaded = new Set<string>();
  const TOTAL_STREAMS = 9;
  let readyEmitted = false;

  const base = createDefaultState();
  let meta: WorkspaceMeta = {
    workspaceId,
    ownerUid: '',
    name: 'Keuangan Keluarga',
    joinCode: '',
    seq: base.seq,
    users: { ...base.users },
    pins: [...base.pins],
    pinsU: { A: [], B: [] },
    krit: { ...base.krit },
    anggaran: {},
  };

  let akun: Akun[] = [];
  let orang: Orang[] = [];
  let trx: Trx[] = [];
  let wishlist: WishlistItem[] = [];
  let userWishlist: UserWishlistItem[] = [];
  let templates: TrxTemplate[] = [];
  let autoDebits: AutoDebitRule[] = [];
  let quickNotes: QuickNote[] = [];

  const emit = (streamKey: string) => {
    loaded.add(streamKey);
    const merged: FinanceState = {
      akun: sortAkunByKode(akun),
      orang: [...orang].sort((a, b) => a.id - b.id),
      trx: [...trx].sort((a, b) => a.tgl.localeCompare(b.tgl) || a.id - b.id),
      pins: meta.pins,
      pinsU: meta.pinsU,
      wishlist: [...wishlist].sort((a, b) => a.id - b.id),
      userWishlist: [...userWishlist].sort((a, b) => a.id - b.id),
      templates: [...templates].sort((a, b) => a.id - b.id),
      seq: meta.seq,
      users: meta.users,
      krit: meta.krit,
      anggaran: meta.anggaran,
      autoDebits: [...autoDebits].sort((a, b) => a.id - b.id),
      quickNotes: [...quickNotes].sort((a, b) => a.id - b.id),
    };
    if (!readyEmitted && loaded.size >= TOTAL_STREAMS) {
      readyEmitted = true;
      handlers.onReady(merged, { ...meta });
    } else if (readyEmitted) {
      handlers.onUpdate(merged, { ...meta });
    }
  };

  const onErr = (path: string, op: OperationType) => (err: unknown) => {
    handleFirestoreError(err, op, path);
    const msg =
      err instanceof Error && err.message.includes('permission')
        ? 'Akses ke ruang keuangan ditolak. Coba sambung ulang dengan Kode Sambung.'
        : 'Gagal menyinkronkan data dari cloud.';
    handlers.onError(msg, err);
  };

  const unsubs: Unsubscribe[] = [];

  unsubs.push(
    onSnapshot(
      doc(db, 'workspaces', workspaceId),
      (snap) => {
        if (!snap.exists()) {
          handlers.onError('Ruang keuangan tidak ditemukan atau sudah dihapus.', null);
          return;
        }
        const d = snap.data();
        meta = {
          workspaceId,
          ownerUid: String(d.ownerUid || ''),
          name: String(d.name || 'Keuangan Keluarga'),
          joinCode: String(d.joinCode || ''),
          seq: Number(d.seq) || 20,
          users: {
            A: String(d.users?.A || 'User A'),
            B: String(d.users?.B || 'User B'),
          },
          pins: Array.isArray(d.pins) ? d.pins : [],
          pinsU: {
            A: Array.isArray(d.pinsU?.A) ? d.pinsU.A : [],
            B: Array.isArray(d.pinsU?.B) ? d.pinsU.B : [],
          },
          krit: {
            kas: Array.isArray(d.krit?.kas) ? d.krit.kas : [],
            hutang: Array.isArray(d.krit?.hutang) ? d.krit.hutang : [],
            piutang: Array.isArray(d.krit?.piutang) ? d.krit.piutang : [],
            tabungan: Array.isArray(d.krit?.tabungan) ? d.krit.tabungan : [],
            anggaran: Array.isArray(d.krit?.anggaran) ? d.krit.anggaran : [],
            modalAwal: Array.isArray(d.krit?.modalAwal) ? d.krit.modalAwal : [],
          },
          anggaran: fromFirestoreAnggaran(d.anggaran),
          localAuth: parseLocalAuth(d.localAuth),
        };
        emit('meta');
      },
      onErr(`workspaces/${workspaceId}`, OperationType.GET)
    )
  );

  const subCol = <T,>(
    name: string,
    maxDocs: number,
    assign: (items: T[]) => void,
    parse: (raw: Record<string, unknown>) => T
  ) => {
    const colPath = `workspaces/${workspaceId}/${name}`;
    unsubs.push(
      onSnapshot(
        query(collection(db, 'workspaces', workspaceId, name), limit(maxDocs)),
        (snap) => {
          const items: T[] = [];
          snap.forEach((docSnap) => {
            const data = docSnap.data() as Record<string, unknown>;
            items.push(parse(data));
          });
          assign(items);
          emit(name);
        },
        onErr(colPath, OperationType.LIST)
      )
    );
  };

  subCol<Akun>('accounts', 300, (v) => (akun = v), (d) => ({
    id: Number(d.id) || 0,
    kode: String(d.kode || ''),
    nama: String(d.nama || ''),
    jenis: (Math.min(5, Math.max(1, Number(d.jenis) || 1)) as Akun['jenis']),
    awal: Number(d.awal) || 0,
    pemilik: d.pemilik === 'A' || d.pemilik === 'B' ? d.pemilik : 'all',
  }));

  subCol<Orang>('contacts', 300, (v) => (orang = v), (d) => ({
    id: Number(d.id) || 0,
    nama: String(d.nama || ''),
    pemilik: d.pemilik === 'A' || d.pemilik === 'B' ? d.pemilik : 'all',
  }));

  subCol<Trx>('transactions', 1500, (v) => (trx = v), (d) => ({
    id: Number(d.id) || 0,
    tgl: String(d.tgl || ''),
    ket: String(d.ket || ''),
    jenis: (d.jenis === 'h' || d.jenis === 'p' || d.jenis === 't' || d.jenis === 's' ? d.jenis : 'u'),
    user: d.user === 'B' ? 'B' : 'A',
    orang: d.orang === null || d.orang === undefined ? null : Number(d.orang),
    no: String(d.no || ''),
    ...(typeof d.inv === 'string' ? { inv: d.inv } : {}),
    ref: String(d.ref || ''),
    ...(d.hp && typeof d.hp === 'object' ? { hp: d.hp as Trx['hp'] } : {}),
    ...(d.tf && typeof d.tf === 'object' ? { tf: d.tf as Trx['tf'] } : {}),
    rows: Array.isArray(d.rows) ? (d.rows as Trx['rows']) : [],
  }));

  subCol<WishlistItem>('wishlist', 200, (v) => (wishlist = v), (d) => ({
    id: Number(d.id) || 0,
    nama: String(d.nama || ''),
    target: Number(d.target) || 0,
    ket: typeof d.ket === 'string' ? d.ket : '',
  }));

  subCol<UserWishlistItem>('userWishlist', 300, (v) => (userWishlist = v), (d) => ({
    id: Number(d.id) || 0,
    user: d.user === 'B' ? 'B' : 'A',
    nama: String(d.nama || ''),
    link: typeof d.link === 'string' ? d.link : '',
    target: Number(d.target) || 0,
    ket: typeof d.ket === 'string' ? d.ket : '',
  }));

  subCol<TrxTemplate>('templates', 200, (v) => (templates = v), (d) => ({
    id: Number(d.id) || 0,
    user: d.user === 'B' ? 'B' : 'A',
    nama: String(d.nama || ''),
    ket: typeof d.ket === 'string' ? d.ket : '',
    rows: Array.isArray(d.rows) ? (d.rows as TrxTemplate['rows']) : [],
  }));

  subCol<AutoDebitRule>('autoDebits', 200, (v) => (autoDebits = v), (d) => ({
    id: Number(d.id) || 0,
    nama: String(d.nama || ''),
    freq: d.freq === 'daily' || d.freq === 'weekly' ? d.freq : 'monthly',
    day: Math.min(31, Math.max(1, Number(d.day) || 1)),
    weekday: typeof d.weekday === 'number' ? d.weekday : 1,
    user: d.user === 'B' ? 'B' : 'A',
    ket: typeof d.ket === 'string' ? d.ket : '',
    rows: Array.isArray(d.rows) ? (d.rows as AutoDebitRule['rows']) : [],
    active: d.active !== false,
    ...(typeof d.startDate === 'string' ? { startDate: d.startDate } : {}),
    ...(typeof d.lastPostedDate === 'string' ? { lastPostedDate: d.lastPostedDate } : {}),
    ...(typeof d.lastPostedMonth === 'string' ? { lastPostedMonth: d.lastPostedMonth } : {}),
  }));

  subCol<QuickNote>('quickNotes', 200, (v) => (quickNotes = v), (d) => ({
    id: Number(d.id) || 0,
    user: d.user === 'B' ? 'B' : 'A',
    tgl: String(d.tgl || ''),
    ket: String(d.ket || ''),
    nominal: Number(d.nominal) || 0,
    createdAt: String(d.createdAt || ''),
  }));

  return () => {
    for (const unsub of unsubs) {
      unsub();
    }
  };
}
