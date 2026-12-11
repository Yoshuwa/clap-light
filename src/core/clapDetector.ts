import { WindowFeatures } from './types';

export interface DetectorConfig {
  settlingMs: number;
  calibrationMs: number;
  cooldownMs: number;
  captureMs: number;
  rearmQuietMs: number;
  sharpAttackDb: number;
  crestGate: number;
}

export interface ClapCandidate {
  peakDbfs: number;
  clipped: boolean;
  audioFrame: number;
}

const defaults: DetectorConfig = {
  settlingMs: 250,
  calibrationMs: 2000,
  cooldownMs: 200,
  captureMs: 40,
  rearmQuietMs: 80,
  sharpAttackDb: 6,
  crestGate: 2,
};

const percentile = (values: number[], p: number) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? -160;
};

export class ClapDetector {
  state: 'calibrating' | 'armed' | 'capturing' | 'waitingForQuiet' = 'calibrating';
  noiseFloorDb = -70;
  private elapsedMs = 0;
  private calibration: number[] = [];
  private history: number[] = [];
  private captureElapsed = 0;
  private onsetElapsed = 0;
  private quietElapsed = 0;
  private frozenThreshold = -55;
  private capturedPeak = -160;
  private capturedClip = false;
  private sensitivity = 50;

  constructor(private config: DetectorConfig = defaults) {}

  reset() { Object.assign(this, new ClapDetector(this.config)); }
  setSensitivity(value: number) { this.sensitivity = Math.min(100, Math.max(0, Math.round(value))); }
  recalibrate() { this.reset(); }
  get calibrationProgress() { return Math.min(1, Math.max(0, (this.elapsedMs - this.config.settlingMs) / this.config.calibrationMs)); }
  get thresholdDb() { return Math.max(this.noiseFloorDb + 22 - 12 * (this.sensitivity / 100), -55); }

  process(window: WindowFeatures): ClapCandidate | null {
    const dt = window.durationMs;
    this.elapsedMs += dt;
    if (this.state === 'calibrating') {
      if (this.elapsedMs > this.config.settlingMs) this.calibration.push(window.rmsDbfs);
      if (this.elapsedMs >= this.config.settlingMs + this.config.calibrationMs) {
        this.noiseFloorDb = percentile(this.calibration, 0.75);
        this.state = 'armed';
      }
      return null;
    }

    if (this.state === 'armed') {
      const threshold = this.thresholdDb;
      const preceding = percentile(this.history.slice(-5), 0.5);
      const previous = this.history.at(-1) ?? -160;
      const crossing = previous < threshold && window.rmsDbfs >= threshold;
      const sharp = this.history.length >= 5 && window.rmsDbfs - preceding >= this.config.sharpAttackDb;
      this.history.push(window.rmsDbfs);
      if (this.history.length > 5) this.history.shift();
      if (crossing && sharp && window.crest >= this.config.crestGate) {
        this.state = 'capturing';
        this.frozenThreshold = threshold;
        this.captureElapsed = dt;
        this.onsetElapsed = 0;
        this.capturedPeak = window.peakDbfs;
        this.capturedClip = window.clipped;
        return null;
      }
      if (window.rmsDbfs < threshold) {
        const alpha = 1 - Math.exp(-(dt / 1000) / 5);
        this.noiseFloorDb += alpha * (window.rmsDbfs - this.noiseFloorDb);
      }
      return null;
    }

    this.onsetElapsed += dt;
    if (this.state === 'capturing') {
      this.captureElapsed += dt;
      this.capturedPeak = Math.max(this.capturedPeak, window.peakDbfs);
      this.capturedClip ||= window.clipped;
      if (this.captureElapsed >= this.config.captureMs) {
        this.state = 'waitingForQuiet';
        return { peakDbfs: this.capturedPeak, clipped: this.capturedClip, audioFrame: window.endFrame };
      }
      return null;
    }

    if (window.rmsDbfs < this.frozenThreshold - 6) this.quietElapsed += dt;
    else this.quietElapsed = 0;
    if (this.onsetElapsed >= this.config.cooldownMs && this.quietElapsed >= this.config.rearmQuietMs) {
      this.state = 'armed';
      this.history = [];
      this.quietElapsed = 0;
    }
    return null;
  }
}
