import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Lock,
  Sparkles,
  MessageSquare,
  SlidersHorizontal,
  Upload,
  FolderOpen,
  Trash2,
  CloudUpload,
} from 'lucide-react';
import { parseFirebaseConfigInput } from '../services/storageService';
import { ResilientPhoto } from './ResilientPhoto';
import type { Album, FirebaseConfig, Photo, StudioSettings, ToastType } from '../types/studio';

/* ==================== 1. MODAL ĐĂNG NHẬP QUẢN LÝ ==================== */
interface PinLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onVerify: (pin: string) => boolean;
}

export const PinLoginModal: React.FC<PinLoginModalProps> = ({ isOpen, onClose, onVerify }) => {
  const [pin, setPin] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setPin('');
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onVerify(pin.trim());
  };

  return (
    <div className="fixed inset-0 z-50 bg-zinc-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-zinc-200 space-y-4 text-center"
      >
        <div className="w-12 h-12 rounded-2xl bg-zinc-900 text-amber-400 flex items-center justify-center mx-auto">
          <Lock className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h3 className="font-sans tracking-tight text-lg font-bold text-zinc-900">Đăng Nhập Trang Quản Lý</h3>
          <p className="text-xs text-zinc-500">
            Nhập mật khẩu quản trị của Studio để thiết lập Album &amp; xem toàn bộ kho ảnh không bị chặn.
          </p>
        </div>
        <div>
          <input
            ref={inputRef}
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="Nhập mật khẩu (mặc định: 1234)"
            className="w-full px-4 py-2.5 text-center text-base font-mono font-bold tracking-widest bg-zinc-50 border border-zinc-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
          />
          <p className="text-[11px] text-zinc-400 mt-1.5">
            Mật khẩu mặc định ban đầu: <strong className="font-mono text-zinc-600">1234</strong>
          </p>
        </div>
        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 text-zinc-700"
          >
            Hủy
          </button>
          <button
            type="submit"
            className="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-white"
          >
            Mở Quản Lý
          </button>
        </div>
      </form>
    </div>
  );
};

/* ==================== 2. MODAL GÓP Ý TỪNG ẢNH ==================== */
interface PhotoNoteModalProps {
  photo: Photo | null;
  initialNote: string;
  onClose: () => void;
  onConfirm: (photoId: string, note: string) => void;
}

export const PhotoNoteModal: React.FC<PhotoNoteModalProps> = ({
  photo,
  initialNote,
  onClose,
  onConfirm,
}) => {
  const [note, setNote] = useState(initialNote);

  useEffect(() => {
    setNote(initialNote);
  }, [initialNote, photo?.id]);

  if (!photo) return null;

  const appendQuick = (text: string) => {
    setNote((prev) => (prev.trim() ? `${prev.trim()}, ${text.toLowerCase()}` : text));
  };

  return (
    <div className="fixed inset-0 z-50 bg-zinc-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-zinc-200 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-zinc-900 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>Góp Ý Chỉnh Sửa Ảnh</span>
          </h3>
          <button type="button" onClick={onClose} className="text-zinc-400 hover:text-zinc-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-3 p-2.5 rounded-xl bg-zinc-50 border border-zinc-200">
          <ResilientPhoto
            photo={photo}
            className="w-14 h-14 rounded-lg object-cover bg-zinc-200 shrink-0"
          />
          <div className="min-w-0">
            <div className="text-[11px] text-zinc-500">Tên tệp gốc:</div>
            <div className="text-xs font-mono font-bold text-zinc-900 truncate">{photo.name}</div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
            Yêu cầu chỉnh sửa của bạn:
          </label>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ví dụ: Bóp gọn bắp tay, xóa người phía sau, chỉnh màu sáng hơn một chút..."
            className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-zinc-50 border border-zinc-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
          />
          <div className="flex flex-wrap gap-1.5 mt-2">
            {[
              'Làm mịn da tự nhiên',
              'Bóp gọn dáng nhẹ',
              'Xóa chi tiết thừa hậu cảnh',
              'Chỉnh tông màu tươi sáng',
            ].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => appendQuick(chip)}
                className="px-2.5 py-1 rounded-lg text-[11px] bg-zinc-100 hover:bg-zinc-200 text-zinc-700 transition-colors"
              >
                + {chip}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={() => onConfirm(photo.id, note.trim())}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-zinc-900 text-white hover:bg-zinc-800"
          >
            Lưu Góp Ý
          </button>
        </div>
      </div>
    </div>
  );
};

/* ==================== 3. MODAL GÓP Ý CHUNG ==================== */
interface GeneralNoteModalProps {
  isOpen: boolean;
  initialNote: string;
  onClose: () => void;
  onConfirm: (note: string) => void;
}

export const GeneralNoteModal: React.FC<GeneralNoteModalProps> = ({
  isOpen,
  initialNote,
  onClose,
  onConfirm,
}) => {
  const [note, setNote] = useState(initialNote);

  useEffect(() => {
    if (isOpen) setNote(initialNote);
  }, [isOpen, initialNote]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-zinc-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-zinc-200 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-zinc-900 flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-amber-500" />
            <span>Góp Ý Chung Cho Toàn Bộ Album</span>
          </h3>
          <button type="button" onClick={onClose} className="text-zinc-400 hover:text-zinc-700">
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-xs text-zinc-500">
          Bạn có yêu cầu chung nào về phong cách dàn trang Album, tông màu hoặc chữ in trên Ảnh Cổng không?
        </p>
        <textarea
          rows={4}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Ví dụ: Dàn trang album theo phong cách tối giản Hàn Quốc, chèn tên cô dâu chú rể ở trang bìa..."
          className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-zinc-50 border border-zinc-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
        />
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-zinc-100 text-zinc-700"
          >
            Đóng
          </button>
          <button
            type="button"
            onClick={() => onConfirm(note.trim())}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-zinc-900 text-white"
          >
            Xác Nhận
          </button>
        </div>
      </div>
    </div>
  );
};

/* ==================== 4. MODAL CÀI ĐẶT THƯƠNG HIỆU & ĐỒNG BỘ ==================== */
interface StudioBrandingModalProps {
  isOpen: boolean;
  settings: StudioSettings;
  isCloudConnected: boolean;
  onClose: () => void;
  onSave: (nextSettings: StudioSettings, customFirebaseConfig: FirebaseConfig | null) => Promise<void>;
  showToast: (msg: string, type?: ToastType) => void;
}

export const StudioBrandingModal: React.FC<StudioBrandingModalProps> = ({
  isOpen,
  settings,
  isCloudConnected,
  onClose,
  onSave,
  showToast,
}) => {
  const [studioName, setStudioName] = useState(settings.studioName);
  const [studioPhone, setStudioPhone] = useState(settings.studioPhone);
  const [studioAddress, setStudioAddress] = useState(settings.studioAddress);
  const [studioContactExtra, setStudioContactExtra] = useState(settings.studioContactExtra);
  const [adminPin, setAdminPin] = useState(settings.adminPin);
  const [publicSiteUrl, setPublicSiteUrl] = useState(settings.publicSiteUrl);
  const [studioLogo, setStudioLogo] = useState(settings.studioLogo);
  const [logoUrlInput, setLogoUrlInput] = useState('');
  const [rawFirebaseText, setRawFirebaseText] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setStudioName(settings.studioName);
    setStudioPhone(settings.studioPhone);
    setStudioAddress(settings.studioAddress);
    setStudioContactExtra(settings.studioContactExtra);
    setAdminPin(settings.adminPin);
    setPublicSiteUrl(settings.publicSiteUrl);
    setStudioLogo(settings.studioLogo);
    setLogoUrlInput(settings.studioLogo && !settings.studioLogo.startsWith('data:') ? settings.studioLogo : '');
    setRawFirebaseText(settings.firebaseConfig ? JSON.stringify(settings.firebaseConfig, null, 2) : '');
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSize = 180;
        let w = img.width;
        let h = img.height;
        if (w > h) {
          if (w > maxSize) {
            h = Math.round((h * maxSize) / w);
            w = maxSize;
          }
        } else if (h > maxSize) {
          w = Math.round((w * maxSize) / h);
          h = maxSize;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, w, h);
        setStudioLogo(canvas.toDataURL('image/png', 0.9));
        setLogoUrlInput('');
        showToast('Đã tải ảnh Logo lên khung xem trước!', 'success');
      };
      img.src = String(ev.target?.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    if (adminPin.trim().length < 4) {
      showToast('Mật khẩu quản lý cần tối thiểu 4 ký tự!', 'warning');
      return;
    }

    let parsedFb: FirebaseConfig | null = null;
    if (rawFirebaseText.trim()) {
      parsedFb = parseFirebaseConfigInput(rawFirebaseText);
      if (!parsedFb) {
        showToast('Đoạn mã firebaseConfig chưa hợp lệ!', 'error');
        return;
      }
    }

    setIsSaving(true);
    await onSave(
      {
        ...settings,
        studioName: studioName.trim() || 'Studio Album Proofing',
        studioPhone: studioPhone.trim(),
        studioAddress: studioAddress.trim(),
        studioContactExtra: studioContactExtra.trim(),
        adminPin: adminPin.trim(),
        publicSiteUrl: publicSiteUrl.trim(),
        studioLogo,
        firebaseConfig: parsedFb || settings.firebaseConfig,
      },
      parsedFb,
    );
    setIsSaving(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-zinc-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6 shadow-2xl border border-zinc-200 space-y-5">
        <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
          <h2 className="font-sans tracking-tight text-lg font-bold text-zinc-900 flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-emerald-600" />
            <span>Cài Đặt Studio, Bảo Mật &amp; Đồng Bộ</span>
          </h2>
          <button type="button" onClick={onClose} className="text-zinc-400 hover:text-zinc-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Trạng thái đồng bộ */}
        <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
              <CloudUpload className="w-4 h-4 text-emerald-600" />
              <span>1. Tự động lưu &amp; đồng bộ đám mây</span>
            </h3>
            <span className="text-[11px] font-semibold text-emerald-800">
              {isCloudConnected ? '✓ Đã kết nối đám mây' : 'Đang lưu cục bộ'}
            </span>
          </div>
          <p className="text-xs text-emerald-900 leading-relaxed">
            Mọi album, logo và lựa chọn của khách hàng được tự động lưu đồng bộ ngay lập tức, an toàn khi tải lại trang hoặc mở trên nhiều thiết bị.
          </p>

          <details className="bg-white rounded-xl border border-emerald-200 p-3 text-xs text-zinc-700">
            <summary className="font-semibold text-zinc-700 cursor-pointer select-none">
              Tùy chọn nâng cao: Cấu hình Firebase Firestore riêng
            </summary>
            <div className="mt-2.5 space-y-2">
              <p className="text-[11px] text-zinc-500">
                Dán JSON hoặc đoạn mã <code>firebaseConfig</code> của dự án Firebase Firestore:
              </p>
              <textarea
                rows={4}
                value={rawFirebaseText}
                onChange={(e) => setRawFirebaseText(e.target.value)}
                placeholder='{ "apiKey": "AIza...", "projectId": "...", ... }'
                className="w-full p-2 text-xs font-mono bg-zinc-50 border border-zinc-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </details>
        </div>

        {/* Link trang web công khai */}
        <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2">
          <label className="block text-xs font-bold text-zinc-800">
            2. Địa chỉ trang web chính thức (Google Sites hoặc domain riêng)
          </label>
          <input
            type="url"
            value={publicSiteUrl}
            onChange={(e) => setPublicSiteUrl(e.target.value)}
            placeholder="VD: https://sites.google.com/view/studiokomni-sang/full-page-embed"
            className="w-full px-3.5 py-2 text-xs sm:text-sm bg-white border border-zinc-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
          />
        </div>

        {/* Thương hiệu Studio & Mật khẩu */}
        <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3.5">
          <div className="text-xs font-bold text-zinc-800">
            3. Tên Studio, Logo, Liên hệ &amp; Mật khẩu Quản lý
          </div>

          <div className="p-3 rounded-xl bg-zinc-900 text-white border border-zinc-700 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-zinc-800 text-amber-400 flex items-center justify-center shrink-0 overflow-hidden border border-amber-400/35">
                {studioLogo ? (
                  <img src={studioLogo} alt="Preview Logo" className="w-full h-full object-cover" />
                ) : (
                  <FolderOpen className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0">
                <div className="font-sans tracking-tight text-sm sm:text-base font-bold text-amber-300 truncate">
                  {studioName || 'Studio Album Proofing'}
                </div>
                <div className="text-xs text-zinc-300 truncate">
                  {studioPhone ? `Hotline: ${studioPhone}` : 'Chưa nhập số điện thoại'}
                </div>
              </div>
            </div>
            <span className="text-[10px] font-mono text-zinc-400 shrink-0 hidden sm:inline">
              Chân ảnh &amp; Footer
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Tên Studio *</label>
              <input
                type="text"
                value={studioName}
                onChange={(e) => setStudioName(e.target.value)}
                className="w-full px-3.5 py-2 text-xs sm:text-sm font-semibold bg-white border border-zinc-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Hotline *</label>
              <input
                type="text"
                value={studioPhone}
                onChange={(e) => setStudioPhone(e.target.value)}
                className="w-full px-3.5 py-2 text-xs sm:text-sm font-semibold bg-white border border-zinc-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Địa chỉ Studio</label>
              <input
                type="text"
                value={studioAddress}
                onChange={(e) => setStudioAddress(e.target.value)}
                className="w-full px-3.5 py-2 text-xs sm:text-sm bg-white border border-zinc-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">Zalo / Fanpage</label>
              <input
                type="text"
                value={studioContactExtra}
                onChange={(e) => setStudioContactExtra(e.target.value)}
                className="w-full px-3.5 py-2 text-xs sm:text-sm bg-white border border-zinc-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Mật khẩu Trang Quản Lý *
              </label>
              <input
                type="text"
                value={adminPin}
                onChange={(e) => setAdminPin(e.target.value)}
                className="w-full px-3.5 py-2 text-xs sm:text-sm font-mono font-bold bg-white border border-zinc-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-zinc-700">Logo Studio</label>
            <div className="flex flex-wrap items-center gap-2">
              <label className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-white cursor-pointer transition-colors inline-flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5 text-amber-400" />
                <span>Chọn Ảnh Logo Từ Máy</span>
                <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
              </label>
              <button
                type="button"
                onClick={() => {
                  setStudioLogo('');
                  setLogoUrlInput('');
                }}
                className="px-3 py-2 rounded-xl text-xs font-medium bg-white hover:bg-zinc-100 text-zinc-700 border border-zinc-200"
              >
                Dùng Icon Mặc Định
              </button>
            </div>
            <input
              type="text"
              value={logoUrlInput}
              onChange={(e) => {
                setLogoUrlInput(e.target.value);
                setStudioLogo(e.target.value.trim());
              }}
              placeholder="Hoặc dán URL ảnh logo (https://...)"
              className="w-full px-3.5 py-2 text-xs bg-white border border-zinc-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-zinc-100 text-zinc-700"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSave}
            className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white"
          >
            {isSaving ? 'Đang lưu...' : 'Lưu & Áp Dụng Cài Đặt'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ==================== 5. MODAL XÁC NHẬN XÓA ALBUM ==================== */
interface DeleteAlbumModalProps {
  album: Album | null;
  onClose: () => void;
  onConfirmDelete: (albumId: string, title: string) => Promise<void>;
}

export const DeleteAlbumModal: React.FC<DeleteAlbumModalProps> = ({
  album,
  onClose,
  onConfirmDelete,
}) => {
  const [isDeleting, setIsDeleting] = useState(false);

  if (!album) return null;

  const handleConfirm = async () => {
    setIsDeleting(true);
    await onConfirmDelete(album.id, album.title);
    setIsDeleting(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-zinc-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-zinc-200 space-y-4 text-center">
        <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
          <Trash2 className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-bold text-zinc-900">Xóa Album Này?</h3>
          <p className="text-xs text-zinc-500 leading-relaxed">
            Bạn có chắc muốn xóa <strong className="text-zinc-800">{album.title}</strong>? Toàn bộ thiết lập và lựa chọn của khách trong album này sẽ bị xóa vĩnh viễn.
          </p>
        </div>
        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 text-zinc-700"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={handleConfirm}
            className="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white"
          >
            {isDeleting ? 'Đang xóa...' : 'Xóa Album'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ==================== 5B. MODAL XÁC NHẬN XÓA LỰA CHỌN CỦA KHÁCH ==================== */
interface ClearSelectionsModalProps {
  target: 'portal' | 'album' | 'all' | null;
  albumTitle: string;
  hasNotes: boolean;
  onClose: () => void;
  onConfirm: (target: 'portal' | 'album' | 'all', includeNotes: boolean) => Promise<void>;
}

export const ClearSelectionsModal: React.FC<ClearSelectionsModalProps> = ({
  target,
  albumTitle,
  hasNotes,
  onClose,
  onConfirm,
}) => {
  const [includeNotes, setIncludeNotes] = useState(false);
  const [isClearing, setIsClearing] = useState(false);

  useEffect(() => {
    if (target) setIncludeNotes(false);
  }, [target]);

  if (!target) return null;

  const targetLabel =
    target === 'portal'
      ? 'tất cả Ảnh Cổng đã chọn'
      : target === 'album'
        ? 'tất cả Ảnh Album đã chọn'
        : 'toàn bộ Ảnh Cổng & Ảnh Album đã chọn';

  const handleConfirm = async () => {
    setIsClearing(true);
    await onConfirm(target, target === 'all' ? includeNotes : false);
    setIsClearing(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-zinc-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-zinc-200 space-y-4 text-center">
        <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
          <Trash2 className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-bold text-zinc-900">Xóa Bỏ Các Lựa Chọn?</h3>
          <p className="text-xs text-zinc-500 leading-relaxed">
            Bạn có chắc muốn xóa <strong className="text-zinc-800">{targetLabel}</strong> trong album{' '}
            <strong className="text-zinc-800">{albumTitle}</strong> để khách chọn lại từ đầu?
          </p>
        </div>

        {target === 'all' && hasNotes && (
          <label className="flex items-center justify-center gap-2 text-xs text-zinc-700 bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeNotes}
              onChange={(e) => setIncludeNotes(e.target.checked)}
              className="rounded border-zinc-300 text-rose-600 focus:ring-rose-500"
            />
            <span>Xóa luôn ghi chú chỉnh sửa ảnh &amp; góp ý chung</span>
          </label>
        )}

        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 text-zinc-700"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={isClearing}
            onClick={handleConfirm}
            className="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white"
          >
            {isClearing ? 'Đang xóa...' : 'Xác Nhận Xóa'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ==================== 6. MODAL HƯỚNG DẪN DRIVE & GOOGLE SITES ==================== */
export const DriveHelpModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 bg-zinc-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-zinc-200 space-y-3">
        <h3 className="text-base font-bold text-zinc-900">Hướng Dẫn Lấy Link Google Drive</h3>
        <ol className="list-decimal list-inside space-y-2 text-xs sm:text-sm text-zinc-700 leading-relaxed">
          <li>
            Mở <strong>Google Drive</strong>, chuột phải vào thư mục ảnh của khách → chọn{' '}
            <strong>Chia sẻ (Share)</strong>.
          </li>
          <li>
            Ở phần <em>Quyền truy cập chung</em>, chọn{' '}
            <strong>&quot;Bất kỳ ai có đường liên kết&quot;</strong>.
          </li>
          <li>
            Nhấn <strong>Sao chép đường liên kết</strong>, dán vào ô nhập và bấm{' '}
            <strong>Lấy Ảnh Drive</strong>.
          </li>
          <li>
            Nếu thư mục bị giới hạn, dùng nút <strong>1. Mở Danh Sách Drive</strong> → nhấn{' '}
            <kbd className="px-1 bg-zinc-100 border rounded">Ctrl+U</kbd>,{' '}
            <kbd className="px-1 bg-zinc-100 border rounded">Ctrl+A</kbd>,{' '}
            <kbd className="px-1 bg-zinc-100 border rounded">Ctrl+C</kbd> rồi dán vào ô trích xuất.
          </li>
        </ol>
        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-zinc-900 text-white"
          >
            Đã Hiểu
          </button>
        </div>
      </div>
    </div>
  );
};

export const SitesGuideModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 bg-zinc-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 shadow-2xl border border-zinc-200 space-y-3">
        <h3 className="text-base font-bold text-zinc-900">Cách Đưa Lên Sites.Google.Com</h3>
        <ol className="list-decimal list-inside space-y-2 text-xs sm:text-sm text-zinc-700 leading-relaxed">
          <li>
            Mở trang chỉnh sửa <strong>Google Sites</strong> (<code>sites.google.com</code>) của bạn.
          </li>
          <li>
            Ở cột bên phải, chọn <strong>Chèn (Insert)</strong> → nhấn <strong>Nhúng (Embed)</strong>.
          </li>
          <li>
            Chọn tab <strong>Theo URL (By URL)</strong> để dán đường dẫn ứng dụng công khai của bạn.
          </li>
          <li>
            Khi khách mở trang Google Sites chung chưa gắn <code>?album=MÃ</code>, hệ thống sẽ tự động hiện Cổng Nhập Mã Album để bảo vệ kho ảnh.
          </li>
        </ol>
        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-zinc-900 text-white"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
