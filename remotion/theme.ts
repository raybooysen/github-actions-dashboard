// Palette copied from src/app/globals.css. timeline.test.ts fails if the two drift.
export const colors = {
  canvas: '#fafafa',
  surface: '#ffffff',
  ink: '#18181b',
  inkSecondary: '#52525b',
  inkMuted: '#a1a1aa',
  edge: '#e4e4e7',
  success: 'oklch(65% 0.2 145)',
  failure: 'oklch(58% 0.22 25)',
  running: 'oklch(62% 0.2 250)',
  queued: 'oklch(72% 0.15 75)',
  cancelled: 'oklch(60% 0.02 250)',
};

/** Equivalent of Tailwind's `color/percent` opacity modifier. */
export const alpha = (color: string, percent: number): string =>
  `color-mix(in oklab, ${color} ${percent}%, transparent)`;

export const shadowSm = '0 1px 2px rgba(24,24,27,0.04)';

/**
 * Fixed geometry, in composition pixels. Heights are explicit so that expand
 * and filter animations, and the cursor's targets, need no DOM measurement.
 */
export const layout = {
  width: 720,
  height: 480,
  gutter: 20,
  headerHeight: 44,
  filterTop: 58,
  filterHeight: 34,
  listTop: 106,
  cardHeight: 40,
  cardGap: 8,
  runHeight: 54,
  jobsSummaryHeight: 26,
  jobHeight: 26,
};
