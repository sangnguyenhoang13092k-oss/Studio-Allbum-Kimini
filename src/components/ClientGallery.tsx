import React, { useMemo, useState } from 'react';
import {
  Crown,
  BookOpen,
  Search,
  X,
  LayoutGrid,
  MessageSquarePlus,
  Download,
  ZoomIn,
  Sparkles,
  CloudUpload,
  CheckCircle2,
  Lock,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import { ResilientPhoto } from './ResilientPhoto';
import type { Album, ClientFilter, GridAspect, Photo, StudioSettings } from '../types/studio';

interface ClientGalleryProps {
  album: Album;
  allAlbums: Album[];
  settings: StudioSettings;
  adminAuthenticated: boolean;
  hasUnsavedChanges: boolean;
  isSaving: boolean;
  onSelectAlbumByAdmin: (albumId: string) => void;
  onBackToAdmin: () => void;
  onSwitchCode: (code: string) => boolean;
  onLockCodeGate: () => void;
  onTogglePhotoSelection: (photoId: string, target: 'portal' | 'album') => void;
  onOpenPhotoNote: (photoId: string) => void;
  onOpenGeneralNote: () => void;
  onOpenLightbox: (photoId: string) => void;
  onDownloadPhoto: (photo: Photo) => void;
  onSaveSelection: () => void;
}

export const ClientGallery: React.FC<ClientGalleryProps> = ({
  album,
  allAlbums,
  settings,
  adminAuthenticated,
  hasUnsavedChanges,
  isSaving,
  onSelectAlbumByAdmin,
  onBackToAdmin,
  onSwitchCode,
  onLockCodeGate,
  onTogglePhotoSelection,
  onOpenPhotoNote,
  onOpenGeneralNote,
  onOpenLightbox,
  onDownloadPhoto,
  onSaveSelection,
}) => {
  const [filter, setFilter] = useState<ClientFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [gridAspect, setGridAspect] = useState<GridAspect>('4/3');
  const [quickCode, setQuickCode] = useState(album.code || '');

  const portalSet = useMemo(() => new Set(album.portalSelected || []), [album.portalSelected]);
  const albumSet = useMemo(() => new Set(album.albumSelected || []), [album.albumSelected]);
  const notesMap = album.photoNotes || {};

  const portalCount = album.portalSelected?.length || 0;
  const albumCount = album.albumSelected?.length || 0;
  const notesCount = Object.keys(notesMap).length;
  const unselectedCount = useMemo(
    () => album.photos.filter((p) => !portalSet.has(p.id) && !albumSet.has(p.id)).length,
    [album.photos, portalSet, albumSet],
  );

  const portalPct = album.portalQuota > 0 ? Math.min(100, Math.round((portalCount / album.portalQuota) * 100)) : 100;
  const albumPct = album.albumQuota > 0 ? Math.min(100, Math.round((albumCount / album.albumQuota) * 100)) : 100;
  const portalRemaining = Math.max(0, album.portalQuota - portalCount);
  const albumRemaining = Math.max(0, album.albumQuota - albumCount);

  const filteredPhotos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return album.photos.filter((photo) => {
      if (q && !photo.name.toLowerCase().includes(q)) return false;
      if (filter === 'portal') return portalSet.has(photo.id);
      if (filter === 'album') return albumSet.has(photo.id);
      if (filter === 'notes') return Boolean(notesMap[photo.id]);
      if (filter === 'unselected') return !portalSet.has(photo.id) && !albumSet.has(photo.id);
      return true;
    });
  }, [album.photos, searchQuery, filter, portalSet, albumSet, notesMap]);

  const cycleAspect = () => {
    const order: GridAspect[] = ['4/3', 'square', 'auto'];
    setGridAspect(order[(order.indexOf(gridAspect) + 1) % order.length]);
  };

  const aspectLabel =
    gridAspect === 'square' ? 'Khung vuông 1:1' : gridAspect === 'auto' ? 'Tỷ lệ gốc' : 'Khung đều 4:3';

  const aspectClass =
    gridAspect === 'square'
      ? 'aspect-square'
      : gridAspect === 'auto'
        ? 'aspect-[4/3] sm:aspect-auto min-h-[190px]'
        : 'aspect-[4/3]';

  const imgFitClass = gridAspect === 'auto' ? 'object-contain bg-zinc-100' : 'object-cover';

  const handleQuickCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (quickCode.trim()) {
      onSwitchCode(quickCode.trim().toUpperCase());
    }
  };

  return (
    <>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-6 space-y-5">
        {/* Thanh Quyền Xem Trực Tiếp Dành Cho Chủ Studio (khi đang ở phiên Quản Lý) */}
        {adminAuthenticated && (
          <div className="bg-zinc-900 text-white rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs">
              <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="font-medium text-zinc-200">
                Đang xem với quyền <strong className="text-white">Quản trị Studio</strong> (mở khóa trực tiếp tất cả album)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {allAlbums.length > 1 && (
                <select
                  aria-label="Chọn nhanh album xem trước"
                  value={album.id}
                  onChange={(e) => onSelectAlbumByAdmin(e.target.value)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-800 border border-zinc-700 text-white focus:outline-none focus:border-amber-400 max-w-[260px]"
                >
                  {allAlbums.map((a) => (
                    <option key={a.id} value={a.id}>
                      [{a.code}] {a.title}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={onBackToAdmin}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-zinc-950 transition-colors whitespace-nowrap"
              >
                Quay lại Quản Lý
              </button>
            </div>
          </div>
        )}

        {/* Header Album: Metadata sạch không pill + Tiêu đề Serif + Đổi mã */}
        <section className="bg-white rounded-2xl border border-zinc-200 p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
              <span>Album Khách Hàng</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-semibold text-zinc-700 tabular-nums">Mã {album.code}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{album.photos.length} ảnh gốc</span>
            </div>
            <h1 className="font-sans tracking-tight text-2xl sm:text-3xl font-bold text-zinc-900 leading-snug">
              {album.title}
            </h1>
            <p className="text-xs sm:text-sm text-zinc-600">
              Chọn đúng{' '}
              <strong className="text-zinc-900 tabular-nums">{album.portalQuota} Ảnh Cổng</strong> và{' '}
              <strong className="text-zinc-900 tabular-nums">{album.albumQuota} Ảnh Album</strong> bên dưới, sau đó nhấn{' '}
              <strong className="text-zinc-900">Lưu Lựa Chọn</strong>.
            </p>
          </div>

          {/* Đổi mã / Khóa cổng */}
          <div className="flex items-center gap-2 shrink-0">
            <form
              onSubmit={handleQuickCodeSubmit}
              className="inline-flex items-center p-1 rounded-xl bg-zinc-50 border border-zinc-200"
            >
              <input
                type="text"
                value={quickCode}
                onChange={(e) => setQuickCode(e.target.value.toUpperCase())}
                placeholder="Mã khác..."
                aria-label="Nhập mã album khác"
                className="w-24 sm:w-28 px-2.5 py-1.5 text-xs font-mono font-semibold uppercase text-zinc-800 bg-transparent focus:outline-none"
              />
              <button
                type="submit"
                title="Mở Album theo mã"
                className="w-8 h-8 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white flex items-center justify-center transition-colors"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </form>

            {!adminAuthenticated && (
              <button
                type="button"
                onClick={onLockCodeGate}
                title="Quay lại cổng nhập mã"
                className="h-10 px-3 rounded-xl text-xs font-medium text-zinc-600 hover:text-zinc-900 bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Lock className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Đổi mã</span>
              </button>
            )}
          </div>
        </section>

        {/* Thanh Tiến Độ Định Mức & Bộ Lọc */}
        <section className="bg-white rounded-2xl border border-zinc-200 p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
            {/* Thẻ Ảnh Cổng */}
            <div className="p-4 rounded-xl border border-amber-200/90 bg-amber-50/40 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0">
                    <Crown className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-zinc-900 truncate">Ảnh Cổng (Ảnh Lớn)</div>
                    <div className="text-xs text-zinc-600 truncate">
                      {portalRemaining === 0
                        ? 'Đã chọn đủ số lượng quy định'
                        : `Chọn đúng số lượng quy định (còn thiếu ${portalRemaining})`}
                    </div>
                  </div>
                </div>
                <span className="text-xl sm:text-2xl font-bold text-amber-800 font-mono tabular-nums shrink-0">
                  {portalCount} / {album.portalQuota}
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-amber-100 overflow-hidden">
                <div
                  className="h-full bg-amber-600 rounded-full transition-all duration-200"
                  style={{ width: `${portalPct}%` }}
                />
              </div>
            </div>

            {/* Thẻ Ảnh Album */}
            <div className="p-4 rounded-xl border border-emerald-200/90 bg-emerald-50/40 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-zinc-900 truncate">Ảnh Album</div>
                    <div className="text-xs text-zinc-600 truncate">
                      {albumRemaining === 0
                        ? 'Đã chọn đủ số lượng quy định'
                        : `Chọn đúng số lượng quy định (còn thiếu ${albumRemaining})`}
                    </div>
                  </div>
                </div>
                <span className="text-xl sm:text-2xl font-bold text-emerald-800 font-mono tabular-nums shrink-0">
                  {albumCount} / {album.albumQuota}
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-emerald-100 overflow-hidden">
                <div
                  className="h-full bg-emerald-600 rounded-full transition-all duration-200"
                  style={{ width: `${albumPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Bộ lọc chức năng + Tìm kiếm + Đổi khung + Ghi chú chung */}
          <div className="pt-3 border-t border-zinc-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-xl overflow-x-auto no-scrollbar">
              {[
                { key: 'all' as const, label: `Tất cả (${album.photos.length})` },
                { key: 'portal' as const, label: `Ảnh Cổng (${portalCount})` },
                { key: 'album' as const, label: `Ảnh Album (${albumCount})` },
                { key: 'unselected' as const, label: `Chưa chọn (${unselectedCount})` },
                { key: 'notes' as const, label: `Có góp ý (${notesCount})` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilter(tab.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 tabular-nums transition-colors ${
                    filter === tab.key
                      ? 'bg-white text-zinc-900 shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <div className="relative flex-1 sm:w-48">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm tên tệp..."
                  className="w-full pl-8 pr-7 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Xóa tìm kiếm"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={cycleAspect}
                className="px-3 py-2 rounded-xl text-xs font-medium bg-zinc-50 hover:bg-zinc-100 text-zinc-700 border border-zinc-200 shrink-0 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <LayoutGrid className="w-3.5 h-3.5 text-zinc-500" />
                <span>{aspectLabel}</span>
              </button>

              <button
                type="button"
                onClick={onOpenGeneralNote}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border shrink-0 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  album.generalNote
                    ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-200'
                    : 'bg-zinc-50 hover:bg-zinc-100 text-zinc-700 border-zinc-200'
                }`}
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                <span>{album.generalNote ? 'Đã có góp ý chung' : 'Góp ý chung'}</span>
              </button>
            </div>
          </div>

          {album.lastSavedAt && !hasUnsavedChanges && (
            <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>
                  Đã lưu lựa chọn ({portalCount} Ảnh Cổng, {albumCount} Ảnh Album) lúc {album.lastSavedAt}
                </span>
              </span>
              <span className="font-mono text-[11px] text-emerald-700">Đã đồng bộ Studio</span>
            </div>
          )}
        </section>

        {/* Lưới Hiển Thị Ảnh */}
        {filteredPhotos.length > 0 ? (
          <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {filteredPhotos.map((photo) => {
              const isPortal = portalSet.has(photo.id);
              const isAlbum = albumSet.has(photo.id);
              const note = notesMap[photo.id] || '';

              const cardBorder = isPortal
                ? 'border-amber-600 ring-2 ring-amber-500/35 bg-amber-50/15'
                : isAlbum
                  ? 'border-emerald-600 ring-2 ring-emerald-500/30 bg-emerald-50/15'
                  : 'border-zinc-200 hover:border-zinc-300 bg-white';

              return (
                <article
                  key={photo.id}
                  className={`group rounded-2xl border ${cardBorder} overflow-hidden transition-all duration-150 flex flex-col`}
                >
                  <div
                    onClick={() => onOpenLightbox(photo.id)}
                    className={`relative ${aspectClass} w-full bg-zinc-100 overflow-hidden cursor-pointer`}
                  >
                    <ResilientPhoto
                      photo={photo}
                      className={`w-full h-full ${imgFitClass} group-hover:scale-[1.03] transition-transform duration-200`}
                    />

                    {/* Nhãn trạng thái khi đã chọn */}
                    {isPortal ? (
                      <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-amber-500 text-zinc-950 shadow-xs inline-flex items-center gap-1">
                        <Crown className="w-3 h-3" /> ẢNH CỔNG
                      </span>
                    ) : isAlbum ? (
                      <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-emerald-600 text-white shadow-xs inline-flex items-center gap-1">
                        <BookOpen className="w-3 h-3" /> ẢNH ALBUM
                      </span>
                    ) : null}

                    {/* Nút hành động nhanh */}
                    <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 opacity-95 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDownloadPhoto(photo);
                        }}
                        title="Tải ảnh về kèm thông tin Studio"
                        className="w-8 h-8 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 flex items-center justify-center shadow-xs transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenLightbox(photo.id);
                        }}
                        title="Phóng to &amp; xem chi tiết"
                        aria-label="Phóng to &amp; xem chi tiết"
                        className="w-8 h-8 rounded-lg bg-zinc-900/75 hover:bg-zinc-900 text-white flex items-center justify-center transition-colors"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Dải chân thông tin Studio */}
                    <div className="absolute inset-x-0 bottom-0 px-2.5 py-1 bg-gradient-to-t from-black/85 via-black/65 to-transparent flex items-center justify-between gap-2 text-[10px] text-white pointer-events-none">
                      <span className="font-sans tracking-tight font-semibold text-amber-300 truncate">
                        {settings.studioName || 'Studio'}
                      </span>
                      {settings.studioPhone && (
                        <span className="font-mono text-zinc-200 tabular-nums shrink-0">
                          {settings.studioPhone}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Thông tin tệp & nút chọn */}
                  <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                    <div className="text-xs font-mono font-semibold text-zinc-800 truncate" title={photo.name}>
                      {photo.name}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onTogglePhotoSelection(photo.id, 'portal')}
                        className={`min-h-[38px] py-1.5 px-2 rounded-xl text-[11px] font-semibold border transition-colors flex items-center justify-center gap-1 whitespace-nowrap ${
                          isPortal
                            ? 'bg-amber-500 text-zinc-950 border-amber-500'
                            : 'bg-zinc-50 hover:bg-amber-50 text-zinc-700 hover:text-amber-900 border-zinc-200'
                        }`}
                      >
                        <Crown className="w-3 h-3 shrink-0" />
                        <span>Cổng</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onTogglePhotoSelection(photo.id, 'album')}
                        className={`min-h-[38px] py-1.5 px-2 rounded-xl text-[11px] font-semibold border transition-colors flex items-center justify-center gap-1 whitespace-nowrap ${
                          isAlbum
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-zinc-50 hover:bg-emerald-50 text-zinc-700 hover:text-emerald-900 border-zinc-200'
                        }`}
                      >
                        <BookOpen className="w-3 h-3 shrink-0" />
                        <span>Album</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenPhotoNote(photo.id)}
                      className={`w-full min-h-[36px] py-1.5 px-2.5 rounded-xl text-[11px] font-medium border transition-colors flex items-center justify-center gap-1.5 ${
                        note
                          ? 'bg-rose-50 text-rose-800 border-rose-200'
                          : 'bg-white hover:bg-zinc-50 text-zinc-500 border-zinc-200'
                      }`}
                    >
                      <Sparkles className="w-3 h-3 shrink-0" />
                      <span className="truncate">{note || 'Góp ý chỉnh sửa'}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        ) : (
          <div className="bg-white rounded-2xl border border-zinc-200 p-10 text-center space-y-2">
            <h3 className="text-sm font-bold text-zinc-800">Không tìm thấy ảnh phù hợp</h3>
            <p className="text-xs text-zinc-500">
              Thử chuyển sang mục &quot;Tất cả&quot; hoặc xóa từ khóa tìm kiếm tên tệp.
            </p>
          </div>
        )}
      </div>

      {/* Thanh Lưu Cố Định Đáy Màn Hình (gọn nhẹ <= 15% viewport height trên mobile) */}
      <div className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-zinc-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 sm:gap-5 text-xs sm:text-sm font-semibold">
            <div className="flex items-center gap-1.5 text-zinc-800 whitespace-nowrap">
              <Crown className="w-3.5 h-3.5 text-amber-600" />
              <span>
                Cổng:{' '}
                <strong className="font-mono tabular-nums text-amber-800">
                  {portalCount}/{album.portalQuota}
                </strong>
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-zinc-800 whitespace-nowrap">
              <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
              <span>
                Album:{' '}
                <strong className="font-mono tabular-nums text-emerald-800">
                  {albumCount}/{album.albumQuota}
                </strong>
              </span>
            </div>
            {hasUnsavedChanges && (
              <span className="hidden md:inline text-xs font-medium text-amber-700">
                Có thay đổi chưa lưu
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={isSaving}
            onClick={onSaveSelection}
            className="px-4 sm:px-6 py-2.5 min-h-[42px] rounded-xl text-xs sm:text-sm font-semibold bg-zinc-900 hover:bg-zinc-800 disabled:opacity-60 text-white transition-colors inline-flex items-center gap-2 shrink-0 whitespace-nowrap"
          >
            <CloudUpload className="w-4 h-4 text-amber-400" />
            <span>{isSaving ? 'Đang lưu...' : 'Lưu Lựa Chọn'}</span>
          </button>
        </div>
      </div>
    </>
  );
};
