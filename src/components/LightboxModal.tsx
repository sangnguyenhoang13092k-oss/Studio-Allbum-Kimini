import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crown,
  BookOpen,
  Download,
  X,
  Camera,
  ZoomIn,
  ZoomOut,
  RotateCcw,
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

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function getTouchDistance(touches: React.TouchList): number {
  if (touches.length < 2) return 0;
  const dx = touches[0].clientX - touches[1].clientX;
  const dy = touches[0].clientY - touches[1].clientY;
  return Math.hypot(dx, dy);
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

  // Zoom & pan state
  const [zoomScale, setZoomScale] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const dragStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0, moved: false });
  const touchSwipeStartX = useRef(0);
  const pinchStartDistRef = useRef(0);
  const pinchStartScaleRef = useRef(1);
  const lastTapTimeRef = useRef(0);

  const resetZoom = useCallback(() => {
    setZoomScale(1);
    setPan({ x: 0, y: 0 });
    setIsDragging(false);
  }, []);

  const clampPan = useCallback((nextX: number, nextY: number, scale: number) => {
    if (scale <= 1) return { x: 0, y: 0 };
    const rect = stageRef.current?.getBoundingClientRect();
    const maxX = rect ? ((scale - 1) * rect.width) / 2 : 600;
    const maxY = rect ? ((scale - 1) * rect.height) / 2 : 450;
    return {
      x: clamp(nextX, -maxX, maxX),
      y: clamp(nextY, -maxY, maxY),
    };
  }, []);

  const applyZoom = useCallback(
    (nextScale: number) => {
      const clamped = clamp(Math.round(nextScale * 100) / 100, MIN_ZOOM, MAX_ZOOM);
      setZoomScale(clamped);
      if (clamped <= 1) {
        setPan({ x: 0, y: 0 });
      } else {
        setPan((prev) => clampPan(prev.x, prev.y, clamped));
      }
    },
    [clampPan],
  );

  useEffect(() => {
    if (photo) {
      setNoteInput((album.photoNotes && album.photoNotes[photo.id]) || '');
    }
  }, [photo, album.photoNotes]);

  useEffect(() => {
    resetZoom();
  }, [photo?.id, isOpen, resetZoom]);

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
      } else if (!isTyping && (e.key === '+' || e.key === '=')) {
        applyZoom(zoomScale + 0.5);
      } else if (!isTyping && e.key === '-') {
        applyZoom(zoomScale - 0.5);
      } else if (!isTyping && e.key === '0') {
        resetZoom();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, photo, zoomScale, applyZoom, resetZoom, onClose, onNavigate, onToggleSelection]);

  if (!isOpen || !photo || photoIndex === null) return null;

  const isPortal = (album.portalSelected || []).includes(photo.id);
  const isAlbum = (album.albumSelected || []).includes(photo.id);
  const zoomPercent = Math.round(zoomScale * 100);

  const handleDoubleAction = () => {
    if (zoomScale > 1.05) {
      resetZoom();
    } else {
      applyZoom(2.5);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const delta = e.deltaY < 0 ? 0.25 : -0.25;
    applyZoom(zoomScale + delta);
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (zoomScale <= 1) return;
    e.preventDefault();
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
      moved: false,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDragging || zoomScale <= 1) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      dragStartRef.current.moved = true;
    }
    setPan(clampPan(dragStartRef.current.panX + dx, dragStartRef.current.panY + dy, zoomScale));
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      pinchStartDistRef.current = getTouchDistance(e.touches);
      pinchStartScaleRef.current = zoomScale;
      setIsDragging(false);
      return;
    }

    if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTapTimeRef.current < 280) {
        handleDoubleAction();
        lastTapTimeRef.current = 0;
        return;
      }
      lastTapTimeRef.current = now;

      touchSwipeStartX.current = e.touches[0].screenX;
      if (zoomScale > 1) {
        setIsDragging(true);
        dragStartRef.current = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
          panX: pan.x,
          panY: pan.y,
          moved: false,
        };
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartDistRef.current > 0) {
      const dist = getTouchDistance(e.touches);
      const ratio = dist / pinchStartDistRef.current;
      applyZoom(pinchStartScaleRef.current * ratio);
      return;
    }

    if (e.touches.length === 1 && isDragging && zoomScale > 1) {
      const dx = e.touches[0].clientX - dragStartRef.current.x;
      const dy = e.touches[0].clientY - dragStartRef.current.y;
      setPan(clampPan(dragStartRef.current.panX + dx, dragStartRef.current.panY + dy, zoomScale));
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchStartDistRef.current = 0;
    }
    setIsDragging(false);

    if (zoomScale === 1 && e.changedTouches.length === 1) {
      const diff = e.changedTouches[0].screenX - touchSwipeStartX.current;
      if (Math.abs(diff) > 50) {
        onNavigate(diff < 0 ? 1 : -1);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950/95 backdrop-blur-md flex flex-col">
      {/* Header Lightbox */}
      <div className="px-3 sm:px-4 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2.5 text-white border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-xs font-mono tabular-nums text-zinc-400 shrink-0">
            {photoIndex + 1} / {album.photos.length}
          </span>
          <span className="text-xs sm:text-sm font-mono font-semibold truncate text-amber-300 max-w-[140px] sm:max-w-xs">
            {photo.name}
          </span>
        </div>

        {/* Bộ điều khiển Phóng To / Thu Nhỏ (Zoom) */}
        <div className="flex items-center gap-1 bg-zinc-900 border border-white/15 rounded-xl p-1 shrink-0">
          <button
            type="button"
            onClick={() => applyZoom(zoomScale - 0.5)}
            disabled={zoomScale <= MIN_ZOOM}
            title="Thu nhỏ (-)"
            aria-label="Thu nhỏ ảnh"
            className="w-8 h-8 rounded-lg hover:bg-white/10 disabled:opacity-35 text-white flex items-center justify-center transition-colors"
          >
            <ZoomOut className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => (zoomScale > 1 ? resetZoom() : applyZoom(2))}
            title={zoomScale > 1 ? 'Đặt lại 100% (0)' : 'Phóng to 200%'}
            className="px-2.5 h-8 rounded-lg hover:bg-white/10 text-xs font-mono font-semibold tabular-nums text-amber-300 transition-colors min-w-[54px] text-center"
          >
            {zoomPercent}%
          </button>

          <button
            type="button"
            onClick={() => applyZoom(zoomScale + 0.5)}
            disabled={zoomScale >= MAX_ZOOM}
            title="Phóng to (+)"
            aria-label="Phóng to ảnh"
            className="w-8 h-8 rounded-lg hover:bg-white/10 disabled:opacity-35 text-white flex items-center justify-center transition-colors"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          {zoomScale > 1 && (
            <button
              type="button"
              onClick={resetZoom}
              title="Đưa về kích thước gốc (100%)"
              aria-label="Đặt lại thu phóng"
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onDownloadPhoto(photo)}
            className="px-3 sm:px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-zinc-950 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Tải Ảnh Về</span>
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

      {/* Vùng hiển thị ảnh chính có Zoom & Kéo di chuyển */}
      <div
        ref={stageRef}
        onWheel={handleWheel}
        onDoubleClick={handleDoubleAction}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        style={{ touchAction: zoomScale > 1 ? 'none' : 'pan-y' }}
        className={`relative flex-1 flex items-center justify-center p-3 sm:p-6 overflow-hidden select-none ${
          zoomScale > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
        }`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onNavigate(-1);
          }}
          aria-label="Ảnh trước"
          className="absolute left-2 sm:left-5 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-black/65 hover:bg-black/90 text-white border border-white/20 flex items-center justify-center transition-colors"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div className="inline-flex flex-col max-h-full max-w-full rounded-xl overflow-hidden shadow-2xl border border-white/15 bg-zinc-900">
          <div className="overflow-hidden flex items-center justify-center bg-zinc-950">
            <div
              style={{
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoomScale})`,
                transition: isDragging ? 'none' : 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
              className="origin-center"
            >
              <ResilientPhoto
                photo={photo}
                className="max-h-[calc(100vh-245px)] sm:max-h-[calc(100vh-225px)] max-w-full w-auto object-contain mx-auto pointer-events-none"
              />
            </div>
          </div>

          <div className="px-3.5 py-2 bg-zinc-950 border-t border-amber-500/35 flex items-center justify-between gap-3 text-white z-10">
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
                <div className="font-sans tracking-tight text-xs sm:text-sm font-bold text-amber-300 truncate">
                  {settings.studioName || 'Studio Album Proofing'}
                </div>
                <div className="text-[11px] text-zinc-300 truncate">
                  {settings.studioPhone ? `Hotline: ${settings.studioPhone}` : settings.studioContactExtra}
                </div>
              </div>
            </div>
            <span className="text-[11px] font-mono text-zinc-400 shrink-0 hidden sm:inline">
              {zoomScale > 1 ? 'Kéo ảnh để soi chi tiết · Nhấn đúp để thu về' : photo.name}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onNavigate(1);
          }}
          aria-label="Ảnh tiếp theo"
          className="absolute right-2 sm:right-5 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-black/65 hover:bg-black/90 text-white border border-white/20 flex items-center justify-center transition-colors"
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
