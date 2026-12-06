import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Firestore } from 'firebase/firestore';
import { INITIAL_STUDIO_SETTINGS } from './constants/defaultConfig';
import {
  connectFirebaseSync,
  createAutoCloudWorkspace,
  createTabSessionId,
  decodeWorkspaceParam,
  deleteAlbumFromFirestore,
  detectDeviceLabel,
  fetchAutoCloudWorkspace,
  getLocalAlbumViews,
  getOrCreateViewerDeviceId,
  heartbeatPresenceInFirestore,
  recordAlbumViewInFirestore,
  recordLocalAlbumView,
  removePresenceFromFirestore,
  saveAlbumToFirestore,
  saveSettingsToFirestore,
  StudioIndexedStore,
  updateAutoCloudWorkspace,
  type FirebaseSyncHandles,
} from './services/storageService';
import {
  buildFullReportText,
  copyTextToClipboard,
  downloadConfiguredJsonBackup,
  downloadPhotoWithStudioBanner,
} from './utils/imageExport';
import { syncDocumentBrand } from './utils/documentBrand';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { ClientCodeGateView, ClientNoAlbumsView } from './components/ClientViews';
import { ClientGallery } from './components/ClientGallery';
import { LightboxModal } from './components/LightboxModal';
import { AdminDashboard } from './components/AdminDashboard';
import { AlbumEditorModal } from './components/AlbumEditorModal';
import {
  ClearSelectionsModal,
  DeleteAlbumModal,
  DriveHelpModal,
  GeneralNoteModal,
  PhotoNoteModal,
  PinLoginModal,
  SitesGuideModal,
  StudioBrandingModal,
} from './components/StudioModals';
import { ToastContainer } from './components/ToastContainer';
import type {
  Album,
  AlbumViewerRecord,
  FirebaseConfig,
  OnlinePresenceRecord,
  Photo,
  StudioSettings,
  ToastItem,
  ToastType,
  ViewMode,
} from './types/studio';

export default function App() {
  const [settings, setSettings] = useState<StudioSettings>(INITIAL_STUDIO_SETTINGS);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [activeAlbumId, setActiveAlbumId] = useState<string | null>(null);
  const [unlockedAlbumId, setUnlockedAlbumId] = useState<string | null>(null);
  const [urlGateError, setUrlGateError] = useState<string>('');

  const [mode, setMode] = useState<ViewMode>('client');
  const [adminAuthenticated, setAdminAuthenticated] = useState(false);
  const [isCloudConnected, setIsCloudConnected] = useState(false);
  const [syncLabel, setSyncLabel] = useState('Đang kết nối...');
  const [isHydrated, setIsHydrated] = useState(false);

  const [hasUnsavedClientChanges, setHasUnsavedClientChanges] = useState(false);
  const [isSavingClient, setIsSavingClient] = useState(false);

  // Modal states
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [lightboxPhotoIndex, setLightboxPhotoIndex] = useState<number | null>(null);
  const [editingNotePhotoId, setEditingNotePhotoId] = useState<string | null>(null);
  const [isGeneralNoteOpen, setIsGeneralNoteOpen] = useState(false);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isCreatingNewAlbum, setIsCreatingNewAlbum] = useState(false);
  const [isBrandingOpen, setIsBrandingOpen] = useState(false);
  const [deleteTargetAlbum, setDeleteTargetAlbum] = useState<Album | null>(null);
  const [clearSelectionsTarget, setClearSelectionsTarget] = useState<'portal' | 'album' | 'all' | null>(null);
  const [isDriveHelpOpen, setIsDriveHelpOpen] = useState(false);
  const [isSitesGuideOpen, setIsSitesGuideOpen] = useState(false);

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [viewerRecords, setViewerRecords] = useState<AlbumViewerRecord[]>(() => getLocalAlbumViews());
  const [presenceRecords, setPresenceRecords] = useState<OnlinePresenceRecord[]>([]);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  const dbRef = useRef<Firestore | null>(null);
  const fbHandlesRef = useRef<FirebaseSyncHandles | null>(null);
  const settingsRef = useRef<StudioSettings>(settings);
  const albumsRef = useRef<Album[]>(albums);
  const requestedAlbumParamRef = useRef<string>('');
  const deviceIdRef = useRef<string>(getOrCreateViewerDeviceId());
  const tabSessionIdRef = useRef<string>(createTabSessionId());
  const deviceLabelRef = useRef<string>(detectDeviceLabel());
  const recordedViewAlbumIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    albumsRef.current = albums;
  }, [albums]);

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const persistLocalSnapshot = useCallback(async (nextSettings: StudioSettings, nextAlbums: Album[]) => {
    await StudioIndexedStore.set({
      settings: nextSettings,
      albums: nextAlbums,
      updatedAt: Date.now(),
    });
  }, []);

  const syncAlbumSelectionState = useCallback((loadedAlbums: Album[]) => {
    setAlbums(loadedAlbums);

    if (loadedAlbums.length === 0) {
      setActiveAlbumId(null);
      setUnlockedAlbumId(null);
      return;
    }

    setActiveAlbumId((prev) => {
      if (prev && loadedAlbums.some((a) => a.id === prev)) return prev;
      return loadedAlbums[0].id;
    });

    const urlCode = requestedAlbumParamRef.current;
    if (urlCode) {
      const upper = urlCode.toUpperCase();
      const matched = loadedAlbums.find(
        (a) => a.id === urlCode || (a.code || '').toUpperCase() === upper,
      );
      if (matched) {
        setUnlockedAlbumId(matched.id);
        setActiveAlbumId(matched.id);
        setUrlGateError('');
      } else {
        setUrlGateError(`Mã album "${urlCode}" không tồn tại hoặc đã bị gỡ.`);
      }
    } else {
      setUnlockedAlbumId((prev) => {
        if (prev && loadedAlbums.some((a) => a.id === prev)) return prev;
        return null;
      });
    }
  }, []);

  const attachFirebase = useCallback(
    async (
      fbConfig: FirebaseConfig,
      seedData?: { settings: StudioSettings; albums: Album[] },
    ): Promise<boolean> => {
      try {
        if (fbHandlesRef.current) {
          fbHandlesRef.current.unsubSettings();
          fbHandlesRef.current.unsubAlbums();
          fbHandlesRef.current.unsubViews();
          fbHandlesRef.current.unsubPresence();
        }
        const handles = await connectFirebaseSync(
          fbConfig,
          {
            onSettings: (partial) => {
              setSettings((prev) => {
                const merged = { ...prev, ...partial };
                persistLocalSnapshot(merged, albumsRef.current);
                return merged;
              });
            },
            onAlbums: (loaded) => {
              syncAlbumSelectionState(loaded);
              persistLocalSnapshot(settingsRef.current, loaded);
              setIsHydrated(true);
            },
            onViewerRecords: (records) => {
              setViewerRecords(records);
            },
            onPresenceRecords: (records) => {
              setPresenceRecords(records);
            },
            onError: (err) => {
              console.error('Firestore sync error:', err);
              setIsHydrated(true);
            },
          },
          seedData,
        );

        fbHandlesRef.current = handles;
        dbRef.current = handles.db;
        setIsCloudConnected(true);
        setSyncLabel('Tự động lưu & đồng bộ');
        return true;
      } catch (err) {
        console.warn('Firebase connection fallback to local/workspace:', err);
        return false;
      }
    },
    [persistLocalSnapshot, syncAlbumSelectionState],
  );

  // Khởi chạy: đọc URL params, IndexedDB, Cloud Workspace và Firebase Firestore
  useEffect(() => {
    let active = true;
    const safetyTimer = setTimeout(() => {
      if (active) setIsHydrated(true);
    }, 3000);

    const init = async () => {
      const params = new URLSearchParams(window.location.search);
      const albumParam = (params.get('album') || '').trim();
      const wsParam = (params.get('ws') || '').trim();
      requestedAlbumParamRef.current = albumParam;

      let workingSettings = { ...INITIAL_STUDIO_SETTINGS };
      let workingAlbums: Album[] = [];

      // 1. Khôi phục từ IndexedDB
      const localSaved = await StudioIndexedStore.get();
      if (localSaved && active) {
        if (localSaved.settings) {
          workingSettings = { ...workingSettings, ...localSaved.settings };
        }
        if (Array.isArray(localSaved.albums)) {
          workingAlbums = localSaved.albums;
        }
        setSettings(workingSettings);
        syncAlbumSelectionState(workingAlbums);
      }

      // 2. Nếu có ?ws=... trên URL, nạp workspace từ Cloud JSON
      const wsUrl = decodeWorkspaceParam(wsParam);
      if (wsUrl && active) {
        workingSettings.cloudWorkspaceUrl = wsUrl;
        const remote = await fetchAutoCloudWorkspace(wsUrl);
        if (remote && active) {
          if (typeof remote.studioName === 'string') workingSettings.studioName = remote.studioName;
          if (typeof remote.studioLogo === 'string') workingSettings.studioLogo = remote.studioLogo;
          if (typeof remote.studioPhone === 'string') workingSettings.studioPhone = remote.studioPhone;
          if (typeof remote.studioAddress === 'string') workingSettings.studioAddress = remote.studioAddress;
          if (typeof remote.studioContactExtra === 'string')
            workingSettings.studioContactExtra = remote.studioContactExtra;
          if (typeof remote.adminPin === 'string') workingSettings.adminPin = remote.adminPin;
          if (typeof remote.publicSiteUrl === 'string') workingSettings.publicSiteUrl = remote.publicSiteUrl;
          if (Array.isArray(remote.albums)) workingAlbums = remote.albums as Album[];
          setSettings(workingSettings);
          syncAlbumSelectionState(workingAlbums);
          await persistLocalSnapshot(workingSettings, workingAlbums);
        }
      }

      // 3. Kết nối Firebase Firestore nếu có cấu hình
      if (workingSettings.firebaseConfig?.projectId && active) {
        const connected = await attachFirebase(workingSettings.firebaseConfig);
        if (connected) return;
      }

      if (active) {
        setIsCloudConnected(Boolean(workingSettings.cloudWorkspaceUrl));
        setSyncLabel(
          workingSettings.cloudWorkspaceUrl ? 'Tự động lưu & đồng bộ' : 'Đã bật tự động lưu',
        );
        setIsHydrated(true);
      }
    };

    init();

    return () => {
      active = false;
      clearTimeout(safetyTimer);
      if (fbHandlesRef.current) {
        fbHandlesRef.current.unsubSettings();
        fbHandlesRef.current.unsubAlbums();
        fbHandlesRef.current.unsubViews();
        fbHandlesRef.current.unsubPresence();
      }
    };
  }, [attachFirebase, persistLocalSnapshot, syncAlbumSelectionState]);

  // Cảnh báo nếu khách đóng tab khi chưa nhấn Lưu Lựa Chọn
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (mode === 'client' && hasUnsavedClientChanges) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [mode, hasUnsavedClientChanges]);

  const activeAlbum = useMemo(() => {
    if (albums.length === 0) return null;
    return albums.find((a) => a.id === activeAlbumId) || albums[0];
  }, [albums, activeAlbumId]);

  const unlockedClientAlbum = useMemo(() => {
    if (albums.length === 0 || !unlockedAlbumId) return null;
    return albums.find((a) => a.id === unlockedAlbumId) || null;
  }, [albums, unlockedAlbumId]);

  const displayedClientAlbum = adminAuthenticated ? activeAlbum : unlockedClientAlbum;

  // Cập nhật đồng hồ kiểm tra thiết bị online mỗi 10 giây
  useEffect(() => {
    const timer = setInterval(() => {
      setNowTick(Date.now());
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  // Ghi nhận lượt xem khi khách hàng mở album ở chế độ khách
  useEffect(() => {
    if (mode !== 'client' || adminAuthenticated || !displayedClientAlbum) return;
    const albumId = displayedClientAlbum.id;
    if (recordedViewAlbumIdsRef.current.has(albumId)) return;
    recordedViewAlbumIdsRef.current.add(albumId);

    const localUpdated = recordLocalAlbumView(albumId, deviceIdRef.current);
    if (dbRef.current) {
      recordAlbumViewInFirestore(dbRef.current, albumId, deviceIdRef.current);
    } else {
      setViewerRecords(localUpdated);
    }
  }, [mode, adminAuthenticated, displayedClientAlbum]);

  // Đồng bộ tên Studio & Logo lên tiêu đề + biểu tượng thanh thẻ trình duyệt
  useEffect(() => {
    const subtitle =
      mode === 'admin'
        ? 'Quản Lý Studio'
        : displayedClientAlbum?.title || 'Chọn Ảnh Album & Ảnh Cổng';
    void syncDocumentBrand(settings.studioName, settings.studioLogo, subtitle);
  }, [settings.studioName, settings.studioLogo, mode, displayedClientAlbum?.title]);

  // Phát tín hiệu thiết bị đang online (heartbeat mỗi 20 giây)
  useEffect(() => {
    const targetAlbum = mode === 'client' ? displayedClientAlbum : activeAlbum;
    const buildRecord = (): OnlinePresenceRecord => ({
      id: tabSessionIdRef.current,
      deviceId: deviceIdRef.current,
      albumId: mode === 'client' ? (displayedClientAlbum?.id ?? null) : (targetAlbum?.id ?? null),
      albumCode: mode === 'client' ? (displayedClientAlbum?.code ?? '') : (targetAlbum?.code ?? ''),
      albumTitle: mode === 'client' ? (displayedClientAlbum?.title ?? '') : (targetAlbum?.title ?? ''),
      mode,
      isAdmin: adminAuthenticated,
      deviceLabel: deviceLabelRef.current,
      lastSeenAt: Date.now(),
    });

    const pushHeartbeat = () => {
      const rec = buildRecord();
      setNowTick(rec.lastSeenAt);
      if (dbRef.current) {
        heartbeatPresenceInFirestore(dbRef.current, rec);
      }
    };

    pushHeartbeat();
    const interval = setInterval(pushHeartbeat, 20000);

    const handleLeave = () => {
      if (dbRef.current) {
        removePresenceFromFirestore(dbRef.current, tabSessionIdRef.current);
      }
    };
    window.addEventListener('pagehide', handleLeave);

    return () => {
      clearInterval(interval);
      window.removeEventListener('pagehide', handleLeave);
    };
  }, [mode, adminAuthenticated, displayedClientAlbum?.id, activeAlbum?.id, isCloudConnected]);

  const effectivePresenceRecords = useMemo(() => {
    const targetAlbum = mode === 'client' ? displayedClientAlbum : activeAlbum;
    const selfRecord: OnlinePresenceRecord = {
      id: tabSessionIdRef.current,
      deviceId: deviceIdRef.current,
      albumId: mode === 'client' ? (displayedClientAlbum?.id ?? null) : (targetAlbum?.id ?? null),
      albumCode: mode === 'client' ? (displayedClientAlbum?.code ?? '') : (targetAlbum?.code ?? ''),
      albumTitle: mode === 'client' ? (displayedClientAlbum?.title ?? '') : (targetAlbum?.title ?? ''),
      mode,
      isAdmin: adminAuthenticated,
      deviceLabel: deviceLabelRef.current,
      lastSeenAt: nowTick,
    };
    const others = presenceRecords.filter((p) => p.id !== selfRecord.id);
    return [selfRecord, ...others];
  }, [presenceRecords, mode, adminAuthenticated, displayedClientAlbum, activeAlbum, nowTick]);

  // Cập nhật danh sách album và đồng bộ đa tầng
  const persistWorkspace = useCallback(
    async (nextSettings: StudioSettings, nextAlbums: Album[], changedAlbum?: Album) => {
      await persistLocalSnapshot(nextSettings, nextAlbums);

      if (dbRef.current) {
        if (changedAlbum) {
          await saveAlbumToFirestore(dbRef.current, changedAlbum);
        }
        await saveSettingsToFirestore(dbRef.current, nextSettings);
        return;
      }

      const payload = {
        ...nextSettings,
        albums: nextAlbums,
        updatedAt: Date.now(),
      };

      if (nextSettings.cloudWorkspaceUrl) {
        await updateAutoCloudWorkspace(nextSettings.cloudWorkspaceUrl, payload);
      } else {
        const created = await createAutoCloudWorkspace(payload);
        if (created) {
          const withWs = { ...nextSettings, cloudWorkspaceUrl: created };
          setSettings(withWs);
          await persistLocalSnapshot(withWs, nextAlbums);
          setIsCloudConnected(true);
          setSyncLabel('Tự động lưu & đồng bộ');
        }
      }
    },
    [persistLocalSnapshot],
  );

  // -------------------- HANDLERS: QUẢN TRỊ & XÁC THỰC --------------------
  const handleRequestAdmin = () => {
    if (adminAuthenticated) {
      setMode('admin');
    } else {
      setIsPinModalOpen(true);
    }
  };

  const handleVerifyPin = (enteredPin: string): boolean => {
    if (enteredPin === String(settings.adminPin)) {
      setAdminAuthenticated(true);
      setIsPinModalOpen(false);
      setMode('admin');
      showToast('Đã mở quyền Quản Lý Studio!', 'success');
      return true;
    }
    showToast('Mật khẩu quản lý chưa chính xác!', 'error');
    return false;
  };

  // -------------------- HANDLERS: CỔNG MÃ ALBUM KHÁCH HÀNG --------------------
  const handleUnlockByCode = (code: string): boolean => {
    const upper = code.trim().toUpperCase();
    const found = albums.find(
      (a) => (a.code || '').toUpperCase() === upper || a.id.toUpperCase() === upper,
    );
    if (!found) {
      showToast(`Không tìm thấy Album có mã "${upper}"!`, 'warning');
      return false;
    }

    setUnlockedAlbumId(found.id);
    setActiveAlbumId(found.id);
    setUrlGateError('');
    setHasUnsavedClientChanges(false);
    showToast(`Đã mở khóa album: ${found.title}`, 'success');
    return true;
  };

  const handleLockCodeGate = () => {
    setUnlockedAlbumId(null);
    setHasUnsavedClientChanges(false);
    showToast('Đã quay lại cổng nhập mã album.', 'info');
  };

  // -------------------- HANDLERS: CHỌN ẢNH & GÓP Ý --------------------
  const updateAlbumInState = (albumId: string, updater: (prev: Album) => Album) => {
    setAlbums((prev) => prev.map((a) => (a.id === albumId ? updater(a) : a)));
  };

  const handleTogglePhotoSelection = (photoId: string, target: 'portal' | 'album') => {
    const targetAlbum = displayedClientAlbum;
    if (!targetAlbum) return;

    const portalSelected = targetAlbum.portalSelected || [];
    const albumSelected = targetAlbum.albumSelected || [];
    const isPortal = portalSelected.includes(photoId);
    const isAlbum = albumSelected.includes(photoId);

    if (target === 'portal') {
      if (isPortal) {
        updateAlbumInState(targetAlbum.id, (a) => ({
          ...a,
          portalSelected: (a.portalSelected || []).filter((id) => id !== photoId),
        }));
        showToast('Đã bỏ chọn 1 Ảnh Cổng. Bạn có thể chọn bù ảnh khác.', 'info');
      } else {
        if (portalSelected.length >= targetAlbum.portalQuota) {
          showToast(
            `Bạn đã chọn đủ ${targetAlbum.portalQuota} Ảnh Cổng quy định! Hãy bỏ chọn 1 ảnh cũ trước khi chọn bù.`,
            'warning',
          );
          return;
        }
        updateAlbumInState(targetAlbum.id, (a) => ({
          ...a,
          albumSelected: isAlbum ? (a.albumSelected || []).filter((id) => id !== photoId) : a.albumSelected,
          portalSelected: [...(a.portalSelected || []), photoId],
        }));
        showToast(`Đã chọn làm Ảnh Cổng (${portalSelected.length + 1}/${targetAlbum.portalQuota})`, 'success');
      }
    } else {
      if (isAlbum) {
        updateAlbumInState(targetAlbum.id, (a) => ({
          ...a,
          albumSelected: (a.albumSelected || []).filter((id) => id !== photoId),
        }));
        showToast('Đã bỏ chọn 1 Ảnh Album. Bạn có thể chọn bù ảnh khác.', 'info');
      } else {
        if (albumSelected.length >= targetAlbum.albumQuota) {
          showToast(
            `Bạn đã chọn đủ ${targetAlbum.albumQuota} Ảnh Album quy định! Hãy bỏ chọn 1 ảnh cũ trước khi chọn bù.`,
            'warning',
          );
          return;
        }
        updateAlbumInState(targetAlbum.id, (a) => ({
          ...a,
          portalSelected: isPortal ? (a.portalSelected || []).filter((id) => id !== photoId) : a.portalSelected,
          albumSelected: [...(a.albumSelected || []), photoId],
        }));
        showToast(`Đã chọn làm Ảnh Album (${albumSelected.length + 1}/${targetAlbum.albumQuota})`, 'success');
      }
    }

    setHasUnsavedClientChanges(true);
  };

  const handleSavePhotoNote = (photoId: string, note: string) => {
    const targetAlbum = displayedClientAlbum;
    if (!targetAlbum) return;

    updateAlbumInState(targetAlbum.id, (a) => {
      const nextNotes = { ...(a.photoNotes || {}) };
      if (note) {
        nextNotes[photoId] = note;
      } else {
        delete nextNotes[photoId];
      }
      return { ...a, photoNotes: nextNotes };
    });

    setHasUnsavedClientChanges(true);
    setEditingNotePhotoId(null);
    showToast('Đã ghi nhận góp ý chỉnh sửa ảnh (nhấn "Lưu Lựa Chọn" để gửi về Studio)', 'success');
  };

  const handleSaveGeneralNote = (note: string) => {
    const targetAlbum = displayedClientAlbum;
    if (!targetAlbum) return;

    updateAlbumInState(targetAlbum.id, (a) => ({ ...a, generalNote: note }));
    setHasUnsavedClientChanges(true);
    setIsGeneralNoteOpen(false);
    showToast('Đã cập nhật góp ý chung cho Album!', 'success');
  };

  const handleSaveClientSelection = async () => {
    const targetAlbum = displayedClientAlbum;
    if (!targetAlbum) return;

    setIsSavingClient(true);
    const nowStr =
      new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) +
      ' - ' +
      new Date().toLocaleDateString('vi-VN');

    const updatedAlbum: Album = {
      ...targetAlbum,
      lastSavedAt: nowStr,
      updatedAt: Date.now(),
    };

    const nextAlbums = albums.map((a) => (a.id === updatedAlbum.id ? updatedAlbum : a));
    setAlbums(nextAlbums);
    await persistWorkspace(settings, nextAlbums, updatedAlbum);

    setIsSavingClient(false);
    setHasUnsavedClientChanges(false);

    const missingPortal = Math.max(0, updatedAlbum.portalQuota - (updatedAlbum.portalSelected?.length || 0));
    const missingAlbum = Math.max(0, updatedAlbum.albumQuota - (updatedAlbum.albumSelected?.length || 0));

    if (missingPortal === 0 && missingAlbum === 0) {
      showToast('Tuyệt vời! Bạn đã chọn đủ số lượng và lưu kết quả gửi về Studio!', 'success');
    } else {
      showToast(
        `Đã lưu lựa chọn! Lưu ý còn thiếu ${missingPortal} Ảnh Cổng và ${missingAlbum} Ảnh Album.`,
        'info',
      );
    }
  };

  const handleDownloadPhoto = async (photo: Photo) => {
    showToast(`Đang chuẩn bị tải "${photo.name}" kèm thông tin Studio...`, 'info');
    const result = await downloadPhotoWithStudioBanner(photo, settings);
    if (result.ok) {
      showToast(`Đã tải về "${photo.name}" kèm thông tin Studio!`, 'success');
    } else {
      showToast('Không thể ghép chữ ký trực tiếp cho ảnh này, vui lòng kiểm tra quyền chia sẻ Drive.', 'warning');
    }
  };

  // -------------------- HANDLERS: QUẢN LÝ ALBUM (ADMIN) --------------------
  const handleSaveAlbumConfig = async (albumData: Album, isNew: boolean) => {
    const nextAlbums = isNew
      ? [albumData, ...albums]
      : albums.map((a) => (a.id === albumData.id ? albumData : a));

    setAlbums(nextAlbums);
    setActiveAlbumId(albumData.id);
    await persistWorkspace(settings, nextAlbums, albumData);

    showToast(
      `Đã lưu "${albumData.title}" (${albumData.portalQuota} Ảnh Cổng + ${albumData.albumQuota} Ảnh Album)!`,
      'success',
    );
  };

  const handleDeleteAlbum = async (albumId: string, title: string) => {
    if (dbRef.current) {
      try {
        await deleteAlbumFromFirestore(dbRef.current, albumId);
      } catch (err) {
        console.error('Lỗi xóa album trên Firestore:', err);
      }
    }

    // QUAN TRỌNG: Nếu xóa hết toàn bộ album, giữ mảng rỗng [] — KHÔNG tự động tạo lại album mẫu!
    const nextAlbums = albums.filter((a) => a.id !== albumId);
    setAlbums(nextAlbums);
    setActiveAlbumId(nextAlbums.length > 0 ? nextAlbums[0].id : null);
    setUnlockedAlbumId((prev) => (prev === albumId ? null : prev));

    await persistWorkspace(settings, nextAlbums);
    showToast(`Đã xóa "${title}"`, 'success');
  };

  const handleSaveStudioBranding = async (
    nextSettings: StudioSettings,
    customFirebaseConfig: FirebaseConfig | null,
  ) => {
    setSettings(nextSettings);
    await persistLocalSnapshot(nextSettings, albums);

    if (customFirebaseConfig) {
      const ok = await attachFirebase(customFirebaseConfig, {
        settings: nextSettings,
        albums,
      });
      if (ok) {
        showToast('Đã lưu cài đặt và kết nối Firebase thành công!', 'success');
        return;
      }
    }

    await persistWorkspace(nextSettings, albums);
    showToast('Đã lưu Tên Studio, Logo, Thông tin liên hệ và Mật khẩu mới!', 'success');
  };

  const handleSaveQuickPublicUrl = async (url: string) => {
    const cleaned = url.trim();
    if (!cleaned || !cleaned.startsWith('http')) {
      showToast('Vui lòng nhập đường dẫn hợp lệ (bắt đầu bằng https://...)', 'warning');
      return;
    }
    const nextSettings = { ...settings, publicSiteUrl: cleaned };
    setSettings(nextSettings);
    await persistWorkspace(nextSettings, albums);
    showToast('Đã lưu địa chỉ trang web và cập nhật link gửi khách!', 'success');
  };

  const handleCopyShareLink = async (shareUrl: string, albumCode: string) => {
    if (!shareUrl) {
      showToast('Vui lòng nhập địa chỉ trang web công khai để tạo link gửi khách!', 'warning');
      return;
    }
    const ok = await copyTextToClipboard(shareUrl);
    if (ok) {
      const msg = shareUrl.includes('sites.google.com')
        ? `Đã sao chép Link Google Sites! Nhắc khách nhập mã "${albumCode}" nếu mở trang chủ chung.`
        : `Đã sao chép Link Album (${albumCode}) — sẵn sàng gửi cho khách hàng!`;
      showToast(msg, 'success');
    } else {
      showToast('Không thể sao chép tự động, vui lòng thử lại!', 'error');
    }
  };

  const handleCopyFilenames = async (type: 'portal' | 'album') => {
    if (!activeAlbum) return;
    const ids = type === 'portal' ? activeAlbum.portalSelected || [] : activeAlbum.albumSelected || [];
    const names = ids
      .map((id) => activeAlbum.photos.find((p) => p.id === id)?.name)
      .filter(Boolean) as string[];

    if (names.length === 0) {
      showToast(`Khách chưa chọn ${type === 'portal' ? 'Ảnh Cổng' : 'Ảnh Album'} nào!`, 'warning');
      return;
    }
    const ok = await copyTextToClipboard(names.join(', '));
    if (ok) {
      showToast(
        `Đã sao chép ${names.length} tên file ${type === 'portal' ? 'Ảnh Cổng' : 'Ảnh Album'}!`,
        'success',
      );
    }
  };

  const handleCopyFullReport = async () => {
    if (!activeAlbum) return;
    const report = buildFullReportText(activeAlbum, settings.studioName);
    const ok = await copyTextToClipboard(report);
    if (ok) {
      showToast('Đã sao chép toàn bộ báo cáo kết quả & góp ý!', 'success');
    }
  };

  const handleRemoveSelectedPhotoFromAdmin = async (photoId: string, target: 'portal' | 'album') => {
    if (!activeAlbum) return;
    const updatedAlbum: Album = {
      ...activeAlbum,
      portalSelected:
        target === 'portal'
          ? (activeAlbum.portalSelected || []).filter((id) => id !== photoId)
          : activeAlbum.portalSelected || [],
      albumSelected:
        target === 'album'
          ? (activeAlbum.albumSelected || []).filter((id) => id !== photoId)
          : activeAlbum.albumSelected || [],
      updatedAt: Date.now(),
    };
    const nextAlbums = albums.map((a) => (a.id === updatedAlbum.id ? updatedAlbum : a));
    setAlbums(nextAlbums);
    await persistWorkspace(settings, nextAlbums, updatedAlbum);
    showToast(
      `Đã bỏ chọn 1 ảnh khỏi danh sách ${target === 'portal' ? 'Ảnh Cổng' : 'Ảnh Album'}.`,
      'info',
    );
  };

  const handleClearSelections = async (
    target: 'portal' | 'album' | 'all',
    includeNotes: boolean,
  ) => {
    if (!activeAlbum) return;
    const updatedAlbum: Album = {
      ...activeAlbum,
      portalSelected:
        target === 'portal' || target === 'all' ? [] : activeAlbum.portalSelected || [],
      albumSelected:
        target === 'album' || target === 'all' ? [] : activeAlbum.albumSelected || [],
      photoNotes: target === 'all' && includeNotes ? {} : activeAlbum.photoNotes || {},
      generalNote: target === 'all' && includeNotes ? '' : activeAlbum.generalNote || '',
      lastSavedAt: target === 'all' ? null : activeAlbum.lastSavedAt,
      updatedAt: Date.now(),
    };

    const nextAlbums = albums.map((a) => (a.id === updatedAlbum.id ? updatedAlbum : a));
    setAlbums(nextAlbums);
    setHasUnsavedClientChanges(false);
    await persistWorkspace(settings, nextAlbums, updatedAlbum);

    if (target === 'portal') {
      showToast('Đã xóa tất cả lựa chọn Ảnh Cổng!', 'success');
    } else if (target === 'album') {
      showToast('Đã xóa tất cả lựa chọn Ảnh Album!', 'success');
    } else {
      showToast(
        includeNotes
          ? 'Đã xóa toàn bộ lựa chọn và ghi chú của album!'
          : 'Đã xóa toàn bộ lựa chọn Ảnh Cổng & Ảnh Album!',
        'success',
      );
    }
  };

  const editingNotePhoto = useMemo(() => {
    if (!displayedClientAlbum || !editingNotePhotoId) return null;
    return displayedClientAlbum.photos.find((p) => p.id === editingNotePhotoId) || null;
  }, [displayedClientAlbum, editingNotePhotoId]);

  const showClientGallery = mode === 'client' && albums.length > 0 && Boolean(displayedClientAlbum);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-zinc-900">
      <Header
        settings={settings}
        mode={mode}
        isCloudConnected={isCloudConnected}
        syncLabel={syncLabel}
        onSwitchToClient={() => setMode('client')}
        onRequestAdmin={handleRequestAdmin}
        onOpenSitesGuide={() => setIsSitesGuideOpen(true)}
        onOpenBrandingSettings={() => setIsBrandingOpen(true)}
      />

      <main className="flex-1">
        {mode === 'client' ? (
          !isHydrated && albums.length === 0 ? (
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
              <div className="bg-white rounded-2xl border border-zinc-200 p-10 text-center text-sm text-zinc-500">
                Đang đồng bộ dữ liệu album từ Studio...
              </div>
            </div>
          ) : albums.length === 0 ? (
            <ClientNoAlbumsView settings={settings} onRequestAdmin={handleRequestAdmin} />
          ) : !displayedClientAlbum ? (
            <ClientCodeGateView
              settings={settings}
              initialError={urlGateError}
              onUnlockByCode={handleUnlockByCode}
            />
          ) : (
            <ClientGallery
              album={displayedClientAlbum}
              allAlbums={albums}
              settings={settings}
              adminAuthenticated={adminAuthenticated}
              hasUnsavedChanges={hasUnsavedClientChanges}
              isSaving={isSavingClient}
              onSelectAlbumByAdmin={(id) => setActiveAlbumId(id)}
              onBackToAdmin={() => setMode('admin')}
              onSwitchCode={handleUnlockByCode}
              onLockCodeGate={handleLockCodeGate}
              onTogglePhotoSelection={handleTogglePhotoSelection}
              onOpenPhotoNote={(photoId) => setEditingNotePhotoId(photoId)}
              onOpenGeneralNote={() => setIsGeneralNoteOpen(true)}
              onOpenLightbox={(photoId) => {
                const idx = displayedClientAlbum.photos.findIndex((p) => p.id === photoId);
                if (idx !== -1) setLightboxPhotoIndex(idx);
              }}
              onDownloadPhoto={handleDownloadPhoto}
              onSaveSelection={handleSaveClientSelection}
            />
          )
        ) : (
          <AdminDashboard
            albums={albums}
            activeAlbum={activeAlbum}
            settings={settings}
            viewerRecords={viewerRecords}
            presenceRecords={effectivePresenceRecords}
            nowTick={nowTick}
            onSelectAlbum={(id) => setActiveAlbumId(id)}
            onCreateAlbum={() => {
              setIsCreatingNewAlbum(true);
              setIsEditorOpen(true);
            }}
            onEditAlbum={() => {
              setIsCreatingNewAlbum(false);
              setIsEditorOpen(true);
            }}
            onDeleteAlbum={() => {
              if (activeAlbum) setDeleteTargetAlbum(activeAlbum);
            }}
            onOpenBranding={() => setIsBrandingOpen(true)}
            onExportBackup={() => {
              downloadConfiguredJsonBackup(settings, albums);
              showToast('Đã tải tệp sao lưu JSON toàn bộ cấu hình & album!', 'success');
            }}
            onSavePublicSiteUrl={handleSaveQuickPublicUrl}
            onCopyShareLink={handleCopyShareLink}
            onCopyFilenames={handleCopyFilenames}
            onCopyFullReport={handleCopyFullReport}
            onPreviewAlbumInClientMode={(id) => {
              setActiveAlbumId(id);
              setMode('client');
            }}
            onRequestClearSelections={(target) => setClearSelectionsTarget(target)}
            onRemoveSelectedPhoto={handleRemoveSelectedPhotoFromAdmin}
          />
        )}
      </main>

      <Footer settings={settings} hasBottomStickyBar={showClientGallery} />

      {/* Modals */}
      {displayedClientAlbum && (
        <>
          <LightboxModal
            album={displayedClientAlbum}
            settings={settings}
            photoIndex={lightboxPhotoIndex}
            onClose={() => setLightboxPhotoIndex(null)}
            onNavigate={(step) => {
              if (lightboxPhotoIndex === null || displayedClientAlbum.photos.length === 0) return;
              const len = displayedClientAlbum.photos.length;
              setLightboxPhotoIndex((lightboxPhotoIndex + step + len) % len);
            }}
            onToggleSelection={handleTogglePhotoSelection}
            onSaveNote={handleSavePhotoNote}
            onDownloadPhoto={handleDownloadPhoto}
          />

          <PhotoNoteModal
            photo={editingNotePhoto}
            initialNote={
              editingNotePhoto ? displayedClientAlbum.photoNotes?.[editingNotePhoto.id] || '' : ''
            }
            onClose={() => setEditingNotePhotoId(null)}
            onConfirm={handleSavePhotoNote}
          />

          <GeneralNoteModal
            isOpen={isGeneralNoteOpen}
            initialNote={displayedClientAlbum.generalNote || ''}
            onClose={() => setIsGeneralNoteOpen(false)}
            onConfirm={handleSaveGeneralNote}
          />
        </>
      )}

      <PinLoginModal
        isOpen={isPinModalOpen}
        onClose={() => setIsPinModalOpen(false)}
        onVerify={handleVerifyPin}
      />

      <AlbumEditorModal
        isOpen={isEditorOpen}
        isCreatingNew={isCreatingNewAlbum}
        initialAlbum={activeAlbum}
        onClose={() => setIsEditorOpen(false)}
        onOpenDriveHelp={() => setIsDriveHelpOpen(true)}
        onSaveAlbum={handleSaveAlbumConfig}
        showToast={showToast}
      />

      <StudioBrandingModal
        isOpen={isBrandingOpen}
        settings={settings}
        isCloudConnected={isCloudConnected}
        onClose={() => setIsBrandingOpen(false)}
        onSave={handleSaveStudioBranding}
        showToast={showToast}
      />

      <DeleteAlbumModal
        album={deleteTargetAlbum}
        onClose={() => setDeleteTargetAlbum(null)}
        onConfirmDelete={handleDeleteAlbum}
      />

      <ClearSelectionsModal
        target={clearSelectionsTarget}
        albumTitle={activeAlbum?.title || ''}
        hasNotes={
          Boolean(activeAlbum?.generalNote) ||
          Object.keys(activeAlbum?.photoNotes || {}).length > 0
        }
        onClose={() => setClearSelectionsTarget(null)}
        onConfirm={handleClearSelections}
      />

      <DriveHelpModal isOpen={isDriveHelpOpen} onClose={() => setIsDriveHelpOpen(false)} />
      <SitesGuideModal isOpen={isSitesGuideOpen} onClose={() => setIsSitesGuideOpen(false)} />

      <ToastContainer toasts={toasts} />
    </div>
  );
}
