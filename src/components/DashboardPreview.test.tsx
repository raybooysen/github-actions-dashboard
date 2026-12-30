import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DashboardPreview } from './DashboardPreview';

describe('DashboardPreview', () => {
  it('plays the demo video as a silent, inline loop', () => {
    const { container } = render(<DashboardPreview />);
    const video = container.querySelector('video')!;

    expect(video.autoplay).toBe(true);
    expect(video.loop).toBe(true);
    expect(video.muted).toBe(true);
    expect(video).toHaveAttribute('playsinline');
    expect(video).toHaveAttribute('poster', '/dashboard-demo-poster.webp');
  });

  it('offers WebM first with an MP4 fallback', () => {
    const { container } = render(<DashboardPreview />);
    const sources = [...container.querySelectorAll('source')].map((s) => s.getAttribute('src'));
    expect(sources).toEqual(['/dashboard-demo.webm', '/dashboard-demo.mp4']);
  });

  it('swaps the video for a still image when reduced motion is preferred', () => {
    const { container } = render(<DashboardPreview />);
    expect(container.querySelector('video')).toHaveClass('motion-reduce:hidden');

    const still = container.querySelector('img')!;
    expect(still).toHaveAttribute('src', '/dashboard-demo-poster.webp');
    expect(still).toHaveClass('hidden', 'motion-reduce:block');
  });

  it('is hidden from assistive technology', () => {
    const { container } = render(<DashboardPreview />);
    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true');
  });
});
