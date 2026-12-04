import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, signInAnonymously, type Auth, type User } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  onSnapshot,
  collection,
  increment,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import { APP_ID } from '../constants/defaultConfig';
import type {
  Album,
  AlbumViewerRecord,
  FirebaseConfig,
  OnlinePresenceRecord,
  StudioSettings,
} from '../types/studio';

const IDB_NAME = 'StudioAlbumProofingDB';
const IDB_STORE = 'workspace';
const IDB_KEY = 'master_state_v2';

export interface PersistedWorkspacePayload {
  settings: StudioSettings;
  albums: Album[];
  updatedAt: number;
}

export const StudioIndexedStore = {
  open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      if (typeof window === 'undefined' || !window.indexedDB) {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = (e) => {
        const idb = (e.target as IDBOpenDBRequest).result;
        if (!idb.objectStoreNames.contains(IDB_STORE)) {
          idb.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },

  async get(): Promise<PersistedWorkspacePayload | null> {
    try {
      const idb = await this.open();
      return await new Promise((resolve) => {
        const tx = idb.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
        req.onsuccess = () => resolve((req.result as PersistedWorkspacePayload) || null);
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  },

  async set(value: PersistedWorkspacePayload): Promise<boolean> {
    try {
      const idb = await this.open();
      return await new Promise((resolve) => {
        const tx = idb.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(value, IDB_KEY);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      });
    } catch {
      return false;
    }
  },
};

export function parseFirebaseConfigInput(rawText: string): FirebaseConfig | null {
  if (!rawText || !rawText.trim()) return null;
  const cleaned = rawText.trim();

  try {
    const direct = JSON.parse(cleaned) as Partial<FirebaseConfig>;
    if (direct && direct.projectId && direct.apiKey) {
      return direct as FirebaseConfig;
    }
  } catch {
    // try JS snippet regex extraction
  }

  const braceMatch = cleaned.match(/\{[\s\S]*\}/);
  if (!braceMatch) return null;

  const body = braceMatch[0];
  const keys: (keyof FirebaseConfig)[] = [
    'apiKey',
    'authDomain',
    'databaseURL',
    'projectId',
    'storageBucket',
    'messagingSenderId',
    'appId',
    'measurementId',
  ];
  const extracted: Partial<FirebaseConfig> = {};

  for (const k of keys) {
    const regex = new RegExp(`["']?${k}["']?\\s*:\\s*["']([^"']+)["']`);
    const m = body.match(regex);
    if (m && m[1]) {
      extracted[k] = m[1].trim();
    }
  }

  return extracted.projectId && extracted.apiKey ? (extracted as FirebaseConfig) : null;
}

export function encodeWorkspaceParam(endpointUrl: string): string {
  if (!endpointUrl) return '';
  try {
    return btoa(endpointUrl).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch {
    return '';
  }
}

export function decodeWorkspaceParam(encodedStr: string): string {
  if (!encodedStr) return '';
  try {
    let b64 = encodedStr.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const decoded = atob(b64);
    return decoded.startsWith('https://') ? decoded : '';
  } catch {
    return '';
  }
}

export async function createAutoCloudWorkspace(payload: unknown): Promise<string> {
  const body = JSON.stringify(payload);
  const providers = [
    {
      url: 'https://superjsonblob.com/api/jsonBlob',
      extractUrl: async (res: Response) => {
        const loc = res.headers.get('Location');
        if (loc) return loc.startsWith('http') ? loc : `https://superjsonblob.com${loc}`;
        const data = (await res.json().catch(() => null)) as { id?: string } | null;
        return data && data.id ? `https://superjsonblob.com/api/jsonBlob/${data.id}` : '';
      },
    },
    {
      url: 'https://jsonblob.com/api/jsonBlob',
      extractUrl: async (res: Response) => {
        const loc = res.headers.get('Location');
        if (loc) return loc.startsWith('http') ? loc : `https://jsonblob.com${loc}`;
        const blobId = res.headers.get('X-jsonblob');
        return blobId ? `https://jsonblob.com/api/jsonBlob/${blobId}` : '';
      },
    },
  ];

  for (const p of providers) {
    try {
      const res = await fetch(p.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body,
      });
      if (res.ok || res.status === 201) {
        const created = await p.extractUrl(res);
        if (created) return created;
      }
    } catch {
      // try next provider
    }
  }
  return '';
}

export async function fetchAutoCloudWorkspace(endpointUrl: string): Promise<Record<string, unknown> | null> {
  if (!endpointUrl) return null;
  try {
    const res = await fetch(endpointUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function updateAutoCloudWorkspace(endpointUrl: string, payload: unknown): Promise<boolean> {
  if (!endpointUrl) return false;
  try {
    const res = await fetch(endpointUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export interface FirebaseSyncHandles {
  db: Firestore;
  auth: Auth;
  user: User | { uid: string };
  unsubSettings: Unsubscribe;
  unsubAlbums: Unsubscribe;
  unsubViews: Unsubscribe;
  unsubPresence: Unsubscribe;
}

const LOCAL_DEVICE_KEY = 'studio_viewer_device_id_v1';
const LOCAL_VIEWS_KEY = 'studio_local_album_views_v1';
let memoryFallbackDeviceId = '';

export function getOrCreateViewerDeviceId(): string {
  if (typeof window === 'undefined') return 'server_device';
  try {
    const existing = window.localStorage.getItem(LOCAL_DEVICE_KEY);
    if (existing) return existing;
    const created = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
    window.localStorage.setItem(LOCAL_DEVICE_KEY, created);
    return created;
  } catch {
    if (!memoryFallbackDeviceId) {
      memoryFallbackDeviceId = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
    }
    return memoryFallbackDeviceId;
  }
}

export function createTabSessionId(): string {
  return `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Thiết bị Web';
  const ua = navigator.userAgent || '';
  let os = 'Máy tính';
  if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Mac OS X/i.test(ua)) os = 'macOS';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let browser = 'Trình duyệt';
  if (/Zalo/i.test(ua)) browser = 'Zalo';
  else if (/FBAN|FBAV/i.test(ua)) browser = 'Facebook';
  else if (/Edg/i.test(ua)) browser = 'Edge';
  else if (/Chrome|CriOS/i.test(ua)) browser = 'Chrome';
  else if (/Safari/i.test(ua)) browser = 'Safari';
  else if (/Firefox/i.test(ua)) browser = 'Firefox';

  return `${os} · ${browser}`;
}

export function getLocalAlbumViews(): AlbumViewerRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_VIEWS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AlbumViewerRecord[]) : [];
  } catch {
    return [];
  }
}

export function recordLocalAlbumView(albumId: string, deviceId: string): AlbumViewerRecord[] {
  const list = getLocalAlbumViews();
  const id = `${albumId}__${deviceId}`;
  const now = Date.now();
  const existingIdx = list.findIndex((item) => item.id === id);
  if (existingIdx >= 0) {
    list[existingIdx] = {
      ...list[existingIdx],
      viewHits: (list[existingIdx].viewHits || 1) + 1,
      lastViewedAt: now,
    };
  } else {
    list.push({
      id,
      albumId,
      deviceId,
      viewHits: 1,
      firstViewedAt: now,
      lastViewedAt: now,
    });
  }
  try {
    window.localStorage.setItem(LOCAL_VIEWS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage restriction
  }
  return list;
}

export async function connectFirebaseSync(
  config: FirebaseConfig,
  callbacks: {
    onSettings: (partial: Partial<StudioSettings>) => void;
    onAlbums: (albums: Album[]) => void;
    onViewerRecords?: (records: AlbumViewerRecord[]) => void;
    onPresenceRecords?: (records: OnlinePresenceRecord[]) => void;
    onError?: (err: unknown) => void;
  },
  seedOnConnect?: { settings: StudioSettings; albums: Album[] },
): Promise<FirebaseSyncHandles> {
  const appName = `studio_app_${config.projectId || 'default'}`;
  const existing = getApps().find((a) => a.name === appName);
  const app: FirebaseApp = existing || initializeApp(config, appName);

  const db = getFirestore(app);
  const auth = getAuth(app);

  let user: User | { uid: string } = { uid: 'public_studio_session' };
  try {
    const cred = await signInAnonymously(auth);
    user = cred.user;
  } catch {
    user = { uid: 'public_studio_session' };
  }

  if (seedOnConnect) {
    await saveSettingsToFirestore(db, seedOnConnect.settings);
    for (const album of seedOnConnect.albums) {
      await saveAlbumToFirestore(db, album);
    }
  }

  const settingsRef = doc(db, 'artifacts', APP_ID, 'public', 'data', 'studio_config', 'main');
  const unsubSettings = onSnapshot(
    settingsRef,
    (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        callbacks.onSettings({
          ...(data.studioName ? { studioName: String(data.studioName) } : {}),
          ...(typeof data.studioLogo === 'string' ? { studioLogo: data.studioLogo } : {}),
          ...(typeof data.studioPhone === 'string' ? { studioPhone: data.studioPhone } : {}),
          ...(typeof data.studioAddress === 'string' ? { studioAddress: data.studioAddress } : {}),
          ...(typeof data.studioContactExtra === 'string' ? { studioContactExtra: data.studioContactExtra } : {}),
          ...(data.adminPin ? { adminPin: String(data.adminPin) } : {}),
          ...(typeof data.publicSiteUrl === 'string' ? { publicSiteUrl: data.publicSiteUrl } : {}),
        });
      }
    },
    (err) => callbacks.onError?.(err),
  );

  const albumsCol = collection(db, 'artifacts', APP_ID, 'public', 'data', 'studio_albums');
  const unsubAlbums = onSnapshot(
    albumsCol,
    (snapshot) => {
      // QUAN TRỌNG: Khi snapshot rỗng (chưa có album hoặc đã xóa hết), KHÔNG tự động tạo lại album mẫu!
      if (snapshot.empty) {
        callbacks.onAlbums([]);
        return;
      }

      const loaded: Album[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        loaded.push({
          id: docSnap.id,
          code: String(d.code || docSnap.id).toUpperCase(),
          title: String(d.title || 'Album chưa đặt tên'),
          clientName: String(d.clientName || 'Khách hàng'),
          driveFolderUrl: String(d.driveFolderUrl || ''),
          portalQuota: Number(d.portalQuota ?? 1),
          albumQuota: Number(d.albumQuota ?? 10),
          photos: Array.isArray(d.photos) ? d.photos : [],
          portalSelected: Array.isArray(d.portalSelected) ? d.portalSelected : [],
          albumSelected: Array.isArray(d.albumSelected) ? d.albumSelected : [],
          photoNotes: d.photoNotes && typeof d.photoNotes === 'object' ? d.photoNotes : {},
          generalNote: String(d.generalNote || ''),
          lastSavedAt: d.lastSavedAt || null,
          updatedAt: Number(d.updatedAt || Date.now()),
        });
      });

      loaded.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      callbacks.onAlbums(loaded);
    },
    (err) => callbacks.onError?.(err),
  );

  const viewsCol = collection(db, 'artifacts', APP_ID, 'public', 'data', 'studio_album_views');
  const unsubViews = onSnapshot(
    viewsCol,
    (snapshot) => {
      const records: AlbumViewerRecord[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        if (!d.albumId) return;
        records.push({
          id: docSnap.id,
          albumId: String(d.albumId),
          deviceId: String(d.deviceId || docSnap.id),
          viewHits: Number(d.viewHits || 1),
          firstViewedAt: Number(d.firstViewedAt || d.lastViewedAt || Date.now()),
          lastViewedAt: Number(d.lastViewedAt || Date.now()),
        });
      });
      callbacks.onViewerRecords?.(records);
    },
    () => {
      // non-fatal analytics listener
    },
  );

  const presenceCol = collection(db, 'artifacts', APP_ID, 'public', 'data', 'studio_presence');
  const unsubPresence = onSnapshot(
    presenceCol,
    (snapshot) => {
      const records: OnlinePresenceRecord[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        records.push({
          id: docSnap.id,
          deviceId: String(d.deviceId || docSnap.id),
          albumId: d.albumId ? String(d.albumId) : null,
          albumCode: String(d.albumCode || ''),
          albumTitle: String(d.albumTitle || ''),
          mode: d.mode === 'admin' ? 'admin' : 'client',
          isAdmin: Boolean(d.isAdmin),
          deviceLabel: String(d.deviceLabel || 'Thiết bị Web'),
          lastSeenAt: Number(d.lastSeenAt || 0),
        });
      });
      callbacks.onPresenceRecords?.(records);
    },
    () => {
      // non-fatal presence listener
    },
  );

  return { db, auth, user, unsubSettings, unsubAlbums, unsubViews, unsubPresence };
}

export async function saveSettingsToFirestore(db: Firestore, settings: StudioSettings): Promise<void> {
  const settingsRef = doc(db, 'artifacts', APP_ID, 'public', 'data', 'studio_config', 'main');
  await setDoc(
    settingsRef,
    {
      studioName: settings.studioName,
      studioLogo: settings.studioLogo,
      studioPhone: settings.studioPhone,
      studioAddress: settings.studioAddress,
      studioContactExtra: settings.studioContactExtra,
      adminPin: settings.adminPin,
      publicSiteUrl: settings.publicSiteUrl || '',
      updatedAt: Date.now(),
    },
    { merge: true },
  );
}

export async function saveAlbumToFirestore(db: Firestore, album: Album): Promise<void> {
  const ref = doc(db, 'artifacts', APP_ID, 'public', 'data', 'studio_albums', album.id);
  await setDoc(
    ref,
    {
      ...album,
      updatedAt: Date.now(),
    },
    { merge: true },
  );
}

export async function deleteAlbumFromFirestore(db: Firestore, albumId: string): Promise<void> {
  const ref = doc(db, 'artifacts', APP_ID, 'public', 'data', 'studio_albums', albumId);
  await deleteDoc(ref);
}

export async function recordAlbumViewInFirestore(
  db: Firestore,
  albumId: string,
  deviceId: string,
): Promise<void> {
  const docId = `${albumId}__${deviceId}`;
  const ref = doc(db, 'artifacts', APP_ID, 'public', 'data', 'studio_album_views', docId);
  const now = Date.now();
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        albumId,
        deviceId,
        viewHits: 1,
        firstViewedAt: now,
        lastViewedAt: now,
      });
    } else {
      await setDoc(
        ref,
        {
          albumId,
          deviceId,
          viewHits: increment(1),
          lastViewedAt: now,
        },
        { merge: true },
      );
    }
  } catch (err) {
    console.warn('Unable to record album view in Firestore:', err);
  }
}

export async function heartbeatPresenceInFirestore(
  db: Firestore,
  record: OnlinePresenceRecord,
): Promise<void> {
  const ref = doc(db, 'artifacts', APP_ID, 'public', 'data', 'studio_presence', record.id);
  try {
    await setDoc(
      ref,
      {
        ...record,
        lastSeenAt: Date.now(),
      },
      { merge: true },
    );
  } catch {
    // ignore transient presence error
  }
}

export async function removePresenceFromFirestore(db: Firestore, sessionId: string): Promise<void> {
  const ref = doc(db, 'artifacts', APP_ID, 'public', 'data', 'studio_presence', sessionId);
  try {
    await deleteDoc(ref);
  } catch {
    // ignore
  }
}
