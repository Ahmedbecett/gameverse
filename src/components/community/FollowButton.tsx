'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function FollowButton({
  targetId,
  initialFollowing,
  followLabel,
  followingLabel
}: {
  targetId: string;
  initialFollowing: boolean;
  followLabel: string;
  followingLabel: string;
}) {
  const [following, setFollowing] = useState(initialFollowing);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  return (
    <button
      type="button"
      className={`btn small ${following ? 'ghost' : ''}`}
      data-testid="follow-button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const r = await fetch('/api/community/follow', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: targetId })
          });
          if (r.status === 401) {
            router.push('/login');
            return;
          }
          if (r.ok) {
            const j = await r.json();
            setFollowing(j.result === 'followed');
            router.refresh();
          }
        } finally {
          setBusy(false);
        }
      }}
    >
      {following ? `✓ ${followingLabel}` : `+ ${followLabel}`}
    </button>
  );
}
