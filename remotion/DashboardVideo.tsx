// Landing-page demo: a compact replica of the dashboard UI. It mirrors
// DashboardShell, FilterBar, RepoRow, WorkflowRunRow and JobList, so re-render
// it (npm run video:render) when those change noticeably.
//
// All motion must derive from the current frame. CSS transitions and
// animations run on wall-clock time and do not render deterministically.

import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import type { WorkflowRunConclusion, WorkflowRunStatus } from '../src/lib/github-types';
import { computeJobSummary, formatJobSummary } from '../src/lib/job-summary';
import { getStatusLabel, isQueuedStatus } from '../src/lib/status-utils';
import { formatDuration } from '../src/lib/time';
import { mono, sans } from './fonts';
import { alpha, colors, layout, shadowSm } from './theme';
import {
  BEATS,
  countStatuses,
  getScene,
  pulseOpacity,
  type Scene,
  type SceneJob,
  type SceneRepo,
} from './timeline';

const row: React.CSSProperties = { display: 'flex', alignItems: 'center' };

const statusColor = (status: WorkflowRunStatus, conclusion: WorkflowRunConclusion): string => {
  if (status === 'in_progress') return colors.running;
  if (isQueuedStatus(status)) return colors.queued;
  return conclusion === 'failure' ? colors.failure : colors.success;
};

const durationText = (seconds: number): string =>
  formatDuration(new Date(0).toISOString(), new Date(seconds * 1000).toISOString());

type StatusDotProps = {
  status: WorkflowRunStatus;
  conclusion: WorkflowRunConclusion;
  changedAt?: number | null;
  size?: number;
};

const StatusDot = ({ status, conclusion, changedAt = null, size = 10 }: StatusDotProps) => {
  const frame = useCurrentFrame();
  const color = statusColor(status, conclusion);
  // A ring expands from the dot when its status changes, to draw the eye.
  const ring =
    changedAt === null
      ? 1
      : interpolate(frame, [changedAt, changedAt + 24], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });

  return (
    <span style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      {ring < 1 && (
        <span
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            background: color,
            opacity: 0.4 * (1 - ring),
            transform: `scale(${1 + ring * 1.6})`,
          }}
        />
      )}
      <span
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '50%',
          background: color,
          opacity: status === 'in_progress' ? pulseOpacity(frame) : 1,
        }}
      />
    </span>
  );
};

const Avatar = ({ initials, size = 18 }: { initials: string; size?: number }) => (
  <span
    style={{
      ...row,
      justifyContent: 'center',
      width: size,
      height: size,
      borderRadius: '50%',
      background: colors.edge,
      color: colors.inkSecondary,
      fontSize: size * 0.42,
      fontWeight: 600,
      flexShrink: 0,
    }}
  >
    {initials}
  </span>
);

const PinIcon = ({ pinned }: { pinned: boolean }) => {
  const color = pinned ? colors.queued : alpha(colors.inkMuted, 30);
  return (
    <svg viewBox="0 0 16 16" width={12} height={12} fill={pinned ? color : 'none'} stroke={color} strokeWidth="1.5">
      <path d="M4.456 2.193c.282-.282.7-.36 1.063-.199l5.25 2.333c.259.115.442.355.483.634l.512 3.483 1.575 1.575a.75.75 0 0 1-.53 1.281H9.28l-1.03 3.03a.75.75 0 0 1-1.42.02L5.5 11.28H1.31a.75.75 0 0 1-.53-1.281l1.575-1.575.512-3.483a.75.75 0 0 1 .483-.634l1.106-.49Z" />
    </svg>
  );
};

const Badge = ({ children, isMono = false }: { children: React.ReactNode; isMono?: boolean }) => (
  <span
    style={{
      fontFamily: isMono ? mono : sans,
      fontSize: 10,
      fontWeight: isMono ? 400 : 500,
      color: isMono ? colors.inkMuted : colors.inkSecondary,
      background: alpha(colors.ink, 5),
      padding: '2px 5px',
      borderRadius: 4,
    }}
  >
    {children}
  </span>
);

const MonoText = ({ children, color = colors.inkSecondary }: { children: React.ReactNode; color?: string }) => (
  <span style={{ fontFamily: mono, fontSize: 11, fontVariantNumeric: 'tabular-nums', color }}>{children}</span>
);

const TimeAgo = ({ children }: { children: string }) => (
  <span style={{ fontSize: 11, color: colors.inkMuted, minWidth: 46, textAlign: 'right' }}>{children}</span>
);

// Drawn rather than typed: Geist has no ▸/▾, so the glyphs would come from
// whichever fallback font the rendering machine has.
const Chevron = ({ progress }: { progress: number }) => (
  <svg viewBox="0 0 8 8" width={7} height={7} style={{ transform: `rotate(${progress * 90}deg)`, flexShrink: 0 }}>
    <path d="M2 1 L6.5 4 L2 7 Z" fill={colors.inkMuted} />
  </svg>
);

const Header = () => (
  <div
    style={{
      ...row,
      justifyContent: 'space-between',
      height: layout.headerHeight,
      padding: `0 ${layout.gutter}px`,
      background: colors.surface,
      borderBottom: `1px solid ${colors.edge}`,
      boxSizing: 'border-box',
    }}
  >
    <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: '-0.025em' }}>Actions Dashboard</span>
    <span style={{ ...row, gap: 10, fontSize: 12, color: colors.inkSecondary }}>
      <Avatar initials="RB" size={22} />
      Logout
    </span>
  </div>
);

const SearchBox = ({ scene, total }: { scene: Scene; total: number }) => {
  const frame = useCurrentFrame();
  const { query, isSearchFocused } = scene;
  // Solid while typing, then blinking at the usual half-second cadence.
  const isCaretOn = isSearchFocused && (frame < BEATS.typeStart + 24 || Math.floor(frame / 15) % 2 === 0);

  return (
    <div
      data-testid="video-search"
      style={{
        ...row,
        flex: 1,
        height: layout.filterHeight,
        boxSizing: 'border-box',
        padding: '0 12px',
        borderRadius: 10,
        border: `1px solid ${isSearchFocused ? alpha(colors.running, 50) : colors.edge}`,
        boxShadow: isSearchFocused ? `0 0 0 2px ${alpha(colors.running, 30)}` : 'none',
        background: colors.surface,
        fontSize: 12,
      }}
    >
      <span>{query}</span>
      <span style={{ width: 1, height: 14, marginRight: -1, background: isCaretOn ? colors.ink : 'transparent' }} />
      {query === '' && (
        <span style={{ color: colors.inkMuted }}>{total > 0 ? `Search ${total} repositories...` : 'Search'}</span>
      )}
    </div>
  );
};

const FilterBar = ({ scene }: { scene: Scene }) => {
  const frame = useCurrentFrame();
  const isLoaded = scene.contentOpacity >= 0.5;
  const counts = countStatuses(isLoaded ? scene.repos : []);
  const total = isLoaded ? scene.repos.length : 0;
  const pills = [
    { id: 'all', label: 'All', count: total, dot: null },
    { id: 'running', label: 'Running', count: counts.running, dot: colors.running },
    { id: 'failed', label: 'Failed', count: counts.failed, dot: colors.failure },
    { id: 'passed', label: 'Passed', count: counts.passed, dot: colors.success },
    { id: 'queued', label: 'Queued', count: counts.queued, dot: colors.queued },
  ];
  const group: React.CSSProperties = {
    ...row,
    gap: 2,
    height: layout.filterHeight,
    boxSizing: 'border-box',
    padding: 3,
    borderRadius: 10,
    border: `1px solid ${colors.edge}`,
    background: colors.surface,
  };
  const pill: React.CSSProperties = {
    ...row,
    gap: 5,
    height: '100%',
    padding: '0 8px',
    borderRadius: 7,
    fontSize: 11.5,
    fontWeight: 500,
  };

  return (
    <div
      style={{
        ...row,
        gap: 8,
        position: 'absolute',
        top: layout.filterTop,
        left: layout.gutter,
        right: layout.gutter,
      }}
    >
      <SearchBox scene={scene} total={total} />
      <div style={group}>
        {pills.map(({ id, label, count, dot }) => {
          const isActive = id === 'all';
          return (
            <span
              key={id}
              data-testid={`video-pill-${id}`}
              style={{
                ...pill,
                background: isActive ? colors.ink : 'transparent',
                color: isActive ? colors.canvas : colors.ink,
              }}
            >
              {dot && (
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    background: dot,
                    opacity: id === 'running' ? pulseOpacity(frame) : 1,
                  }}
                />
              )}
              <span>{label}</span>
              <span style={{ fontFamily: mono, fontSize: 10.5, color: isActive ? alpha(colors.canvas, 70) : colors.inkMuted }}>
                {count}
              </span>
            </span>
          );
        })}
      </div>
      <div style={group}>
        <span style={{ ...pill, opacity: isLoaded ? 1 : 0.4 }}>Expand all</span>
      </div>
    </div>
  );
};

const cardStyle: React.CSSProperties = {
  boxSizing: 'border-box',
  borderRadius: 11,
  border: `1px solid ${colors.edge}`,
  background: colors.surface,
  boxShadow: shadowSm,
  overflow: 'hidden',
};

const SkeletonCard = () => {
  const frame = useCurrentFrame();
  const bar = (width: number, height = 12, radius = 4): React.ReactElement => (
    <span style={{ width, height, borderRadius: radius, background: alpha(colors.ink, 6) }} />
  );

  return (
    <div style={{ ...cardStyle, height: layout.cardHeight, marginBottom: layout.cardGap }}>
      <div style={{ ...row, gap: 8, height: '100%', padding: '0 14px', opacity: pulseOpacity(frame) }}>
        {bar(10, 10, 5)}
        {bar(48)}
        {bar(116)}
        {bar(44)}
        <span style={{ flex: 1 }} />
        {bar(76)}
        {bar(18, 18, 9)}
        {bar(42)}
        {bar(42)}
      </div>
    </div>
  );
};

const JobRow = ({ job }: { job: SceneJob }) => (
  <div style={{ ...row, gap: 9, height: layout.jobHeight, padding: '0 16px 0 22px', fontSize: 12 }}>
    <span
      style={{
        width: 6,
        height: 7,
        marginTop: -5,
        borderLeft: `1px solid ${colors.inkMuted}`,
        borderBottom: `1px solid ${colors.inkMuted}`,
      }}
    />
    <StatusDot {...job} size={9} />
    <span style={{ flex: 1 }}>{job.name}</span>
    {job.elapsedSeconds !== null && (
      <MonoText color={job.status === 'in_progress' ? colors.ink : colors.inkMuted}>
        {durationText(job.elapsedSeconds)}
      </MonoText>
    )}
  </div>
);

const JobPanel = ({ jobs }: { jobs: SceneJob[] }) => {
  const summary = computeJobSummary(
    jobs.map((job, id) => ({
      id,
      name: job.name,
      status: job.status,
      conclusion: job.conclusion,
      started_at: null,
      completed_at: null,
      html_url: '',
      steps: [],
    })),
  );

  return (
    <div style={{ borderTop: `1px solid ${alpha(colors.edge, 50)}` }}>
      <div
        style={{
          ...row,
          height: layout.jobsSummaryHeight,
          padding: '0 20px',
          fontFamily: mono,
          fontSize: 10.5,
          color: colors.inkSecondary,
        }}
      >
        {summary.total} jobs: {formatJobSummary(summary)}
      </div>
      {jobs.map((job) => (
        <JobRow key={job.name} job={job} />
      ))}
    </div>
  );
};

const RunRow = ({ repo, jobsProgress }: { repo: SceneRepo; jobsProgress: number }) => (
  <div
    style={{
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      gap: 4,
      height: layout.runHeight,
      boxSizing: 'border-box',
      padding: '0 16px 0 18px',
    }}
  >
    <div style={{ ...row, gap: 7, fontSize: 12 }}>
      <StatusDot {...repo} />
      <span style={{ fontWeight: 500, color: colors.inkSecondary }}>{getStatusLabel(repo.status, repo.conclusion)}</span>
      <span style={{ fontWeight: 600 }}>{repo.workflow}</span>
      <MonoText color={colors.inkMuted}>#{repo.runNumber}</MonoText>
      <Badge>{repo.event}</Badge>
      <span style={{ flex: 1 }} />
      <Avatar initials={repo.actor} size={16} />
      <MonoText color={repo.status === 'in_progress' ? colors.ink : undefined}>{durationText(repo.elapsedSeconds)}</MonoText>
      <TimeAgo>{repo.timeAgo}</TimeAgo>
      <Chevron progress={jobsProgress} />
    </div>
    <div style={{ ...row, gap: 7, marginLeft: 17, fontSize: 11, color: colors.inkSecondary }}>
      <span>{repo.commit}</span>
      <Badge isMono>{repo.branch}</Badge>
      <span style={{ fontFamily: mono, fontSize: 10, color: colors.inkMuted }}>{repo.sha}</span>
      <span style={{ flex: 1 }} />
      {repo.conclusion === 'failure' && <Badge>Re-run</Badge>}
    </div>
  </div>
);

type RepoCardProps = {
  repo: SceneRepo;
  index: number;
  runsProgress: number;
  jobsProgress: number;
  jobs: SceneJob[];
};

const RepoCard = ({ repo, index, runsProgress, jobsProgress, jobs }: RepoCardProps) => {
  const frame = useCurrentFrame();
  const enterStart = BEATS.loaded + index * 4;
  const enter = interpolate(frame, [enterStart, enterStart + 14], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: (t) => 1 - (1 - t) ** 3,
  });
  const isFailed = repo.conclusion === 'failure';
  const jobsHeight = layout.jobsSummaryHeight + jobs.length * layout.jobHeight + 6;
  const height =
    layout.cardHeight + runsProgress * layout.runHeight + jobsProgress * jobsHeight;

  return (
    <div
      style={{
        height: height * repo.visibility,
        marginBottom: layout.cardGap * repo.visibility,
        opacity: enter * repo.visibility,
        transform: `translateY(${(1 - enter) * 8}px)`,
      }}
    >
      <div
        style={{
          ...cardStyle,
          height: height * repo.visibility,
          borderColor: isFailed ? alpha(colors.failure, 30) : colors.edge,
        }}
      >
        <div
          style={{
            ...row,
            gap: 7,
            height: layout.cardHeight - 2,
            boxSizing: 'border-box',
            padding: `0 14px 0 ${isFailed ? 10 : 12}px`,
            borderLeft: isFailed ? `2px solid ${colors.failure}` : 'none',
            fontSize: 12.5,
          }}
        >
          <PinIcon pinned={repo.isPinned} />
          <StatusDot {...repo} size={11} />
          <span style={{ fontWeight: 500, color: colors.inkSecondary }}>{getStatusLabel(repo.status, repo.conclusion)}</span>
          <span style={{ fontWeight: 600 }}>{repo.name}</span>
          <Badge isMono>{repo.branch}</Badge>
          <span style={{ flex: 1 }} />
          <span style={{ fontSize: 11.5, color: colors.inkSecondary }}>{repo.workflow}</span>
          <Avatar initials={repo.actor} />
          <MonoText color={repo.status === 'in_progress' ? colors.ink : undefined}>
            {durationText(repo.elapsedSeconds)}
          </MonoText>
          <TimeAgo>{repo.timeAgo}</TimeAgo>
          <Chevron progress={runsProgress} />
        </div>
        {runsProgress > 0 && (
          <div
            style={{
              opacity: runsProgress,
              borderTop: `1px solid ${alpha(colors.edge, 50)}`,
              background: alpha(colors.canvas, 30),
            }}
          >
            <RunRow repo={repo} jobsProgress={jobsProgress} />
            {jobsProgress > 0 && (
              <div style={{ opacity: jobsProgress }}>
                <JobPanel jobs={jobs} />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const Cursor = ({ x, y, opacity, press }: Scene['cursor']) => (
  <div style={{ position: 'absolute', left: x, top: y, opacity }}>
    <div
      style={{
        position: 'absolute',
        left: -14,
        top: -14,
        width: 28,
        height: 28,
        borderRadius: '50%',
        background: alpha(colors.ink, 14),
        opacity: press,
        transform: `scale(${0.5 + press * 0.5})`,
      }}
    />
    <svg
      width={18}
      height={22}
      viewBox="0 0 18 22"
      style={{
        position: 'absolute',
        left: -2,
        top: -2,
        transform: `scale(${1 - press * 0.12})`,
        transformOrigin: '2px 2px',
        filter: 'drop-shadow(0 1px 2px rgba(24,24,27,0.3))',
      }}
    >
      <path d="M2 2 L2 17 L6 13.4 L8.8 19.6 L11.6 18.4 L8.9 12.4 L14.4 12.2 Z" fill={colors.ink} stroke="#fff" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  </div>
);

export const DashboardVideo = () => {
  const scene = getScene(useCurrentFrame());
  const list: React.CSSProperties = {
    position: 'absolute',
    top: layout.listTop,
    left: layout.gutter,
    right: layout.gutter,
  };

  return (
    <AbsoluteFill style={{ background: colors.canvas, color: colors.ink, fontFamily: sans, overflow: 'hidden' }}>
      <Header />
      <FilterBar scene={scene} />

      <div data-testid="video-skeletons" style={{ ...list, opacity: 1 - scene.contentOpacity }}>
        {scene.repos.map((repo) => (
          <SkeletonCard key={repo.name} />
        ))}
      </div>

      <div data-testid="video-repos" style={{ ...list, opacity: scene.contentOpacity }}>
        {scene.repos.map((repo, index) => {
          if (repo.visibility === 0) return null;
          const isOpened = repo.name === 'acme/web-client';
          // The dashboard expands failing repos without being asked.
          const runsProgress = isOpened ? scene.runsProgress : repo.conclusion === 'failure' ? 1 : 0;
          return (
            <RepoCard
              key={repo.name}
              repo={repo}
              index={index}
              runsProgress={runsProgress}
              jobsProgress={isOpened ? scene.jobsProgress : 0}
              jobs={scene.jobs}
            />
          );
        })}
      </div>

      <Cursor {...scene.cursor} />
    </AbsoluteFill>
  );
};
