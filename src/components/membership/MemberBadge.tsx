import React from 'react';

export default function MemberBadge({ tier }: { tier?: string | null }) {
  if (tier !== 'pro' && tier !== 'plus') return null;
  const isPro = tier === 'pro';
  return (
    <span
      data-testid={`member-badge-${tier}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 3,
        padding: '2px 7px',
        borderRadius: 999,
        fontSize: 10,
        fontWeight: 800,
        letterSpacing: '0.06em',
        textTransform: 'uppercase',
        lineHeight: 1.2,
        background: isPro
          ? 'linear-gradient(135deg, rgba(250,204,21,0.22), rgba(168,85,247,0.28))'
          : 'rgba(56,189,248,0.16)',
        border: isPro
          ? '1px solid rgba(250,204,21,0.55)'
          : '1px solid rgba(56,189,248,0.45)',
        color: isPro ? '#fde047' : '#38bdf8',
        boxShadow: isPro ? '0 0 12px rgba(250,204,21,0.18)' : 'none'
      }}
    >
      {isPro ? '★ PRO' : '✦ PLUS'}
    </span>
  );
}
