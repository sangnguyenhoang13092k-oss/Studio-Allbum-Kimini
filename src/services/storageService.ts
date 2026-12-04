import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, signInAnonymously, type Auth, type User } from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  collection,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import { APP_ID } from '../constants/defaultConfig';
import type { Album, FirebaseConfig, StudioSettings } from '../types/studio';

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
}

export async function connectFirebaseSync(
  config: FirebaseConfig,
  callbacks: {
    onSettings: (partial: Partial<StudioSettings>) => void;
    onAlbums: (albums: Album[]) => void;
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

  return { db, auth, user, unsubSettings, unsubAlbums };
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
