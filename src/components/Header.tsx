import React from 'react';
import { Camera, Eye, SlidersHorizontal, CheckCircle2, CloudOff } from 'lucide-react';
import type { StudioSettings, ViewMode } from '../types/studio';

interface HeaderProps {
  settings: StudioSettings;
  mode: ViewMode;
  isCloudConnected: boolean;
  syncLabel: string;
  onSwitchToClient: () => void;
  onRequestAdmin: () => void;
  onOpenSitesGuide: () => void;
  onOpenBrandingSettings: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  settings,
  mode,
  isCloudConnected,
  syncLabel,
  onSwitchToClient,
  onRequestAdmin,
  onOpenSitesGuide,
  onOpenBrandingSettings,
}) => {
  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-zinc-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand lockup (single-line, clean) */}
        <div className="flex items-center gap-3 min-w-0 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-zinc-900 text-amber-400 flex items-center justify-center shrink-0 overflow-hidden border border-zinc-200">
            {settings.studioLogo ? (
              <img
                src={settings.studioLogo}
                alt={settings.studioName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <Camera className="w-4 h-4" />
            )}
          </div>
          <span className="font-sans tracking-tight text-base sm:text-lg font-bold text-zinc-900 whitespace-nowrap truncate max-w-[160px] sm:max-w-[260px]">
            {settings.studioName || 'Studio Album Proofing'}
          </span>
        </div>

        {/* Zone 2: Clean typographic links / sync indicator */}
        <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-zinc-600">
          <button
            type="button"
            onClick={mode === 'admin' ? onOpenBrandingSettings : undefined}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              mode === 'admin' ? 'hover:text-zinc-900 cursor-pointer' : 'cursor-default'
            }`}
          >
            {isCloudConnected ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <CloudOff className="w-3.5 h-3.5 text-amber-600" />
            )}
            <span className={isCloudConnected ? 'text-emerald-700' : 'text-amber-700'}>{syncLabel}</span>
          </button>

          {mode === 'admin' && (
            <>
              <button
                type="button"
                onClick={onOpenSitesGuide}
                className="hover:text-zinc-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Nhúng Google Sites
              </button>
              <button
                type="button"
                onClick={onOpenBrandingSettings}
                className="hover:text-zinc-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Cài đặt Studio
              </button>
            </>
          )}
        </nav>

        {/* Zone 3: Single primary mode action */}
        <div className="flex items-center gap-2 shrink-0">
          {mode === 'client' ? (
            <button
              type="button"
              onClick={onRequestAdmin}
              className="px-4 py-2 min-h-[40px] rounded-xl text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-white transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
              <span>Trang Quản Lý</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSwitchToClient}
              className="px-4 py-2 min-h-[40px] rounded-xl text-xs font-semibold bg-zinc-900 hover:bg-zinc-800 text-white transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Eye className="w-3.5 h-3.5 text-amber-400" />
              <span>Xem Trang Khách</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
