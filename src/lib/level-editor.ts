/* UGC level editor — pure validation + serialization for user-created levels.
   Levels are JSON documents validated server-side before publishing.
   Headless-testable: no I/O, no DOM. */

export type CellKind = 0 | 1 | 2 | 3 | 4;
/* 0 empty · 1 solid · 2 spike · 3 coin · 4 spawn */

export type LevelDoc = {
  v: 1;
  title: string;
  author: string;
  cols: number;
  rows: number;
  cells: CellKind[];          // row-major, length = cols * rows
  par: number;                // par time in seconds
  tags: string[];
};

export type ValidationResult =
  | { ok: true; level: LevelDoc; warnings: string[] }
  | { ok: false; errors: string[] };

export const MAX_COLS = 64;
export const MAX_ROWS = 32;
export const MAX_CELLS = MAX_COLS * MAX_ROWS;
export const MAX_TITLE = 60;
export const MAX_TAGS = 5;
export const MIN_PAR = 5;
export const MAX_PAR = 600;

const TAG_RE = /^[a-z0-9-]{2,16}$/;

export function validateLevel(input: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (typeof input !== 'object' || input === null) {
    return { ok: false, errors: ['not_an_object'] };
  }
  const raw = input as Record<string, unknown>;

  if (raw.v !== 1) errors.push('unsupported_version');
  if (typeof raw.title !== 'string' || raw.title.trim().length < 3) errors.push('title_too_short');
  if (typeof raw.title === 'string' && raw.title.length > MAX_TITLE) errors.push('title_too_long');
  if (typeof raw.author !== 'string' || raw.author.length > 40) errors.push('bad_author');

  const cols = raw.cols, rows = raw.rows;
  if (!Number.isInteger(cols) || (cols as number) < 4 || (cols as number) > MAX_COLS) errors.push('bad_cols');
  if (!Number.isInteger(rows) || (rows as number) < 4 || (rows as number) > MAX_ROWS) errors.push('bad_rows');

  if (!Array.isArray(raw.cells)) errors.push('cells_not_array');
  else if (Number.isInteger(cols) && Number.isInteger(rows)) {
    const expect = (cols as number) * (rows as number);
    if (raw.cells.length !== expect) errors.push('cells_length_mismatch');
    if (raw.cells.length > MAX_CELLS) errors.push('too_many_cells');
    for (const c of raw.cells) {
      if (typeof c !== 'number' || c < 0 || c > 4 || !Number.isInteger(c)) {
        errors.push('bad_cell_value');
        break;
      }
    }
  }

  if (!Number.isInteger(raw.par) || (raw.par as number) < MIN_PAR || (raw.par as number) > MAX_PAR) {
    errors.push('bad_par');
  }

  if (!Array.isArray(raw.tags)) errors.push('tags_not_array');
  else {
    if (raw.tags.length > MAX_TAGS) errors.push('too_many_tags');
    for (const t of raw.tags) {
      if (typeof t !== 'string' || !TAG_RE.test(t)) {
        errors.push('bad_tag');
        break;
      }
    }
  }

  if (errors.length) return { ok: false, errors };

  const level: LevelDoc = {
    v: 1,
    title: (raw.title as string).trim(),
    author: (raw.author as string).trim() || 'anonymous',
    cols: raw.cols as number,
    rows: raw.rows as number,
    cells: raw.cells as CellKind[],
    par: raw.par as number,
    tags: (raw.tags as string[]).slice(0, MAX_TAGS)
  };

  // gameplay sanity → warnings (soft) or errors (hard)
  const spawnCount = level.cells.filter((c) => c === 4).length;
  if (spawnCount === 0) errors.push('missing_spawn');
  if (spawnCount > 1) errors.push('multiple_spawns');

  const coins = level.cells.filter((c) => c === 3).length;
  const spikes = level.cells.filter((c) => c === 2).length;
  if (coins === 0 && spikes === 0) warnings.push('empty_level');
  if (spikes > 0 && coins === 0) warnings.push('no_coins');

  // reachability: flood-fill from spawn over non-solid cells
  if (!errors.includes('missing_spawn')) {
    const reachable = floodFill(level);
    const openCells = level.cells.filter((c) => c !== 1).length;
    if (reachable < Math.max(1, openCells * 0.4)) {
      warnings.push('mostly_blocked');
    }
    // every coin should be reachable
    let unreachableCoins = 0;
    for (let i = 0; i < level.cells.length; i++) {
      if (level.cells[i] === 3 && !reachableSet(level).has(i)) unreachableCoins++;
    }
    if (unreachableCoins > 0) {
      errors.push('unreachable_coins');
    }
  }

  if (errors.length) return { ok: false, errors };
  return { ok: true, level, warnings };
}

function reachableSet(level: LevelDoc): Set<number> {
  const { cols, rows, cells } = level;
  const start = cells.indexOf(4);
  const seen = new Set<number>();
  if (start < 0) return seen;
  const stack = [start];
  seen.add(start);
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % cols, y = (i / cols) | 0;
    const neighbors = [
      x > 0 ? i - 1 : -1,
      x < cols - 1 ? i + 1 : -1,
      y > 0 ? i - cols : -1,
      y < rows - 1 ? i + cols : -1
    ];
    for (const n of neighbors) {
      if (n < 0 || seen.has(n)) continue;
      if (cells[n] === 1) continue; // solid blocks
      seen.add(n);
      stack.push(n);
    }
  }
  return seen;
}

function floodFill(level: LevelDoc): number {
  return reachableSet(level).size;
}

/** Stable hash for level fingerprints (dedupe + integrity). */
export function levelHash(level: LevelDoc): string {
  const s = JSON.stringify(level);
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 + c, 0x85ebca6b) >>> 0;
  }
  return (h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')).slice(0, 16);
}

/** Build an empty grid with border walls and a spawn — editor default. */
export function blankLevel(author: string): LevelDoc {
  const cols = 16, rows = 12;
  const cells: CellKind[] = new Array(cols * rows).fill(0);
  for (let x = 0; x < cols; x++) {
    cells[x] = 1;
    cells[(rows - 1) * cols + x] = 1;
  }
  for (let y = 0; y < rows; y++) {
    cells[y * cols] = 1;
    cells[y * cols + cols - 1] = 1;
  }
  const spawn = 2 * cols + 2;
  cells[spawn] = 4;
  cells[spawn + 3] = 3;
  cells[spawn + 6] = 3;
  return { v: 1, title: 'Untitled Level', author, cols, rows, cells, par: 30, tags: [] };
}
