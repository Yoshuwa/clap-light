import { ClapEvent, LightFrame, ResponseMode } from './types';
import { clamp, displayRgb, peakBrightness } from './lightMapping';

interface ActiveEffect {
  event: ClapEvent;
  startedAt: number;
  fromBrightness: number;
  peak: number;
  attackMs: number;
  releaseMs: number;
  mode: ResponseMode;
}

const offFrame = (): LightFrame => ({ eventId: null, source: null, strength01: 0, peakBrightness01: 0, currentBrightness01: 0, phase: 'off', displayRgb: [0, 0, 0] });

export class EffectEngine {
  private active: ActiveEffect | null = null;
  private lastDistinctPulseAt = -Infinity;
  private frame = offFrame();

  constructor(private mode: ResponseMode = 'fade', private releaseMs = 700) {}

  setReleaseMs(value: number) { this.releaseMs = Math.min(2000, Math.max(200, value)); }
  setMode(mode: ResponseMode, now: number) {
    const current = this.sample(now);
    this.mode = mode;
    if (!this.active || current.phase === 'off') return;
    this.active = { ...this.active, startedAt: now - 100, fromBrightness: current.currentBrightness01, peak: current.currentBrightness01, attackMs: 25, mode };
  }

  trigger(event: ClapEvent): LightFrame {
    const now = event.receivedAtMs;
    const current = this.sample(now);
    const incomingPeak = peakBrightness(event.strength01);
    if (now - this.lastDistinctPulseAt < 400) {
      if (current.phase === 'off' || !this.active || incomingPeak <= this.active.peak) return current;
      this.active = { event, startedAt: now, fromBrightness: current.currentBrightness01, peak: incomingPeak, attackMs: 100, releaseMs: this.releaseMs, mode: this.mode };
      return this.sample(now);
    }
    this.lastDistinctPulseAt = now;
    this.active = { event, startedAt: now, fromBrightness: current.currentBrightness01, peak: incomingPeak, attackMs: 25, releaseMs: this.releaseMs, mode: this.mode };
    return this.sample(now);
  }

  sample(now: number): LightFrame {
    if (!this.active) return this.frame = offFrame();
    const { event, startedAt, fromBrightness, peak, attackMs, releaseMs, mode } = this.active;
    const elapsed = Math.max(0, now - startedAt);
    let brightness = peak;
    let phase: LightFrame['phase'] = 'attack';
    if (elapsed < attackMs) brightness = fromBrightness + (peak - fromBrightness) * (elapsed / attackMs);
    else if (elapsed < attackMs + 75) phase = 'peak';
    else if (mode === 'hold') phase = 'hold';
    else {
      phase = 'release';
      const progress = clamp((elapsed - attackMs - 75) / releaseMs);
      brightness = peak * (1 - progress) ** 2;
      if (progress >= 1) { this.active = null; return this.frame = offFrame(); }
    }
    return this.frame = { eventId: event.id, source: event.source, strength01: event.strength01, peakBrightness01: peak, currentBrightness01: brightness, phase, displayRgb: displayRgb(event.strength01, brightness) };
  }

  clear() { this.active = null; this.lastDistinctPulseAt = -Infinity; this.frame = offFrame(); return this.frame; }
}
