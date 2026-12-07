'use client';
import type { ComponentProps } from 'react';

/** A missing or unavailable third-party image should never leave a broken cover. */
export default function GameCover({ src, alt, ...props }: ComponentProps<'img'>) {
  return <img {...props} src={typeof src === 'string' && src.trim() ? src : '/covers/fallback.svg'} alt={alt ?? ''}
    onError={(event) => {
      event.currentTarget.onerror = null;
      event.currentTarget.src = '/covers/fallback.svg';
    }} />;
}
