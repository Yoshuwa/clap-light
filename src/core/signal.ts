import { WindowFeatures } from './types';

export class SignalProcessor {
  private previousRaw = 0;
  private previousFiltered = 0;
  private samples: number[] = [];
  private rawNearFullScale = 0;
  private frame = 0;
  private sampleRate: number | null = null;

  reset() {
    this.previousRaw = 0;
    this.previousFiltered = 0;
    this.samples = [];
    this.rawNearFullScale = 0;
    this.frame = 0;
    this.sampleRate = null;
  }

  process(input: Float32Array, validFrames: number, sampleRate: number): WindowFeatures[] {
    if (!Number.isFinite(sampleRate) || sampleRate < 8_000 || validFrames < 0 || validFrames > input.length) {
      throw new Error('Invalid PCM metadata');
    }
    if (this.sampleRate !== null && this.sampleRate !== sampleRate) throw new Error('Input format changed');
    this.sampleRate = sampleRate;
    const windowSize = Math.max(1, Math.round(sampleRate * 0.01));
    const a = Math.exp((-2 * Math.PI * 100) / sampleRate);
    const result: WindowFeatures[] = [];

    for (let index = 0; index < validFrames; index += 1) {
      const raw = input[index];
      if (!Number.isFinite(raw)) throw new Error('Invalid PCM sample');
      if (Math.abs(raw) >= 0.98) this.rawNearFullScale += 1;
      const filtered = a * (this.previousFiltered + raw - this.previousRaw);
      this.previousRaw = raw;
      this.previousFiltered = filtered;
      this.samples.push(filtered);
      this.frame += 1;
      if (this.samples.length === windowSize) {
        let sumSquares = 0;
        let peak = 0;
        for (const sample of this.samples) {
          sumSquares += sample * sample;
          peak = Math.max(peak, Math.abs(sample));
        }
        const rms = Math.sqrt(sumSquares / windowSize);
        result.push({
          rms,
          peak,
          rmsDbfs: 20 * Math.log10(Math.max(rms, 1e-8)),
          peakDbfs: 20 * Math.log10(Math.max(peak, 1e-8)),
          crest: peak / Math.max(rms, 1e-8),
          clipped: this.rawNearFullScale / windowSize >= 0.01,
          durationMs: (windowSize / sampleRate) * 1000,
          endFrame: this.frame,
        });
        this.samples = [];
        this.rawNearFullScale = 0;
      }
    }
    return result;
  }
}
