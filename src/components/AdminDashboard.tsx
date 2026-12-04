import React, { useMemo, useState } from 'react';
import {
  Plus,
  SlidersHorizontal,
  Download,
  Crown,
  BookOpen,
  Edit3,
  Trash2,
  Link2,
  Copy,
  FileSpreadsheet,
  MessageSquare,
  AlertTriangle,
  FolderOpen,
  Eye,
  Sparkles,
  Users,
  MonitorSmartphone,
  Activity,
  X,
} from 'lucide-react';
import { ResilientPhoto } from './ResilientPhoto';
import { buildClientShareUrl, isSandboxOrIframeUrl } from '../utils/imageExport';
import type {
  Album,
  AlbumViewerRecord,
  OnlinePresenceRecord,
  StudioSettings,
} from '../types/studio';

interface AdminDashboardProps {
  albums: Album[];
  activeAlbum: Album | null;
  settings: StudioSettings;
  viewerRecords: AlbumViewerRecord[];
  presenceRecords: OnlinePresenceRecord[];
  nowTick: number;
  onSelectAlbum: (albumId: string) => void;
  onCreateAlbum: () => void;
  onEditAlbum: () => void;
  onDeleteAlbum: () => void;
  onOpenBranding: () => void;
  onExportBackup: () => void;
  onSavePublicSiteUrl: (url: string) => Promise<void>;
  onCopyShareLink: (url: string, albumCode: string) => void;
  onCopyFilenames: (type: 'portal' | 'album') => void;
  onCopyFullReport: () => void;
  onPreviewAlbumInClientMode: (albumId: string) => void;
  onRequestClearSelections: (target: 'portal' | 'album' | 'all') => void;
  onRemoveSelectedPhoto: (photoId: string, target: 'portal' | 'album') => void;
}

const ONLINE_WINDOW_MS = 45_000;

function formatViewTimestamp(ts: number | null): string {
  if (!ts) return 'Chưa có lượt xem';
  const d = new Date(ts);
  const time = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  const date = d.toLocaleDateString('vi-VN');
  return `${time} - ${date}`;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  albums,
  activeAlbum,
  settings,
  viewerRecords,
  presenceRecords,
  nowTick,
  onSelectAlbum,
  onCreateAlbum,
  onEditAlbum,
  onDeleteAlbum,
  onOpenBranding,
  onExportBackup,
  onSavePublicSiteUrl,
  onCopyShareLink,
  onCopyFilenames,
  onCopyFullReport,
  onPreviewAlbumInClientMode,
  onRequestClearSelections,
  onRemoveSelectedPhoto,
}) => {
  const [quickPublicUrl, setQuickPublicUrl] = useState(settings.publicSiteUrl || '');

  const currentCleanUrl =
    typeof window !== 'undefined' ? window.location.href.split('?')[0].split('#')[0] : '';
  const runningInIframe = isSandboxOrIframeUrl(currentCleanUrl);
  const shareUrl = activeAlbum
    ? buildClientShareUrl(activeAlbum, settings.publicSiteUrl, settings.cloudWorkspaceUrl)
    : '';

  // Thiết bị đang online (trong cửa sổ 45 giây, gom theo deviceId)
  const onlineDevices = useMemo(() => {
    const byDevice = new Map<string, OnlinePresenceRecord>();
    presenceRecords.forEach((rec) => {
      if (nowTick - rec.lastSeenAt > ONLINE_WINDOW_MS) return;
      const existing = byDevice.get(rec.deviceId);
      if (!existing || rec.lastSeenAt > existing.lastSeenAt) {
        byDevice.set(rec.deviceId, rec);
      }
    });
    return Array.from(byDevice.values()).sort((a, b) => b.lastSeenAt - a.lastSeenAt);
  }, [presenceRecords, nowTick]);

  // Thống kê người xem & thiết bị online theo từng album
  const { albumStatsMap, totalUniqueDevicesAcrossAll, totalAlbumViewersSum, totalViewHitsSum } =
    useMemo(() => {
      const statsMap = new Map<
        string,
        { uniqueViewers: number; totalHits: number; lastViewedAt: number | null; onlineCount: number }
      >();
      const albumIds = new Set(albums.map((a) => a.id));
      const globalDeviceSet = new Set<string>();

      albums.forEach((a) => {
        statsMap.set(a.id, { uniqueViewers: 0, totalHits: 0, lastViewedAt: null, onlineCount: 0 });
      });

      const seenPerAlbum = new Map<string, Set<string>>();

      viewerRecords.forEach((rec) => {
        if (!albumIds.has(rec.albumId)) return;
        globalDeviceSet.add(rec.deviceId);

        let devSet = seenPerAlbum.get(rec.albumId);
        if (!devSet) {
          devSet = new Set<string>();
          seenPerAlbum.set(rec.albumId, devSet);
        }
        devSet.add(rec.deviceId);

        const current = statsMap.get(rec.albumId)!;
        current.uniqueViewers = devSet.size;
        current.totalHits += Math.max(1, rec.viewHits || 1);
        if (!current.lastViewedAt || rec.lastViewedAt > current.lastViewedAt) {
          current.lastViewedAt = rec.lastViewedAt;
        }
      });

      onlineDevices.forEach((dev) => {
        if (dev.albumId && statsMap.has(dev.albumId)) {
          statsMap.get(dev.albumId)!.onlineCount += 1;
        }
      });

      let viewersSum = 0;
      let hitsSum = 0;
      statsMap.forEach((v) => {
        viewersSum += v.uniqueViewers;
        hitsSum += v.totalHits;
      });

      return {
        albumStatsMap: statsMap,
        totalUniqueDevicesAcrossAll: globalDeviceSet.size,
        totalAlbumViewersSum: viewersSum,
        totalViewHitsSum: hitsSum,
      };
    }, [albums, viewerRecords, onlineDevices]);

  const onlineClientCount = onlineDevices.filter((d) => !d.isAdmin).length;
  const onlineAdminCount = onlineDevices.filter((d) => d.isAdmin).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-12 space-y-5">
      {/* Header Bảng Điều Khiển Studio */}
      <section className="bg-white rounded-2xl border border-zinc-200 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-sans tracking-tight text-2xl sm:text-3xl font-bold text-zinc-900">
            Bảng Điều Khiển Studio
          </h1>
          <p className="text-xs sm:text-sm text-zinc-600">
            Thiết lập số lượng Ảnh Cổng, Ảnh Album, theo dõi lượt xem khách hàng &amp; thiết bị đang online.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenBranding}
            className="px-4 py-2.5 min-h-[42px] rounded-xl text-xs sm:text-sm font-semibold bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border border-zinc-200 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
          >
            <SlidersHorizontal className="w-4 h-4 text-emerald-600" />
            <span>Logo, Mật Khẩu &amp; Cài Đặt</span>
          </button>

          <button
            type="button"
            onClick={onExportBackup}
            className="px-4 py-2.5 min-h-[42px] rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Sao Lưu Dữ Liệu</span>
          </button>

          <button
            type="button"
            onClick={onCreateAlbum}
            className="px-4 py-2.5 min-h-[42px] rounded-xl text-xs sm:text-sm font-semibold bg-zinc-900 hover:bg-zinc-800 text-white transition-colors inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Plus className="w-4 h-4 text-amber-400" />
            <span>Tạo Album Mới</span>
          </button>
        </div>
      </section>

      {/* Thống Kê Tổng Quan Lượt Xem & Thiết Bị Đang Online */}
      <section className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
          <div className="bg-white rounded-2xl border border-zinc-200 p-4 sm:p-5 flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-zinc-500">Tổng Người Xem Album</div>
              <div className="text-2xl sm:text-3xl font-bold text-zinc-900 font-mono tabular-nums">
                {totalAlbumViewersSum}
              </div>
              <div className="text-[11px] text-zinc-500 tabular-nums">
                {totalUniqueDevicesAcrossAll} thiết bị riêng biệt · {totalViewHitsSum} lượt mở
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-zinc-200 p-4 sm:p-5 flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-zinc-500 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
                <span>Thiết Bị Đang Online</span>
              </div>
              <div className="text-2xl sm:text-3xl font-bold text-emerald-700 font-mono tabular-nums">
                {onlineDevices.length}
              </div>
              <div className="text-[11px] text-zinc-500 tabular-nums">
                {onlineClientCount} khách đang xem · {onlineAdminCount} quản trị
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
              <MonitorSmartphone className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-zinc-200 p-4 sm:p-5 flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-zinc-500">Kho Album Hiện Có</div>
              <div className="text-2xl sm:text-3xl font-bold text-zinc-900 font-mono tabular-nums">
                {albums.length}
              </div>
              <div className="text-[11px] text-zinc-500 tabular-nums">
                {Array.from(albumStatsMap.values()).filter((s) => s.uniqueViewers > 0).length} album đã có người xem
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-zinc-100 text-zinc-700 border border-zinc-200 flex items-center justify-center shrink-0">
              <Activity className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Danh sách thiết bị đang online trực tiếp */}
        {onlineDevices.length > 0 && (
          <div className="bg-white rounded-2xl border border-zinc-200 p-4 sm:p-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold text-zinc-800 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
                <span>Thiết bị đang hoạt động trực tuyến ({onlineDevices.length})</span>
              </h2>
              <span className="text-[11px] text-zinc-400">Cập nhật thời gian thực</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {onlineDevices.map((dev) => (
                <div
                  key={dev.id}
                  className="px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-zinc-800 truncate">{dev.deviceLabel}</div>
                    <div className="text-[11px] text-zinc-500 truncate">
                      {dev.albumCode
                        ? `Đang xem [${dev.albumCode}] ${dev.albumTitle}`
                        : dev.mode === 'admin'
                          ? 'Đang ở Trang Quản Lý'
                          : 'Đang ở Cổng Nhập Mã'}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold shrink-0 ${
                      dev.isAdmin
                        ? 'bg-zinc-900 text-amber-300'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {dev.isAdmin ? 'Studio' : 'Khách'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Bảng liệt kê lượt xem theo từng Album */}
        {albums.length > 0 && (
          <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-zinc-100 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-zinc-900">
                Thống Kê Người Xem Theo Từng Album
              </h2>
              <span className="text-xs text-zinc-500 tabular-nums">
                Tổng cộng {totalAlbumViewersSum} người xem trên {albums.length} album
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-50 text-zinc-500 border-b border-zinc-200">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Mã &amp; Tên Album</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Người xem</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Lượt mở</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Đang online</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Xem gần nhất</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {albums.map((a) => {
                    const stats = albumStatsMap.get(a.id) || {
                      uniqueViewers: 0,
                      totalHits: 0,
                      lastViewedAt: null,
                      onlineCount: 0,
                    };
                    const isSelected = activeAlbum?.id === a.id;
                    return (
                      <tr
                        key={a.id}
                        onClick={() => onSelectAlbum(a.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-amber-50/50' : 'hover:bg-zinc-50'
                        }`}
                      >
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono font-bold text-[11px] px-2 py-0.5 rounded bg-zinc-100 text-zinc-800 shrink-0">
                              {a.code}
                            </span>
                            <span className="font-semibold text-zinc-900 truncate max-w-[260px]">
                              {a.title}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold text-zinc-900 tabular-nums">
                          {stats.uniqueViewers}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-zinc-600 tabular-nums">
                          {stats.totalHits}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                          {stats.onlineCount > 0 ? (
                            <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                              {stats.onlineCount} thiết bị
                            </span>
                          ) : (
                            <span className="text-zinc-400">0</span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-right text-zinc-500 tabular-nums whitespace-nowrap">
                          {formatViewTimestamp(stats.lastViewedAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* TRẠNG THÁI TRỐNG KHI CHƯA CÓ ALBUM NÀO (#admin-empty-albums-box) */}
      {albums.length === 0 ? (
        <section
          id="admin-empty-albums-box"
          className="bg-white rounded-2xl border border-zinc-200 p-10 sm:p-14 text-center space-y-5"
        >
          <div className="w-14 h-14 rounded-2xl bg-zinc-100 text-zinc-500 flex items-center justify-center mx-auto border border-zinc-200">
            <FolderOpen className="w-6 h-6" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="font-sans tracking-tight text-xl sm:text-2xl font-bold text-zinc-900">
              Chưa có album nào
            </h2>
            <p className="text-sm text-zinc-600 leading-relaxed">
              Kho album hiện đang trống. Tạo album đầu tiên để lấy ảnh từ Google Drive, cấp mã truy cập riêng và gửi đường dẫn cho khách hàng chọn ảnh.
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={onCreateAlbum}
              className="px-5 py-3 min-h-[44px] rounded-xl text-sm font-semibold bg-zinc-900 hover:bg-zinc-800 text-white transition-colors inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4 text-amber-400" />
              <span>Tạo Album Đầu Tiên</span>
            </button>
          </div>
        </section>
      ) : (
        /* Bố cục 2 cột: Danh sách Album (trái) & Chi tiết Album đang chọn (phải) */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Cột Trái (4/12) */}
          <aside className="lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-xs font-semibold text-zinc-500">
                Danh sách Album (<span className="tabular-nums">{albums.length}</span>)
              </h2>
            </div>

            <div className="space-y-2.5">
              {albums.map((a) => {
                const isSelected = activeAlbum?.id === a.id;
                const pSel = a.portalSelected?.length || 0;
                const aSel = a.albumSelected?.length || 0;
                const stats = albumStatsMap.get(a.id);

                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => onSelectAlbum(a.id)}
                    className={`w-full text-left p-4 rounded-2xl border transition-all space-y-2.5 ${
                      isSelected
                        ? 'bg-white border-zinc-900 ring-2 ring-zinc-900/10'
                        : 'bg-white/80 hover:bg-white border-zinc-200 hover:border-zinc-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-zinc-900 leading-snug line-clamp-2">
                        {a.title}
                      </h3>
                      <span className="font-mono text-[11px] font-semibold text-zinc-600 shrink-0 tabular-nums">
                        {a.code}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                      <div className="flex items-center gap-3 tabular-nums">
                        <span className="text-amber-700 inline-flex items-center gap-1">
                          <Crown className="w-3.5 h-3.5" /> {pSel}/{a.portalQuota}
                        </span>
                        <span className="text-emerald-700 inline-flex items-center gap-1">
                          <BookOpen className="w-3.5 h-3.5" /> {aSel}/{a.albumQuota}
                        </span>
                      </div>
                      <span className="text-[11px] font-medium text-zinc-500 tabular-nums inline-flex items-center gap-1">
                        <Users className="w-3 h-3 text-zinc-400" />
                        {stats?.uniqueViewers || 0} xem
                        {stats && stats.onlineCount > 0 ? ` · ${stats.onlineCount} online` : ''}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Cột Phải (8/12) */}
          {activeAlbum && (
            <div className="lg:col-span-8 space-y-4">
              {/* Thẻ A: Chi tiết Album & Link Gửi Khách */}
              <section className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                      <span className="font-mono font-semibold text-zinc-900">Mã {activeAlbum.code}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{activeAlbum.photos.length} ảnh gốc</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {albumStatsMap.get(activeAlbum.id)?.uniqueViewers || 0} người xem
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {activeAlbum.lastSavedAt ? `Lưu lúc ${activeAlbum.lastSavedAt}` : 'Khách chưa nhấn Lưu'}
                      </span>
                    </div>
                    <h2 className="font-sans tracking-tight text-xl sm:text-2xl font-bold text-zinc-900">
                      {activeAlbum.title}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onPreviewAlbumInClientMode(activeAlbum.id)}
                      className="px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Mở Xem Ảnh</span>
                    </button>

                    <button
                      type="button"
                      onClick={onEditAlbum}
                      className="px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border border-zinc-200 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Sửa Setup</span>
                    </button>

                    <button
                      type="button"
                      onClick={onDeleteAlbum}
                      title="Xóa Album này"
                      aria-label="Xóa Album này"
                      className="w-9 h-9 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition-colors flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Khung Link Gửi Khách Hàng */}
                <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-700">
                      Link gửi khách hàng (tự động mở khóa đúng album)
                    </span>
                    <span className="text-[11px] font-medium text-emerald-700">
                      {shareUrl.includes('sites.google.com')
                        ? `Link Google Sites + Mã ${activeAlbum.code}`
                        : 'Link mở khóa trực tiếp'}
                    </span>
                  </div>

                  {runningInIframe && (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                      <div className="text-xs font-medium text-amber-950 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <span>
                          Đang chạy trong khung nhúng. Nhập địa chỉ trang Google Sites hoặc GitHub Pages công khai của bạn để tạo link gửi khách chuẩn xác:
                        </span>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="url"
                          value={quickPublicUrl}
                          onChange={(e) => setQuickPublicUrl(e.target.value)}
                          placeholder="https://sites.google.com/view/ten-studio-cua-ban"
                          className="flex-1 px-3 py-1.5 text-xs bg-white border border-amber-300 rounded-lg text-zinc-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                        <button
                          type="button"
                          onClick={() => onSavePublicSiteUrl(quickPublicUrl)}
                          className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white shrink-0 whitespace-nowrap"
                        >
                          Lưu Địa Chỉ Web
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      readOnly
                      value={shareUrl}
                      placeholder="Nhập địa chỉ trang web phía trên để tạo link gửi khách..."
                      className="flex-1 px-3.5 py-2 text-xs font-mono bg-white border border-zinc-200 rounded-xl text-zinc-700 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => onCopyShareLink(shareUrl, activeAlbum.code)}
                      className="px-4 py-2 min-h-[38px] rounded-xl text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-white transition-colors inline-flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
                    >
                      <Link2 className="w-3.5 h-3.5 text-amber-400" />
                      <span>Sao Chép Link</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    Khách mở link kèm <code className="font-mono text-zinc-700">?album={activeAlbum.code}</code> sẽ vào thẳng album này. Nếu mở link trang chủ chung, khách cần nhập mã <strong className="font-mono text-zinc-800">{activeAlbum.code}</strong> tại cổng bảo vệ.
                  </p>
                </div>
              </section>

              {/* Ghi chú chung của khách (nếu có) */}
              {activeAlbum.generalNote && (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-1">
                  <div className="text-xs font-semibold text-rose-800 inline-flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Ghi chú chung của khách hàng</span>
                  </div>
                  <p className="text-xs sm:text-sm text-zinc-800 whitespace-pre-line">{activeAlbum.generalNote}</p>
                </div>
              )}

              {/* Thẻ B: 2 Cột Danh Sách Ảnh Cổng & Ảnh Album */}
              <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Cột Ảnh Cổng */}
                <div className="bg-white rounded-2xl border border-amber-200 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-amber-100">
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-lg bg-amber-600 text-white flex items-center justify-center">
                        <Crown className="w-3.5 h-3.5" />
                      </span>
                      <h3 className="text-sm font-bold text-zinc-900 tabular-nums">
                        Ảnh Cổng ({activeAlbum.portalSelected?.length || 0}/{activeAlbum.portalQuota})
                      </h3>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {(activeAlbum.portalSelected?.length || 0) > 0 && (
                        <button
                          type="button"
                          onClick={() => onRequestClearSelections('portal')}
                          title="Xóa hết Ảnh Cổng đã chọn"
                          className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition-colors inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Xóa chọn</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onCopyFilenames('portal')}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 transition-colors inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy Tên File</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                    {(!activeAlbum.portalSelected || activeAlbum.portalSelected.length === 0) ? (
                      <div className="py-10 px-4 text-center text-xs text-zinc-400">
                        Khách chưa chọn Ảnh Cổng nào.
                      </div>
                    ) : (
                      activeAlbum.portalSelected.map((id, idx) => {
                        const photo = activeAlbum.photos.find((p) => p.id === id);
                        if (!photo) return null;
                        const note = activeAlbum.photoNotes?.[id];
                        return (
                          <div
                            key={id}
                            className="p-2.5 rounded-xl border border-zinc-200 bg-zinc-50/70 flex items-center gap-3"
                          >
                            <span className="w-6 h-6 rounded-lg bg-amber-100 text-amber-900 text-xs font-bold font-mono tabular-nums flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <ResilientPhoto
                              photo={photo}
                              className="w-11 h-11 rounded-lg object-cover bg-zinc-200 shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-mono font-semibold text-zinc-900 truncate">
                                {photo.name}
                              </div>
                              {note ? (
                                <div className="text-[11px] text-rose-700 font-medium mt-0.5 inline-flex items-center gap-1">
                                  <Sparkles className="w-3 h-3 shrink-0" />
                                  <span>{note}</span>
                                </div>
                              ) : (
                                <div className="text-[11px] text-zinc-400 mt-0.5">Không có yêu cầu chỉnh sửa riêng</div>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => onRemoveSelectedPhoto(id, 'portal')}
                              title="Bỏ chọn ảnh này"
                              aria-label={`Bỏ chọn ${photo.name}`}
                              className="w-7 h-7 rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors shrink-0"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Cột Ảnh Album */}
                <div className="bg-white rounded-2xl border border-emerald-200 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-emerald-100">
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
                        <BookOpen className="w-3.5 h-3.5" />
                      </span>
                      <h3 className="text-sm font-bold text-zinc-900 tabular-nums">
                        Ảnh Album ({activeAlbum.albumSelected?.length || 0}/{activeAlbum.albumQuota})
                      </h3>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {(activeAlbum.albumSelected?.length || 0) > 0 && (
                        <button
                          type="button"
                          onClick={() => onRequestClearSelections('album')}
                          title="Xóa hết Ảnh Album đã chọn"
                          className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition-colors inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Xóa chọn</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onCopyFilenames('album')}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 transition-colors inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy Tên File</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                    {(!activeAlbum.albumSelected || activeAlbum.albumSelected.length === 0) ? (
                      <div className="py-10 px-4 text-center text-xs text-zinc-400">
                        Khách chưa chọn Ảnh Album nào.
                      </div>
                    ) : (
                      activeAlbum.albumSelected.map((id, idx) => {
                        const photo = activeAlbum.photos.find((p) => p.id === id);
                        if (!photo) return null;
                        const note = activeAlbum.photoNotes?.[id];
                        return (
                          <div
                            key={id}
                            className="p-2.5 rounded-xl border border-zinc-200 bg-zinc-50/70 flex items-center gap-3"
                          >
                            <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-900 text-xs font-bold font-mono tabular-nums flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <ResilientPhoto
                              photo={photo}
                              className="w-11 h-11 rounded-lg object-cover bg-zinc-200 shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-mono font-semibold text-zinc-900 truncate">
                                {photo.name}
                              </div>
                              {note ? (
                                <div className="text-[11px] text-rose-700 font-medium mt-0.5 inline-flex items-center gap-1">
                                  <Sparkles className="w-3 h-3 shrink-0" />
                                  <span>{note}</span>
                                </div>
                              ) : (
                                <div className="text-[11px] text-zinc-400 mt-0.5">Không có yêu cầu chỉnh sửa riêng</div>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => onRemoveSelectedPhoto(id, 'album')}
                              title="Bỏ chọn ảnh này"
                              aria-label={`Bỏ chọn ${photo.name}`}
                              className="w-7 h-7 rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors shrink-0"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </section>

              {/* Thẻ C: Xuất Báo Cáo Toàn Bộ & Xóa Lựa Chọn */}
              <section className="bg-white rounded-2xl border border-zinc-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-xs text-zinc-600">
                  Xuất toàn bộ tên tệp gốc &amp; yêu cầu chỉnh sửa hoặc xóa bỏ các lựa chọn hiện tại của album:
                </span>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {((activeAlbum.portalSelected?.length || 0) > 0 ||
                    (activeAlbum.albumSelected?.length || 0) > 0 ||
                    Object.keys(activeAlbum.photoNotes || {}).length > 0 ||
                    Boolean(activeAlbum.generalNote)) && (
                    <button
                      type="button"
                      onClick={() => onRequestClearSelections('all')}
                      className="px-4 py-2.5 min-h-[40px] rounded-xl text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Xóa Bỏ Các Lựa Chọn</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onCopyFullReport}
                    className="px-4 py-2.5 min-h-[40px] rounded-xl text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-white transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-amber-400" />
                    <span>Sao Chép Toàn Bộ Kết Quả &amp; Góp Ý</span>
                  </button>
                </div>
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
