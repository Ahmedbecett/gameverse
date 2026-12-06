'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { cartCount } from './cart';

export default function CartBadgeLink({ label, compact = false }: { label: string; compact?: boolean }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const sync = () => setCount(cartCount());
    sync();
    window.addEventListener('gv-cart-changed', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('gv-cart-changed', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  if (compact) {
    return (
      <Link
        href="/cart"
        className="hdr-icon-btn relative"
        aria-label={count > 0 ? `${label} (${count})` : label}
        title={count > 0 ? `${label} (${count})` : label}
        data-testid="header-cart"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="9" cy="20" r="1.5" />
          <circle cx="17" cy="20" r="1.5" />
          <path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 2-1.5L21 7H6.2" />
        </svg>
        {count > 0 ? (
          <span
            style={{
              position: 'absolute',
              top: -4,
              insetInlineEnd: -4,
              minWidth: 17,
              height: 17,
              padding: '0 4px',
              borderRadius: 999,
              background: 'var(--electric)',
              color: '#06101f',
              fontSize: 10,
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              lineHeight: 1
            }}
          >
            {count}
          </span>
        ) : null}
      </Link>
    );
  }

  return (
    <Link href="/cart" className="btn ghost small flex items-center gap-2" data-testid="store-cart-link">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="9" cy="20" r="1.5" />
        <circle cx="17" cy="20" r="1.5" />
        <path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 2-1.5L21 7H6.2" />
      </svg>
      <span>{label}</span>
      {count > 0 ? <span className="badge ok">{count}</span> : null}
    </Link>
  );
}
