import { ClapDetector } from '@/core/clapDetector';
import { WindowFeatures } from '@/core/types';

let frame = 0;
const windowAt = (rmsDbfs: number, peakDbfs = rmsDbfs + 12): WindowFeatures => {
  frame += 480;
  const rms = 10 ** (rmsDbfs / 20);
  const peak = 10 ** (peakDbfs / 20);
  return { rms, peak, rmsDbfs, peakDbfs, crest: peak / rms, clipped: false, durationMs: 10, endFrame: frame };
};

describe('clap detector', () => {
  beforeEach(() => { frame = 0; });

  test('calibrates without emitting and accepts one sharp transient', () => {
    const detector = new ClapDetector({ settlingMs: 0, calibrationMs: 30, cooldownMs: 200, captureMs: 40, rearmQuietMs: 80, sharpAttackDb: 6, crestGate: 2 });
    expect(detector.process(windowAt(-70))).toBeNull();
    expect(detector.process(windowAt(-70))).toBeNull();
    expect(detector.process(windowAt(-70))).toBeNull();
    for (let index = 0; index < 5; index += 1) detector.process(windowAt(-70));
    expect(detector.process(windowAt(-35, -8))).toBeNull();
    detector.process(windowAt(-45, -10));
    detector.process(windowAt(-50, -12));
    const candidate = detector.process(windowAt(-60, -14));
    expect(candidate?.peakDbfs).toBe(-8);
    expect(detector.state).toBe('waitingForQuiet');
  });

  test('sustained sound does not retrigger', () => {
    const detector = new ClapDetector({ settlingMs: 0, calibrationMs: 10, cooldownMs: 30, captureMs: 20, rearmQuietMs: 20, sharpAttackDb: 6, crestGate: 2 });
    detector.process(windowAt(-70));
    for (let index = 0; index < 5; index += 1) detector.process(windowAt(-70));
    detector.process(windowAt(-30, -5));
    const first = detector.process(windowAt(-30, -5));
    expect(first).not.toBeNull();
    for (let index = 0; index < 20; index += 1) expect(detector.process(windowAt(-30, -5))).toBeNull();
  });
});
