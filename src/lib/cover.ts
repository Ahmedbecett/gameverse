/* Original catalogue artwork only.
   Blank cards were caused by cover files referenced in the database but missing
   from the deployment, plus a mobile CSS height override. Both are fixed here
   at the asset level; this helper only adds a cache-busting query so phones pick
   up the restored files immediately. No generated or mock artwork is used.
   2026-11-26 (031_cover_art_integrity): bump gv3 -> gv4 after the webp swap, because
   /covers/* is served with `immutable, max-age=1y` and same-name replacements never reach clients. */

const VERSION = '?v=gv5';

export function originalCover(cover: string | null | undefined): string {
  if (!cover) return `/covers/fallback.svg${VERSION}`;
  if (!cover.startsWith('/')) return cover;
  return `${cover}${VERSION}`;
}
