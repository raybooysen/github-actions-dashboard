import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardVideo } from './DashboardVideo';
import { BEATS } from './timeline';

const current = vi.hoisted(() => ({ frame: 0 }));

vi.mock('remotion', async (importOriginal) => ({
  ...(await importOriginal<typeof import('remotion')>()),
  useCurrentFrame: () => current.frame,
}));
vi.mock('./fonts', () => ({ sans: 'sans-serif', mono: 'monospace' }));

const renderAt = (frame: number) => {
  current.frame = frame;
  return render(<DashboardVideo />);
};

describe('DashboardVideo', () => {
  beforeEach(() => {
    current.frame = 0;
  });

  it('opens on the loading state', () => {
    renderAt(0);
    expect(screen.getByTestId('video-skeletons')).toHaveStyle({ opacity: '1' });
    expect(screen.getByTestId('video-repos')).toHaveStyle({ opacity: '0' });
  });

  it('shows the filter bar the way the dashboard does', () => {
    renderAt(BEATS.docsRunning);
    expect(screen.getByText('Search 6 repositories...')).toBeInTheDocument();
    expect(screen.getByText('Expand all')).toBeInTheDocument();
    expect(screen.getByTestId('video-pill-all')).toHaveTextContent('All6');
    expect(screen.getByTestId('video-pill-running')).toHaveTextContent('Running2');
    expect(screen.getByTestId('video-pill-queued')).toHaveTextContent('Queued0');
  });

  it('shows the job breakdown once the run is expanded', () => {
    renderAt(BEATS.jobsAdvance);
    expect(screen.getByText('4 jobs: 3 passed, 1 running')).toBeInTheDocument();
    expect(screen.getByText('Integration Tests')).toBeInTheDocument();
  });

  it('shows the typed query in the search box', () => {
    renderAt(BEATS.clearSearch - 1);
    expect(screen.getByTestId('video-search')).toHaveTextContent('api');
    expect(screen.queryByText('acme/web-client')).not.toBeInTheDocument();
  });
});
