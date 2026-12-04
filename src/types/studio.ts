export interface Photo {
  id: string;
  name: string;
  url: string;
  driveFileId?: string | null;
  needsRealName?: boolean;
}

export interface Album {
  id: string;
  code: string;
  title: string;
  clientName: string;
  driveFolderUrl: string;
  portalQuota: number;
  albumQuota: number;
  photos: Photo[];
  portalSelected: string[];
  albumSelected: string[];
  photoNotes: Record<string, string>;
  generalNote: string;
  lastSavedAt: string | null;
  updatedAt: number;
}

export interface FirebaseConfig {
  apiKey: string;
  authDomain?: string;
  databaseURL?: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  measurementId?: string;
}

export interface StudioSettings {
  studioName: string;
  studioLogo: string;
  studioPhone: string;
  studioAddress: string;
  studioContactExtra: string;
  adminPin: string;
  publicSiteUrl: string;
  cloudWorkspaceUrl: string;
  firebaseConfig: FirebaseConfig | null;
}

export type ViewMode = 'client' | 'admin';

export type ClientFilter = 'all' | 'portal' | 'album' | 'unselected' | 'notes';

export type GridAspect = '4/3' | 'square' | 'auto';

export type ToastType = 'success' | 'warning' | 'error' | 'info';

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

export interface AlbumViewerRecord {
  id: string;
  albumId: string;
  deviceId: string;
  viewHits: number;
  firstViewedAt: number;
  lastViewedAt: number;
}

export interface OnlinePresenceRecord {
  id: string;
  deviceId: string;
  albumId: string | null;
  albumCode: string;
  albumTitle: string;
  mode: ViewMode;
  isAdmin: boolean;
  deviceLabel: string;
  lastSeenAt: number;
}
