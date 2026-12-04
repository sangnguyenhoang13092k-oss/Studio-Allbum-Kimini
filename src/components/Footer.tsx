import React from 'react';
import { Camera, MapPin, Phone, Info } from 'lucide-react';
import type { StudioSettings } from '../types/studio';

interface FooterProps {
  settings: StudioSettings;
  hasBottomStickyBar: boolean;
}

export const Footer: React.FC<FooterProps> = ({ settings, hasBottomStickyBar }) => {
  const cleanTel = (settings.studioPhone || '').replace(/[^0-9+]/g, '');

  return (
    <footer
      className={`bg-white border-t border-zinc-200 mt-10 ${hasBottomStickyBar ? 'pb-24' : 'pb-8'}`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-zinc-900 text-amber-400 flex items-center justify-center shrink-0 overflow-hidden border border-zinc-200">
            {settings.studioLogo ? (
              <img
                src={settings.studioLogo}
                alt={settings.studioName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <Camera className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="font-sans tracking-tight text-base font-bold text-zinc-900 truncate">
              {settings.studioName || 'Studio Album Proofing'}
            </div>
            {settings.studioAddress && (
              <p className="text-xs text-zinc-500 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>{settings.studioAddress}</span>
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5 text-xs">
          {settings.studioPhone && (
            <a
              href={`tel:${cleanTel}`}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-semibold transition-colors whitespace-nowrap"
            >
              <Phone className="w-3.5 h-3.5 text-amber-700" />
              <span className="font-mono tabular-nums">{settings.studioPhone}</span>
            </a>
          )}
          {settings.studioContactExtra && (
            <div className="text-zinc-600 flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span>{settings.studioContactExtra}</span>
            </div>
          )}
        </div>
      </div>
    </footer>
  );
};
