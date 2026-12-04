import React, { useState, useEffect } from 'react';
import { ImageOff } from 'lucide-react';
import type { Photo } from '../types/studio';

interface ResilientPhotoProps {
  photo: Photo;
  className?: string;
}

export const ResilientPhoto: React.FC<ResilientPhotoProps> = ({ photo, className = '' }) => {
  const [stage, setStage] = useState<'primary' | 'lh3' | 'proxy' | 'failed'>('primary');

  useEffect(() => {
    setStage('primary');
  }, [photo.id, photo.url]);

  const currentSrc =
    stage === 'primary'
      ? photo.url
      : stage === 'lh3' && photo.driveFileId
        ? `https://lh3.googleusercontent.com/d/${photo.driveFileId}=w1400`
        : stage === 'proxy' && photo.driveFileId
          ? `/api/drive/image?id=${encodeURIComponent(photo.driveFileId)}`
          : '';

  const handleError = () => {
    if (stage === 'primary' && photo.driveFileId) {
      setStage('lh3');
    } else if (stage === 'lh3' && photo.driveFileId) {
      setStage('proxy');
    } else {
      setStage('failed');
    }
  };

  if (stage === 'failed' || !currentSrc) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1.5 bg-zinc-100 text-zinc-500 p-4 text-center ${className}`}
      >
        <ImageOff className="w-5 h-5 text-zinc-400" />
        <span className="text-[11px] font-mono font-medium truncate max-w-full px-2">{photo.name}</span>
      </div>
    );
  }

  return (
    <img
      src={currentSrc}
      alt={photo.name}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={handleError}
      className={className}
    />
  );
};
