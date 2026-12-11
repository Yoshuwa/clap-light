import { SignalProcessor } from '@/core/signal';

const pulse = (sampleRate: number) => {
  const result = new Float32Array(Math.round(sampleRate * 0.03));
  result[Math.round(sampleRate * 0.012)] = 0.9;
  return result;
};

describe('signal processor', () => {
  test('is equivalent across callback chunk sizes', () => {
    const samples = pulse(48_000);
    const whole = new SignalProcessor().process(samples, samples.length, 48_000);
    const splitProcessor = new SignalProcessor();
    const split = [
      ...splitProcessor.process(samples.slice(0, 377), 377, 48_000),
      ...splitProcessor.process(samples.slice(377), samples.length - 377, 48_000),
    ];
    expect(split).toEqual(whole);
  });

  test('digital silence remains finite and does not clip', () => {
    const [window] = new SignalProcessor().process(new Float32Array(480), 480, 48_000);
    expect(Number.isFinite(window.rmsDbfs)).toBe(true);
    expect(window.clipped).toBe(false);
  });

  test('rejects invalid samples and format changes', () => {
    const processor = new SignalProcessor();
    processor.process(new Float32Array(480), 480, 48_000);
    expect(() => processor.process(new Float32Array(441), 441, 44_100)).toThrow('format changed');
    expect(() => processor.process(Float32Array.of(Number.NaN), 1, 48_000)).toThrow('Invalid PCM sample');
  });
});
