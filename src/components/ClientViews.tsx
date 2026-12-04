import React, { useState } from 'react';
import { FolderOpen, KeyRound, ArrowRight, Phone, MapPin, LockKeyhole, AlertCircle, SlidersHorizontal } from 'lucide-react';
import type { StudioSettings } from '../types/studio';

interface ClientNoAlbumsViewProps {
  settings: StudioSettings;
  onRequestAdmin: () => void;
}

export const ClientNoAlbumsView: React.FC<ClientNoAlbumsViewProps> = ({ settings, onRequestAdmin }) => {
  const cleanTel = (settings.studioPhone || '').replace(/[^0-9+]/g, '');

  return (
    <section
      id="client-no-albums-view"
      className="max-w-2xl mx-auto px-4 sm:px-6 py-16 sm:py-24"
    >
      <div className="bg-white rounded-2xl border border-zinc-200 p-8 sm:p-10 text-center space-y-6">
        <div className="w-14 h-14 rounded-2xl bg-zinc-100 text-zinc-500 flex items-center justify-center mx-auto border border-zinc-200">
          <FolderOpen className="w-6 h-6" />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-zinc-500">
            {settings.studioName || 'Studio Album Proofing'}
          </p>
          <h1 className="font-sans tracking-tight text-2xl sm:text-3xl font-bold text-zinc-900">
            Chưa có album nào
          </h1>
          <p className="text-sm text-zinc-600 max-w-md mx-auto leading-relaxed">
            Hệ thống hiện chưa có bộ ảnh nào được phát hành. Vui lòng liên hệ trực tiếp với Studio để nhận đường dẫn hoặc mã truy cập khi album của bạn sẵn sàng.
          </p>
        </div>

        {(settings.studioPhone || settings.studioAddress) && (
          <div className="pt-4 border-t border-zinc-100 flex flex-wrap items-center justify-center gap-4 text-xs text-zinc-600">
            {settings.studioPhone && (
              <a
                href={`tel:${cleanTel}`}
                className="inline-flex items-center gap-1.5 font-semibold text-zinc-900 hover:text-amber-700 transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-amber-600" />
                <span className="font-mono tabular-nums">{settings.studioPhone}</span>
              </a>
            )}
            {settings.studioPhone && settings.studioAddress && (
              <span aria-hidden="true" className="text-zinc-300">·</span>
            )}
            {settings.studioAddress && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-zinc-400" />
                <span>{settings.studioAddress}</span>
              </span>
            )}
          </div>
        )}

        <div className="pt-2">
          <button
            type="button"
            onClick={onRequestAdmin}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Dành cho Chủ Studio: Tạo Album Mới</span>
          </button>
        </div>
      </div>
    </section>
  );
};

interface ClientCodeGateViewProps {
  settings: StudioSettings;
  initialError?: string;
  onUnlockByCode: (code: string) => boolean;
}

export const ClientCodeGateView: React.FC<ClientCodeGateViewProps> = ({
  settings,
  initialError = '',
  onUnlockByCode,
}) => {
  const [codeInput, setCodeInput] = useState('');
  const [errorMsg, setErrorMsg] = useState(initialError);
  const [isShaking, setIsShaking] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = codeInput.trim().toUpperCase();
    if (!cleaned) {
      setErrorMsg('Vui lòng nhập Mã Album do Studio cung cấp.');
      triggerShake();
      return;
    }

    const success = onUnlockByCode(cleaned);
    if (!success) {
      setErrorMsg(`Không tìm thấy album có mã "${cleaned}". Vui lòng kiểm tra lại tin nhắn từ Studio.`);
      triggerShake();
    } else {
      setErrorMsg('');
    }
  };

  const triggerShake = () => {
    setIsShaking(false);
    requestAnimationFrame(() => setIsShaking(true));
  };

  return (
    <section
      id="client-code-gate-view"
      className="max-w-lg mx-auto px-4 sm:px-6 py-14 sm:py-24"
    >
      <div className="bg-white rounded-2xl border border-zinc-200 p-7 sm:p-10 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-zinc-900 text-amber-400 flex items-center justify-center shrink-0 overflow-hidden border border-zinc-200">
            {settings.studioLogo ? (
              <img
                src={settings.studioLogo}
                alt={settings.studioName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <LockKeyhole className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-zinc-500">Cổng Duyệt Ảnh Riêng Tư</div>
            <div className="font-sans tracking-tight text-base font-bold text-zinc-900 truncate">
              {settings.studioName || 'Studio Album Proofing'}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="font-sans tracking-tight text-2xl sm:text-3xl font-bold text-zinc-900">
            Nhập Mã Album Để Xem Ảnh
          </h1>
          <p className="text-sm text-zinc-600 leading-relaxed">
            Để đảm bảo quyền riêng tư cho từng cặp đôi và khách hàng, vui lòng nhập đúng Mã Album do Studio cấp để mở khóa kho ảnh.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <label htmlFor="gate-album-code-input" className="block text-xs font-semibold text-zinc-700">
            Mã truy cập Album
          </label>
          <div className={`relative ${isShaking ? 'animate-shake' : ''}`}>
            <KeyRound className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="gate-album-code-input"
              type="text"
              value={codeInput}
              onChange={(e) => {
                setCodeInput(e.target.value.toUpperCase());
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="Ví dụ: GN0002"
              autoComplete="off"
              className="w-full pl-10 pr-4 py-3 min-h-[46px] text-sm sm:text-base font-mono font-semibold uppercase tracking-wider bg-zinc-50 border border-zinc-300 rounded-xl text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-zinc-900 transition"
            />
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full py-3 px-5 min-h-[46px] rounded-xl text-sm font-semibold bg-zinc-900 hover:bg-zinc-800 text-white transition-colors flex items-center justify-center gap-2"
          >
            <span>Mở Kho Ảnh</span>
            <ArrowRight className="w-4 h-4 text-amber-400" />
          </button>
        </form>

        <div className="pt-4 border-t border-zinc-100 text-xs text-zinc-500 leading-relaxed">
          Mẹo: Nếu bạn bấm vào đường dẫn riêng có gắn sẵn mã do Studio gửi, kho ảnh sẽ tự động mở khóa mà không cần nhập lại.
        </div>
      </div>
    </section>
  );
};
