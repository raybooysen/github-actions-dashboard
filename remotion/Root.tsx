import { Composition } from 'remotion';
import { DashboardVideo } from './DashboardVideo';
import { layout } from './theme';
import { DURATION_IN_FRAMES, FPS } from './timeline';

export const RemotionRoot = () => {
  return (
    <Composition
      id="DashboardDemo"
      component={DashboardVideo}
      durationInFrames={DURATION_IN_FRAMES}
      fps={FPS}
      width={layout.width}
      height={layout.height}
    />
  );
};
