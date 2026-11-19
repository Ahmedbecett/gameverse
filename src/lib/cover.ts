/* Original catalogue artwork only.
   The blank boxes on mobile were caused by a CSS height override, not by missing
   files. This helper keeps each game's real cover_image and only swaps the one
   broken GitHub repository preview for its archived official in-game screenshot.
   The version query busts stale mobile caches without touching the database. */

type CoverGame = {
  slug: string;
  cover_image?: string | null;
  screenshots?: { path: string }[] | null;
};

const VERSION = '?v=gv3';

function withVersion(path: string | null | undefined): string {
  if (!path) return '/covers/fallback.svg';
  if (!path.startsWith('/')) return path;
  return `${path}${VERSION}`;
}

export function originalCover(g: CoverGame): string {
  /* The DCSS cover was a white GitHub repository card; the row already carries
     two official screenshots, so use the first real game frame instead. */
  if (g.slug === 'dungeon-crawl-stone-soup' && g.screenshots?.length) {
    return withVersion(g.screenshots[0].path);
  }
  return withVersion(g.cover_image);
}
