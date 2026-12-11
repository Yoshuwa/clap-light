export type MicrophoneStatus =
  | 'off' | 'requesting' | 'starting' | 'calibrating' | 'listening'
  | 'interrupted' | 'unsupported' | 'error';

export type ResponseMode = 'fade' | 'hold';

export interface Preferences {
  schemaVersion: 1;
  sensitivity: number;
  releaseMs: number;
  responseMode: ResponseMode;
}

export interface StrengthCalibration {
  sessionId: number;
  softPeakDbfs: number;
  loudPeakDbfs: number;
  kind: 'default' | 'guided';
}

export interface ClapEvent {
  id: number;
  source: 'microphone' | 'simulation';
  strength01: number;
  receivedAtMs: number;
  audioSessionId?: number;
  audioFrame?: number;
  peakDbfs?: number;
  clipped?: boolean;
}

export interface LightFrame {
  eventId: number | null;
  source: ClapEvent['source'] | null;
  strength01: number;
  peakBrightness01: number;
  currentBrightness01: number;
  phase: 'off' | 'attack' | 'peak' | 'release' | 'hold';
  displayRgb: readonly [number, number, number];
}

export interface WindowFeatures {
  rms: number;
  peak: number;
  rmsDbfs: number;
  peakDbfs: number;
  crest: number;
  clipped: boolean;
  durationMs: number;
  endFrame: number;
}
