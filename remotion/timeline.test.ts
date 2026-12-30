import { readFileSync } from 'fs';
import { resolve } from 'path';
import { describe, expect, it } from 'vitest';
import {
  BEATS,
  DURATION_IN_FRAMES,
  countStatuses,
  getScene,
  pulseOpacity,
} from './timeline';
import { colors } from './theme';

const repoAt = (frame: number, name: string) => {
  const repo = getScene(frame).repos.find((r) => r.name === name);
  if (!repo) throw new Error(`missing repo ${name}`);
  return repo;
};

const visibleNames = (frame: number) =>
  getScene(frame)
    .repos.filter((r) => r.visibility === 1)
    .map((r) => r.name);

describe('demo video timeline', () => {
  it('loops seamlessly: the end state matches the first frame', () => {
    const first = getScene(0);
    const end = getScene(DURATION_IN_FRAMES);

    expect(first.contentOpacity).toBe(0);
    expect(end.contentOpacity).toBe(0);
    expect(first.cursor.opacity).toBe(0);
    expect(end.cursor.opacity).toBe(0);
    expect(end.query).toBe(first.query);
    expect(end.isSearchFocused).toBe(first.isSearchFocused);
    expect(pulseOpacity(DURATION_IN_FRAMES)).toBeCloseTo(pulseOpacity(0));
  });

  it('moves docs-site from queued to running to passed', () => {
    expect(repoAt(BEATS.docsRunning - 1, 'acme/docs-site').status).toBe('queued');
    expect(repoAt(BEATS.docsRunning, 'acme/docs-site').status).toBe('in_progress');

    const done = repoAt(BEATS.docsPassed, 'acme/docs-site');
    expect(done.status).toBe('completed');
    expect(done.conclusion).toBe('success');
  });

  it('keeps status counts in step with the repos', () => {
    expect(countStatuses(getScene(BEATS.docsRunning - 1).repos)).toEqual({
      running: 1, queued: 1, passed: 3, failed: 1,
    });
    expect(countStatuses(getScene(BEATS.docsRunning).repos)).toEqual({
      running: 2, queued: 0, passed: 3, failed: 1,
    });
    expect(countStatuses(getScene(BEATS.docsPassed).repos)).toEqual({
      running: 1, queued: 0, passed: 4, failed: 1,
    });
  });

  it('ticks elapsed time on running repos once per second', () => {
    const start = repoAt(60, 'acme/web-client').elapsedSeconds;
    expect(repoAt(89, 'acme/web-client').elapsedSeconds).toBe(start);
    expect(repoAt(90, 'acme/web-client').elapsedSeconds).toBe(start + 1);
  });

  it('expands the repo and then its jobs, each after a click', () => {
    expect(getScene(BEATS.clickRepo).runsProgress).toBe(0);
    expect(getScene(BEATS.clickRun).runsProgress).toBe(1);
    expect(getScene(BEATS.clickRun).jobsProgress).toBe(0);
    expect(getScene(BEATS.jobsAdvance).jobsProgress).toBe(1);
  });

  it('starts the queued job once the running job passes', () => {
    const statuses = (frame: number) => getScene(frame).jobs.map((j) => j.status);
    expect(statuses(BEATS.jobsAdvance - 1)).toEqual([
      'completed', 'completed', 'in_progress', 'queued',
    ]);
    expect(statuses(BEATS.jobsAdvance)).toEqual([
      'completed', 'completed', 'completed', 'in_progress',
    ]);
  });

  it('filters the list as the query is typed, then restores it', () => {
    expect(visibleNames(BEATS.typeStart - 1)).toHaveLength(6);

    const settled = BEATS.clearSearch - 1;
    expect(getScene(settled).query).toBe('api');
    expect(visibleNames(settled)).toEqual(['acme/api-gateway']);

    expect(getScene(BEATS.clearSearch).query).toBe('');
    expect(visibleNames(BEATS.fadeOut)).toHaveLength(6);
  });

  it('keeps every interpolated value in range on every frame', () => {
    for (let frame = 0; frame <= DURATION_IN_FRAMES; frame++) {
      const scene = getScene(frame);
      const values = [
        scene.contentOpacity,
        scene.runsProgress,
        scene.jobsProgress,
        scene.cursor.opacity,
        ...scene.repos.map((r) => r.visibility),
      ];
      for (const value of values) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('demo video theme', () => {
  // The video hard-codes the palette because Remotion does not run Tailwind;
  // this fails when globals.css changes and the video needs re-rendering.
  it('uses the same colors as the app', () => {
    const css = readFileSync(resolve(__dirname, '../src/app/globals.css'), 'utf8');
    const token = (name: string) =>
      css.match(new RegExp(`--color-${name}:\\s*([^;]+);`))?.[1];

    expect(colors).toEqual({
      canvas: token('canvas'),
      surface: token('surface'),
      ink: token('ink'),
      inkSecondary: token('ink-secondary'),
      inkMuted: token('ink-muted'),
      edge: token('edge'),
      success: token('status-success'),
      failure: token('status-failure'),
      running: token('status-running'),
      queued: token('status-queued'),
      cancelled: token('status-cancelled'),
    });
  });
});
