// Pure description of what the demo video shows on any given frame.
// DashboardVideo.tsx only draws what getScene() returns.

import { Easing, interpolate } from 'remotion';
import type { WorkflowRunConclusion, WorkflowRunStatus } from '../src/lib/github-types';
import { isQueuedStatus } from '../src/lib/status-utils';
import { layout } from './theme';

export const FPS = 30;
// A multiple of PULSE_FRAMES, so pulsing dots line up across the loop.
export const DURATION_IN_FRAMES = 420;
const PULSE_FRAMES = 60;

/** Frame at which each event in the story happens. */
export const BEATS = {
  loaded: 18,
  docsRunning: 78,
  clickRepo: 122,
  clickRun: 160,
  jobsAdvance: 210,
  clickSearch: 258,
  typeStart: 268,
  clearSearch: 334,
  docsPassed: 366,
  fadeOut: 404,
} as const;

const QUERY = 'api';
const FRAMES_PER_KEY = 7;
const FILTER_FRAMES = 9;

type RunState = {
  status: WorkflowRunStatus;
  conclusion: WorkflowRunConclusion;
  /** Frame of the most recent status change, or null if it never changed. */
  changedAt: number | null;
};

export type SceneRepo = RunState & {
  name: string;
  branch: string;
  workflow: string;
  runNumber: number;
  event: string;
  commit: string;
  sha: string;
  actor: string;
  timeAgo: string;
  isPinned: boolean;
  elapsedSeconds: number;
  /** 1 = shown, 0 = filtered out by search. */
  visibility: number;
};

export type SceneJob = RunState & {
  name: string;
  elapsedSeconds: number | null;
};

export type Scene = {
  /** Cross-fade from skeletons (0) to loaded repos (1). */
  contentOpacity: number;
  repos: SceneRepo[];
  jobs: SceneJob[];
  runsProgress: number;
  jobsProgress: number;
  query: string;
  isSearchFocused: boolean;
  cursor: { x: number; y: number; opacity: number; press: number };
};

const PASSED = { status: 'completed', conclusion: 'success', changedAt: null } as const;
const FAILED = { status: 'completed', conclusion: 'failure', changedAt: null } as const;
const RUNNING = { status: 'in_progress', conclusion: null, changedAt: null } as const;
const QUEUED = { status: 'queued', conclusion: null, changedAt: null } as const;

/** Clamped interpolation with the app's ease-out curve. */
const tween = (
  frame: number,
  start: number,
  end: number,
  from = 0,
  to = 1,
  easing = Easing.bezier(0.16, 1, 0.3, 1),
): number =>
  interpolate(frame, [start, end], [from, to], {
    easing,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

const secondsSince = (frame: number, start: number): number =>
  Math.max(0, Math.floor((frame - start) / FPS));

const queryAt = (frame: number): string => {
  if (frame < BEATS.typeStart || frame >= BEATS.clearSearch) return '';
  const typed = Math.floor((frame - BEATS.typeStart) / FRAMES_PER_KEY) + 1;
  return QUERY.slice(0, typed);
};

/** The frame at which typing the query first excludes this repo, if it does. */
const hiddenAt = (name: string): number | null => {
  for (let length = 1; length <= QUERY.length; length++) {
    if (!name.includes(QUERY.slice(0, length))) {
      return BEATS.typeStart + (length - 1) * FRAMES_PER_KEY;
    }
  }
  return null;
};

const visibilityAt = (frame: number, name: string): number => {
  const hideFrame = hiddenAt(name);
  if (hideFrame === null) return 1;
  return frame < BEATS.clearSearch
    ? tween(frame, hideFrame, hideFrame + FILTER_FRAMES, 1, 0)
    : tween(frame, BEATS.clearSearch, BEATS.clearSearch + FILTER_FRAMES);
};

const docsRunAt = (frame: number): RunState & { elapsedSeconds: number } => {
  if (frame < BEATS.docsRunning) return { ...QUEUED, elapsedSeconds: 0 };
  if (frame < BEATS.docsPassed) {
    return {
      ...RUNNING,
      changedAt: BEATS.docsRunning,
      elapsedSeconds: secondsSince(frame, BEATS.docsRunning),
    };
  }
  return {
    ...PASSED,
    changedAt: BEATS.docsPassed,
    elapsedSeconds: secondsSince(BEATS.docsPassed, BEATS.docsRunning),
  };
};

// Ordered as the dashboard sorts them: pinned first, then most recent.
const reposAt = (frame: number): SceneRepo[] => {
  const repos: Omit<SceneRepo, 'visibility'>[] = [
    { name: 'acme/api-gateway', branch: 'main', workflow: 'CI Pipeline', runNumber: 847, event: 'push', commit: 'Fix connection pool timeout', sha: '9d04b7e', actor: 'MR', timeAgo: '3m ago', isPinned: true, elapsedSeconds: 134, ...PASSED },
    { name: 'acme/web-client', branch: 'feat/auth', workflow: 'Build & Test', runNumber: 312, event: 'push', commit: 'Add OAuth2 PKCE flow', sha: 'a3f8c21', actor: 'KL', timeAgo: '1m ago', isPinned: false, elapsedSeconds: 63 + secondsSince(frame, 0), ...RUNNING },
    { name: 'acme/docs-site', branch: 'main', workflow: 'Deploy Pages', runNumber: 203, event: 'push', commit: 'Update API reference docs', sha: '51c2ef0', actor: 'AN', timeAgo: '1m ago', isPinned: false, ...docsRunAt(frame) },
    { name: 'acme/infra-deploy', branch: 'release/v2', workflow: 'Deploy Prod', runNumber: 89, event: 'push', commit: 'Roll out updated k8s manifests', sha: 'e7710ad', actor: 'JW', timeAgo: '8m ago', isPinned: false, elapsedSeconds: 271, ...FAILED },
    { name: 'acme/shared-libs', branch: 'main', workflow: 'Publish', runNumber: 156, event: 'push', commit: 'Bump version to 4.2.1', sha: '0b6f93c', actor: 'TS', timeAgo: '12m ago', isPinned: false, elapsedSeconds: 48, ...PASSED },
    { name: 'acme/mobile-app', branch: 'main', workflow: 'iOS Build', runNumber: 441, event: 'push', commit: 'Fix push notification handler', sha: 'c48d1b5', actor: 'MR', timeAgo: '25m ago', isPinned: false, elapsedSeconds: 382, ...PASSED },
  ];
  return repos.map((repo) => ({ ...repo, visibility: visibilityAt(frame, repo.name) }));
};

const jobsAt = (frame: number): SceneJob[] => {
  const advanced = frame >= BEATS.jobsAdvance;
  const changedAt = advanced ? BEATS.jobsAdvance : null;
  const integrationSeconds = 21 + secondsSince(Math.min(frame, BEATS.jobsAdvance), 0);

  return [
    { name: 'Lint', elapsedSeconds: 18, ...PASSED },
    { name: 'Unit Tests', elapsedSeconds: 42, ...PASSED },
    { name: 'Integration Tests', elapsedSeconds: integrationSeconds, ...(advanced ? PASSED : RUNNING), changedAt },
    {
      name: 'Deploy Preview',
      elapsedSeconds: advanced ? secondsSince(frame, BEATS.jobsAdvance) : null,
      ...(advanced ? RUNNING : QUEUED),
      changedAt,
    },
  ];
};

const cursorAt = (frame: number): Scene['cursor'] => {
  // web-client is the second card; its run row sits directly beneath it.
  const repoTop = layout.listTop + layout.cardHeight + layout.cardGap;
  const stops = [
    { arrive: 94, x: 470, y: 400 },
    { arrive: BEATS.clickRepo - 6, x: 392, y: repoTop + layout.cardHeight / 2 },
    { arrive: BEATS.clickRun - 6, x: 372, y: repoTop + layout.cardHeight + layout.runHeight / 2 },
    { arrive: BEATS.clickSearch - 6, x: 130, y: layout.filterTop + layout.filterHeight / 2 },
  ];
  const travelFrames = 22;

  let x = stops[0]!.x;
  let y = stops[0]!.y;
  for (const stop of stops.slice(1)) {
    const t = tween(frame, stop.arrive - travelFrames, stop.arrive, 0, 1, Easing.inOut(Easing.cubic));
    x += (stop.x - x) * t;
    y += (stop.y - y) * t;
  }

  const press = Math.max(
    ...[BEATS.clickRepo, BEATS.clickRun, BEATS.clickSearch].map((click) =>
      interpolate(frame, [click - 4, click, click + 6], [0, 1, 0], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      }),
    ),
  );

  return {
    x,
    y,
    press,
    opacity: Math.min(tween(frame, 90, 100), tween(frame, BEATS.typeStart, BEATS.typeStart + 10, 1, 0)),
  };
};

export const getScene = (frame: number): Scene => ({
  contentOpacity: Math.min(
    tween(frame, BEATS.loaded, BEATS.loaded + 14),
    tween(frame, BEATS.fadeOut, DURATION_IN_FRAMES, 1, 0, Easing.linear),
  ),
  repos: reposAt(frame),
  jobs: jobsAt(frame),
  runsProgress: tween(frame, BEATS.clickRepo, BEATS.clickRepo + 14),
  jobsProgress: tween(frame, BEATS.clickRun, BEATS.clickRun + 18),
  query: queryAt(frame),
  isSearchFocused: frame >= BEATS.clickSearch && frame < BEATS.clearSearch + 10,
  cursor: cursorAt(frame),
});

export const countStatuses = (repos: SceneRepo[]) => ({
  running: repos.filter((r) => r.status === 'in_progress').length,
  queued: repos.filter((r) => isQueuedStatus(r.status)).length,
  passed: repos.filter((r) => r.conclusion === 'success').length,
  failed: repos.filter((r) => r.conclusion === 'failure').length,
});

/** Matches Tailwind's animate-pulse: opacity 1 → 0.5 → 1 over two seconds. */
export const pulseOpacity = (frame: number): number =>
  0.75 + 0.25 * Math.cos((frame / PULSE_FRAMES) * 2 * Math.PI);
