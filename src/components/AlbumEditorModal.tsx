import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  CloudDownload,
  Sparkles,
  Code2,
  ExternalLink,
  RefreshCw,
  Loader2,
  Crown,
  BookOpen,
} from 'lucide-react';
import { SAMPLE_STUDIO_PHOTOS } from '../constants/defaultConfig';
import {
  extractDriveId,
  fetchPhotosFromDriveFolder,
  fetchSingleDriveFilename,
  parseManualDriveInput,
} from '../services/driveService';
import { ResilientPhoto } from './ResilientPhoto';
import type { Album, Photo, ToastType } from '../types/studio';

interface AlbumEditorModalProps {
  isOpen: boolean;
  isCreatingNew: boolean;
  initialAlbum: Album | null;
  onClose: () => void;
  onOpenDriveHelp: () => void;
  onSaveAlbum: (albumData: Album, isNew: boolean) => Promise<void>;
  onUpdateEnrichedNames?: (updatedPhotos: Photo[]) => void;
  showToast: (msg: string, type?: ToastType) => void;
}

function generateAlbumCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'ST';
  for (let i = 0; i < 4; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export const AlbumEditorModal: React.FC<AlbumEditorModalProps> = ({
  isOpen,
  isCreatingNew,
  initialAlbum,
  onClose,
  onOpenDriveHelp,
  onSaveAlbum,
  onUpdateEnrichedNames,
  showToast,
}) => {
  const [title, setTitle] = useState('');
  const [clientName, setClientName] = useState('');
  const [code, setCode] = useState('');
  const [portalQuota, setPortalQuota] = useState(1);
  const [albumQuota, setAlbumQuota] = useState(10);
  const [driveFolderUrl, setDriveFolderUrl] = useState('');
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [showDirectBox, setShowDirectBox] = useState(false);
  const [rawPasteInput, setRawPasteInput] = useState('');
  const [isFetchingDrive, setIsFetchingDrive] = useState(false);
  const [isEnrichingNames, setIsEnrichingNames] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const enrichPromiseRef = useRef<Promise<void> | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (isCreatingNew || !initialAlbum) {
      setTitle('');
      setClientName('');
      setCode(generateAlbumCode());
      setPortalQuota(1);
      setAlbumQuota(10);
      setDriveFolderUrl('');
      setPhotos([]);
    } else {
      setTitle(initialAlbum.title || '');
      setClientName(initialAlbum.clientName || '');
      setCode(initialAlbum.code || generateAlbumCode());
      setPortalQuota(initialAlbum.portalQuota ?? 1);
      setAlbumQuota(initialAlbum.albumQuota ?? 10);
      setDriveFolderUrl(initialAlbum.driveFolderUrl || '');
      setPhotos(JSON.parse(JSON.stringify(initialAlbum.photos || [])) as Photo[]);
    }
    setShowDirectBox(false);
    setRawPasteInput('');
  }, [isOpen, isCreatingNew, initialAlbum]);

  if (!isOpen) return null;

  const folderId = extractDriveId(driveFolderUrl);
  const embeddedDriveListUrl = folderId
    ? `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}#list`
    : '#';

  const runEnrichFilenames = async (photoList: Photo[]) => {
    const targets = photoList.filter(
      (p) =>
        p.driveFileId &&
        (p.needsRealName || /^Drive_[a-zA-Z0-9_-]+\.JPG$/i.test(p.name) || /^IMG_\d+\.JPG$/i.test(p.name)),
    );
    if (targets.length === 0) return;

    setIsEnrichingNames(true);
    let resolvedCount = 0;
    const concurrency = 4;
    const updatedMap = new Map<string, string>();

    for (let i = 0; i < targets.length; i += concurrency) {
      const batch = targets.slice(i, i + concurrency);
      await Promise.all(
        batch.map(async (photo) => {
          if (!photo.driveFileId) return;
          const realName = await fetchSingleDriveFilename(photo.driveFileId);
          if (realName) {
            updatedMap.set(photo.id, realName);
            resolvedCount++;
          }
        }),
      );
      if (updatedMap.size > 0) {
        setPhotos((prev) =>
          prev.map((p) =>
            updatedMap.has(p.id)
              ? { ...p, name: updatedMap.get(p.id)!, needsRealName: false }
              : p,
          ),
        );
      }
    }

    setIsEnrichingNames(false);
    if (resolvedCount > 0) {
      showToast(`Đã cập nhật tên tệp gốc từ Google Drive cho ${resolvedCount}/${targets.length} ảnh!`, 'success');
      if (onUpdateEnrichedNames) {
        const finalList = photoList.map((p) =>
          updatedMap.has(p.id) ? { ...p, name: updatedMap.get(p.id)!, needsRealName: false } : p,
        );
        onUpdateEnrichedNames(finalList);
      }
    }
  };

  const handleFetchDrive = async () => {
    if (!driveFolderUrl.trim()) {
      showToast('Vui lòng dán link thư mục Google Drive!', 'warning');
      return;
    }
    if (!folderId) {
      showToast('Link thư mục Google Drive chưa đúng định dạng!', 'warning');
      return;
    }

    setIsFetchingDrive(true);
    try {
      const extracted = await fetchPhotosFromDriveFolder(folderId);
      if (extracted.length > 0) {
        setPhotos(extracted);
        setShowDirectBox(false);
        showToast(`Thành công! Đã lấy ${extracted.length} ảnh và giữ nguyên tên tệp gốc.`, 'success');
      } else {
        setShowDirectBox(true);
        showToast(
          'Google đang giới hạn truy cập tự động từ xa. Dùng mục "1. Mở Danh Sách Drive" ngay bên dưới để trích xuất trong 10 giây!',
          'warning',
        );
      }
    } finally {
      setIsFetchingDrive(false);
    }
  };

  const handleParsePasted = (textValue?: string) => {
    const text = (textValue ?? rawPasteInput).trim();
    if (!text) return;
    const { photos: parsed, fromHtml } = parseManualDriveInput(text);
    if (parsed.length === 0) return;

    setPhotos(parsed);
    if (fromHtml) {
      showToast(`Đã nhận diện ${parsed.length} ảnh và giữ nguyên tên tệp gốc!`, 'success');
    } else {
      showToast(`Đã nạp ${parsed.length} ảnh! Đang tự động lấy tên tệp thật từ Drive...`, 'info');
      const p = runEnrichFilenames(parsed);
      enrichPromiseRef.current = p;
    }
  };

  const handleLoadSamples = () => {
    setPhotos(JSON.parse(JSON.stringify(SAMPLE_STUDIO_PHOTOS)) as Photo[]);
    showToast(`Đã nạp ${SAMPLE_STUDIO_PHOTOS.length} ảnh mẫu Studio!`, 'success');
  };

  const handleSave = async () => {
    if (!title.trim()) {
      showToast('Vui lòng nhập Tên Album!', 'warning');
      return;
    }
    if (photos.length === 0) {
      showToast('Vui lòng lấy ảnh từ Google Drive hoặc nạp ảnh trước khi lưu!', 'warning');
      return;
    }

    setIsSaving(true);
    if (enrichPromiseRef.current) {
      await Promise.race([enrichPromiseRef.current, new Promise((r) => setTimeout(r, 3000))]);
    }

    const cleanPhotos: Photo[] = photos.map(({ needsRealName: _n, ...rest }) => rest);
    const validIds = new Set(cleanPhotos.map((p) => p.id));
    const safePortalQuota = Math.max(0, Number(portalQuota) || 0);
    const safeAlbumQuota = Math.max(1, Number(albumQuota) || 1);

    const payload: Album = isCreatingNew || !initialAlbum
      ? {
          id: `album_${Date.now()}`,
          code: (code.trim() || generateAlbumCode()).toUpperCase(),
          title: title.trim(),
          clientName: clientName.trim() || 'Khách hàng',
          driveFolderUrl: driveFolderUrl.trim(),
          portalQuota: safePortalQuota,
          albumQuota: safeAlbumQuota,
          photos: cleanPhotos,
          portalSelected: [],
          albumSelected: [],
          photoNotes: {},
          generalNote: '',
          lastSavedAt: null,
          updatedAt: Date.now(),
        }
      : {
          ...initialAlbum,
          code: (code.trim() || generateAlbumCode()).toUpperCase(),
          title: title.trim(),
          clientName: clientName.trim() || 'Khách hàng',
          driveFolderUrl: driveFolderUrl.trim(),
          portalQuota: safePortalQuota,
          albumQuota: safeAlbumQuota,
          photos: cleanPhotos,
          portalSelected: (initialAlbum.portalSelected || []).filter((id) => validIds.has(id)).slice(0, safePortalQuota),
          albumSelected: (initialAlbum.albumSelected || []).filter((id) => validIds.has(id)).slice(0, safeAlbumQuota),
          updatedAt: Date.now(),
        };

    await onSaveAlbum(payload, isCreatingNew);
    setIsSaving(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-zinc-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 shadow-2xl border border-zinc-200 space-y-5">
        <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
          <h2 className="font-sans tracking-tight text-lg sm:text-xl font-bold text-zinc-900">
            {isCreatingNew ? 'Tạo Album Khách Hàng Mới' : 'Chỉnh Sửa Setup Album & Nguồn Drive'}
          </h2>
          <button type="button" onClick={onClose} className="text-zinc-400 hover:text-zinc-700 p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Thông tin cơ bản & Định mức */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Tên Album / Bộ Ảnh *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Album Cưới - Minh Anh & Hoàng Nam"
              className="w-full px-3.5 py-2 text-xs sm:text-sm bg-zinc-50 border border-zinc-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Tên Khách Hàng</label>
            <input
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="VD: Anh Nam - Chị Minh Anh"
              className="w-full px-3.5 py-2 text-xs sm:text-sm bg-zinc-50 border border-zinc-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1">Mã Truy Cập Nhanh (Code)</label>
            <input
              type="text"
              maxLength={12}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="VD: GN0002"
              className="w-full px-3.5 py-2 text-xs sm:text-sm font-mono font-bold uppercase bg-zinc-50 border border-zinc-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
            />
          </div>

          <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200">
            <label className="flex items-center gap-1.5 text-xs font-bold text-amber-950 mb-1">
              <Crown className="w-3.5 h-3.5 text-amber-600" />
              <span>Số Lượng Ảnh Cổng Quy Định *</span>
            </label>
            <input
              type="number"
              min={0}
              max={50}
              value={portalQuota}
              onChange={(e) => setPortalQuota(Number(e.target.value))}
              className="w-full px-3 py-1.5 text-sm font-bold font-mono tabular-nums bg-white border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            <span className="text-[11px] text-amber-800 mt-1 block">Khách chỉ chọn được đúng số này</span>
          </div>

          <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200">
            <label className="flex items-center gap-1.5 text-xs font-bold text-emerald-950 mb-1">
              <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
              <span>Số Lượng Ảnh Album Quy Định *</span>
            </label>
            <input
              type="number"
              min={1}
              max={500}
              value={albumQuota}
              onChange={(e) => setAlbumQuota(Number(e.target.value))}
              className="w-full px-3 py-1.5 text-sm font-bold font-mono tabular-nums bg-white border border-emerald-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <span className="text-[11px] text-emerald-800 mt-1 block">Khách chỉ chọn được đúng số này</span>
          </div>
        </div>

        {/* Nguồn ảnh Google Drive */}
        <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-zinc-800">
              Lấy ảnh từ Google Drive (giữ nguyên tên tệp gốc)
            </h3>
            <button
              type="button"
              onClick={onOpenDriveHelp}
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              Hướng dẫn 3 bước
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={driveFolderUrl}
              onChange={(e) => setDriveFolderUrl(e.target.value)}
              placeholder="Dán link thư mục Google Drive (https://drive.google.com/drive/folders/...)"
              className="flex-1 px-3.5 py-2 text-xs sm:text-sm bg-white border border-zinc-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
            />
            <button
              type="button"
              disabled={isFetchingDrive}
              onClick={handleFetchDrive}
              className="px-4 py-2 min-h-[38px] rounded-xl text-xs sm:text-sm font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white transition-colors shrink-0 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              {isFetchingDrive ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CloudDownload className="w-4 h-4" />
              )}
              <span>{isFetchingDrive ? 'Đang quét ảnh...' : 'Lấy Ảnh Drive'}</span>
            </button>
          </div>

          {showDirectBox && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 space-y-2.5">
              <div className="text-xs font-bold text-amber-950">
                Lấy nhanh từ tab Drive hoặc dán danh sách link phân cách dấu phẩy (,):
              </div>
              <p className="text-[11px] text-amber-900 leading-relaxed">
                <strong>Cách A:</strong> Nhấn <strong>1. Mở Danh Sách Drive</strong> → nhấn{' '}
                <kbd className="px-1.5 py-0.5 bg-white border border-amber-300 rounded font-mono">Ctrl+U</kbd>,{' '}
                <kbd className="px-1.5 py-0.5 bg-white border border-amber-300 rounded font-mono">Ctrl+A</kbd>,{' '}
                <kbd className="px-1.5 py-0.5 bg-white border border-amber-300 rounded font-mono">Ctrl+C</kbd> rồi dán vào ô dưới.
                <br />
                <strong>Cách B:</strong> Dán nhiều link ảnh phân cách bằng dấu phẩy (<code>,</code>) hoặc <code>TenFile.JPG | Link</code>.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={embeddedDriveListUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>1. Mở Danh Sách Drive</span>
                </a>
                <button
                  type="button"
                  onClick={() => handleParsePasted()}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-white inline-flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>2. Trích Xuất Ảnh Ngay</span>
                </button>
              </div>
              <textarea
                rows={3}
                value={rawPasteInput}
                onChange={(e) => {
                  setRawPasteInput(e.target.value);
                  handleParsePasted(e.target.value);
                }}
                placeholder="Dán mã nguồn trang Drive (Ctrl+V) HOẶC dán các link ảnh Drive phân cách bằng dấu phẩy (,)..."
                className="w-full p-2.5 text-xs font-mono bg-white border border-amber-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleLoadSamples}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white hover:bg-zinc-100 text-zinc-700 border border-zinc-200 transition-colors inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Nạp 6 Ảnh Mẫu Studio</span>
            </button>
            <button
              type="button"
              onClick={() => setShowDirectBox((prev) => !prev)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white hover:bg-zinc-100 text-zinc-700 border border-zinc-200 transition-colors inline-flex items-center gap-1.5"
            >
              <Code2 className="w-3.5 h-3.5 text-blue-600" />
              <span>Dán Mã Nguồn Drive / Link Dấu Phẩy (,)</span>
            </button>
          </div>
        </div>

        {/* Xem trước danh sách ảnh đã nạp */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-zinc-700 tabular-nums">
                Danh sách ảnh đã nạp ({photos.length} ảnh)
              </span>
              {isEnrichingNames && (
                <span className="text-[11px] font-medium text-blue-700 inline-flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>Đang lấy tên tệp thật từ Drive...</span>
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const marked = photos.map((p) => (p.driveFileId ? { ...p, needsRealName: true } : p));
                  setPhotos(marked);
                  runEnrichFilenames(marked);
                }}
                className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Lấy lại tên file Drive</span>
              </button>
              <button
                type="button"
                onClick={() => setPhotos([])}
                className="text-xs font-semibold text-rose-600 hover:underline"
              >
                Xóa tất cả ảnh
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 max-h-56 overflow-y-auto p-2.5 rounded-xl bg-zinc-50 border border-zinc-200">
            {photos.length === 0 ? (
              <div className="col-span-full py-6 text-center text-xs text-zinc-400">
                Chưa có ảnh nào được nạp
              </div>
            ) : (
              photos.map((p) => (
                <div key={p.id} className="bg-white rounded-lg border border-zinc-200 overflow-hidden">
                  <div className="aspect-square bg-zinc-100">
                    <ResilientPhoto photo={p} className="w-full h-full object-cover" />
                  </div>
                  <div className="px-1.5 py-1 text-[10px] font-mono font-medium text-zinc-700 truncate" title={p.name}>
                    {p.name}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2.5 pt-2 border-t border-zinc-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSave}
            className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-zinc-900 hover:bg-zinc-800 disabled:opacity-60 text-white"
          >
            {isSaving ? 'Đang lưu cấu hình...' : 'Lưu Cấu Hình Album'}
          </button>
        </div>
      </div>
    </div>
  );
};
