import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crown,
  BookOpen,
  Download,
  X,
  Camera,
} from 'lucide-react';
import { ResilientPhoto } from './ResilientPhoto';
import type { Album, Photo, StudioSettings } from '../types/studio';

interface LightboxModalProps {
  album: Album;
  settings: StudioSettings;
  photoIndex: number | null;
  onClose: () => void;
  onNavigate: (step: number) => void;
  onToggleSelection: (photoId: string, target: 'portal' | 'album') => void;
  onSaveNote: (photoId: string, note: string) => void;
  onDownloadPhoto: (photo: Photo) => void;
}

export const LightboxModal: React.FC<LightboxModalProps> = ({
  album,
  settings,
  photoIndex,
  onClose,
  onNavigate,
  onToggleSelection,
  onSaveNote,
  onDownloadPhoto,
}) => {
  const isOpen = photoIndex !== null && Boolean(album.photos[photoIndex]);
  const photo = isOpen && photoIndex !== null ? album.photos[photoIndex] : null;
  const [noteInput, setNoteInput] = useState('');
  const touchStartX = useRef(0);

  useEffect(() => {
    if (photo) {
      setNoteInput((album.photoNotes && album.photoNotes[photo.id]) || '');
    }
  }, [photo, album.photoNotes]);

  useEffect(() => {
    if (!isOpen || !photo) return;
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      if (e.key === 'Escape') {
        onClose();
      } else if (!isTyping && e.key === 'ArrowLeft') {
        onNavigate(-1);
      } else if (!isTyping && e.key === 'ArrowRight') {
        onNavigate(1);
      } else if (!isTyping && e.key === '1') {
        onToggleSelection(photo.id, 'portal');
      } else if (!isTyping && e.key === '2') {
        onToggleSelection(photo.id, 'album');
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, photo, onClose, onNavigate, onToggleSelection]);

  if (!isOpen || !photo || photoIndex === null) return null;

  const isPortal = (album.portalSelected || []).includes(photo.id);
  const isAlbum = (album.albumSelected || []).includes(photo.id);

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950/95 backdrop-blur-md flex flex-col">
      {/* Header Lightbox */}
      <div className="px-4 py-3 flex items-center justify-between gap-3 text-white border-b border-white/10 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-xs font-mono tabular-nums text-zinc-400 shrink-0">
            {photoIndex + 1} / {album.photos.length}
          </span>
          <span className="text-xs sm:text-sm font-mono font-semibold truncate text-amber-300">
            {photo.name}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onDownloadPhoto(photo)}
            className="px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-zinc-950 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Tải Ảnh Về</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng trình xem ảnh"
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Vùng hiển thị ảnh chính */}
      <div
        onTouchStart={(e) => {
          touchStartX.current = e.changedTouches[0].screenX;
        }}
        onTouchEnd={(e) => {
          const diff = e.changedTouches[0].screenX - touchStartX.current;
          if (Math.abs(diff) > 45) {
            onNavigate(diff < 0 ? 1 : -1);
          }
        }}
        className="relative flex-1 flex items-center justify-center p-3 sm:p-6 overflow-hidden select-none"
      >
        <button
          type="button"
          onClick={() => onNavigate(-1)}
          aria-label="Ảnh trước"
          className="absolute left-2 sm:left-5 z-10 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-black/60 hover:bg-black/85 text-white border border-white/20 flex items-center justify-center transition-colors"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div className="inline-flex flex-col max-h-full max-w-full rounded-xl overflow-hidden shadow-2xl border border-white/15 bg-zinc-900">
          <ResilientPhoto
            photo={photo}
            className="max-h-[calc(100vh-235px)] sm:max-h-[calc(100vh-215px)] max-w-full w-auto object-contain mx-auto"
          />

          <div className="px-3.5 py-2 bg-zinc-950 border-t border-amber-500/35 flex items-center justify-between gap-3 text-white">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-zinc-800 border border-amber-400/35 text-amber-400 flex items-center justify-center shrink-0 overflow-hidden">
                {settings.studioLogo ? (
                  <img
                    src={settings.studioLogo}
                    alt={settings.studioName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Camera className="w-3.5 h-3.5" />
                )}
              </div>
              <div className="min-w-0">
                <div className="font-serif text-xs sm:text-sm font-bold text-amber-300 truncate">
                  {settings.studioName || 'Studio Album Proofing'}
                </div>
                <div className="text-[11px] text-zinc-300 truncate">
                  {settings.studioPhone ? `Hotline: ${settings.studioPhone}` : settings.studioContactExtra}
                </div>
              </div>
            </div>
            <span className="text-[11px] font-mono text-zinc-400 shrink-0">{photo.name}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate(1)}
          aria-label="Ảnh tiếp theo"
          className="absolute right-2 sm:right-5 z-10 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-black/60 hover:bg-black/85 text-white border border-white/20 flex items-center justify-center transition-colors"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Thanh công cụ chọn & góp ý */}
      <div className="bg-zinc-900 border-t border-white/10 px-4 py-3 shrink-0">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onToggleSelection(photo.id, 'portal')}
              className={`flex-1 sm:flex-initial px-4 py-2 min-h-[40px] rounded-xl text-xs font-semibold border transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                isPortal
                  ? 'bg-amber-500 text-zinc-950 border-amber-500'
                  : 'bg-zinc-800 hover:bg-zinc-700 text-amber-300 border-zinc-700'
              }`}
            >
              <Crown className="w-3.5 h-3.5" />
              <span>Ảnh Cổng</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSelection(photo.id, 'album')}
              className={`flex-1 sm:flex-initial px-4 py-2 min-h-[40px] rounded-xl text-xs font-semibold border transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                isAlbum
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-zinc-800 hover:bg-zinc-700 text-emerald-300 border-zinc-700'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Ảnh Album</span>
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSaveNote(photo.id, noteInput);
            }}
            className="flex-1 flex items-center gap-2"
          >
            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Góp ý chỉnh sửa cho ảnh này (VD: Bóp gọn tay, làm sáng da)..."
              className="flex-1 px-3.5 py-2 min-h-[40px] rounded-xl text-xs bg-zinc-800 text-white border border-zinc-700 focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              className="px-4 py-2 min-h-[40px] rounded-xl text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-zinc-950 shrink-0 whitespace-nowrap transition-colors"
            >
              Lưu Góp Ý
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
