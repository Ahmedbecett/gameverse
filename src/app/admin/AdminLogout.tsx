'use client';
export default function AdminLogout() {
  return (
    <button className="btn ghost small" onClick={async () => { await fetch('/api/admin/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ step: 'logout' }) }); window.location.href = '/'; }}>
      Sign out
    </button>
  );
}
