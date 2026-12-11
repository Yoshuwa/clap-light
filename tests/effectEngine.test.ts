import { EffectEngine } from '@/core/effectEngine';
import { ClapEvent } from '@/core/types';

const event = (id: number, strength01: number, receivedAtMs: number): ClapEvent => ({ id, strength01, receivedAtMs, source: 'simulation' });

describe('effect engine', () => {
  test('attacks, holds peak and reaches exactly off using elapsed time', () => {
    const engine = new EffectEngine('fade', 700);
    engine.trigger(event(1, 1, 0));
    expect(engine.sample(25).currentBrightness01).toBe(1);
    expect(engine.sample(99).phase).toBe('peak');
    expect(engine.sample(450).currentBrightness01).toBeCloseTo(0.25);
    expect(engine.sample(800).phase).toBe('off');
    expect(engine.sample(800).currentBrightness01).toBe(0);
  });

  test('hold accepts a later ordinary softer event', () => {
    const engine = new EffectEngine('hold', 700);
    engine.trigger(event(1, 1, 0));
    expect(engine.sample(200).currentBrightness01).toBe(1);
    engine.trigger(event(2, 0, 500));
    expect(engine.sample(525).currentBrightness01).toBeCloseTo(0.2);
  });

  test('coalesces rapid events and discards weaker ones', () => {
    const engine = new EffectEngine('hold', 700);
    engine.trigger(event(1, 0.5, 0));
    const weaker = engine.trigger(event(2, 0, 200));
    expect(weaker.eventId).toBe(1);
    const stronger = engine.trigger(event(3, 1, 250));
    expect(stronger.eventId).toBe(3);
    expect(stronger.currentBrightness01).toBeLessThan(1);
    expect(engine.sample(300).phase).toBe('attack');
    expect(engine.sample(350).currentBrightness01).toBe(1);
  });

  test('a release-duration change only affects future effects', () => {
    const engine = new EffectEngine('fade', 700);
    engine.trigger(event(1, 1, 0));
    engine.setReleaseMs(2000);
    expect(engine.sample(800).phase).toBe('off');
    engine.trigger(event(2, 1, 1000));
    expect(engine.sample(1800).phase).toBe('release');
  });

  test('clear cancels state', () => {
    const engine = new EffectEngine();
    engine.trigger(event(1, 1, 0));
    expect(engine.clear().phase).toBe('off');
    expect(engine.sample(1000).eventId).toBeNull();
  });
});
