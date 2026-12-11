import { ClapDetector } from '@/core/clapDetector';
import { SignalProcessor } from '@/core/signal';
import { MicrophoneStatus } from '@/core/types';

export interface AudioTelemetry {
  level01: number;
  rmsDbfs: number;
  peakDbfs: number;
  noiseFloorDb: number;
  thresholdDb: number;
  calibrationProgress: number;
  clipped: boolean;
}

export interface AudioCandidate {
  sessionId: number;
  audioFrame: number;
  peakDbfs: number;
  clipped: boolean;
}

export interface CaptureCallbacks {
  onStatus(status: MicrophoneStatus, message?: string): void;
  onTelemetry(value: AudioTelemetry): void;
  onCandidate(value: AudioCandidate): void;
}

type AudioModule = typeof import('react-native-audio-api');

export class AudioCaptureService {
  private currentSession = 0;
  private recorder: InstanceType<AudioModule['AudioRecorder']> | null = null;
  private module: AudioModule | null = null;
  private subscriptions: { remove(): void }[] = [];
  private operation = Promise.resolve();
  private detector = new ClapDetector();
  private signal = new SignalProcessor();
  private lastTelemetryFrame = 0;
  private active = false;
  private sensitivity = 50;

  constructor(private callbacks: CaptureCallbacks) {}

  setCallbacks(callbacks: CaptureCallbacks) { this.callbacks = callbacks; }

  setSensitivity(value: number) {
    this.sensitivity = value;
    this.detector.setSensitivity(value);
  }

  start() {
    const sessionId = ++this.currentSession;
    this.callbacks.onStatus('requesting');
    this.operation = this.operation.then(() => this.startOwned(sessionId)).catch((error) => {
      if (sessionId !== this.currentSession) return;
      this.callbacks.onStatus(this.isUnsupported(error) ? 'unsupported' : 'error', error instanceof Error ? error.message : 'The microphone could not start.');
    });
    return sessionId;
  }

  cancel() { return this.stop('off'); }

  stop(finalStatus: MicrophoneStatus = 'off') {
    ++this.currentSession;
    this.operation = this.operation.then(() => this.cleanup(finalStatus));
    return this.operation;
  }

  recalibrate() {
    if (!this.active) return;
    this.detector = new ClapDetector();
    this.detector.setSensitivity(this.sensitivity);
    this.callbacks.onStatus('calibrating');
  }

  private async startOwned(sessionId: number) {
    let audio: AudioModule;
    try { audio = await import('react-native-audio-api'); }
    catch { throw new Error('Live microphone detection is unavailable in this build. Install the development build with audio support.'); }
    this.module = audio;
    let permission = await audio.AudioManager.checkRecordingPermissions();
    if (sessionId !== this.currentSession) return;
    if (permission === 'Undetermined') permission = await audio.AudioManager.requestRecordingPermissions();
    if (sessionId !== this.currentSession) return;
    if (permission !== 'Granted') throw new Error('Microphone access is off. Allow it in your phone settings, then try again.');
    this.callbacks.onStatus('starting');
    audio.AudioManager.setSystemOptions({ ios: { category: 'record', mode: 'measurement', options: [] } });
    audio.AudioManager.observeAudioInterruptions(true);
    this.subscriptions = [
      audio.AudioManager.addSystemEventListener('interruption', ({ type }) => { if (type === 'began') void this.stop('interrupted'); }),
      audio.AudioManager.addSystemEventListener('routeChange', () => { if (this.active) void this.stop('interrupted'); }),
    ].filter(Boolean) as { remove(): void }[];
    const recorder = new audio.AudioRecorder({ androidInputPreset: 'voiceRecognition', iosVoiceProcessing: false });
    if (recorder.options !== null) await recorder.disableFileOutput();
    this.recorder = recorder;
    this.signal.reset();
    this.detector = new ClapDetector();
    this.detector.setSensitivity(this.sensitivity);
    recorder.onError(({ message }) => { if (sessionId === this.currentSession) this.callbacks.onStatus('error', message); });
    const registration = recorder.onAudioReady({ sampleRate: 48_000, bufferLength: 960, channelCount: 1 }, ({ buffer, numFrames }) => {
      if (sessionId !== this.currentSession || !this.active) return;
      try {
        const samples = buffer.getChannelData(0);
        const windows = this.signal.process(samples, numFrames, buffer.sampleRate);
        for (const features of windows) {
          const candidate = this.detector.process(features);
          if (this.detector.state === 'armed' && this.detector.calibrationProgress >= 1) this.callbacks.onStatus('listening');
          if (features.endFrame - this.lastTelemetryFrame >= buffer.sampleRate / 25) {
            this.lastTelemetryFrame = features.endFrame;
            this.callbacks.onTelemetry({ level01: Math.max(0, Math.min(1, (features.rmsDbfs + 70) / 70)), rmsDbfs: features.rmsDbfs, peakDbfs: features.peakDbfs, noiseFloorDb: this.detector.noiseFloorDb, thresholdDb: this.detector.thresholdDb, calibrationProgress: this.detector.calibrationProgress, clipped: features.clipped });
          }
          if (candidate) this.callbacks.onCandidate({ sessionId, ...candidate });
        }
      } catch (error) {
        this.callbacks.onStatus('error', error instanceof Error ? error.message : 'Microphone input became unreadable.');
        void this.stop('error');
      }
    });
    if (registration.status === 'error') throw new Error(registration.message);
    await audio.AudioManager.setAudioSessionActivity(true);
    if (sessionId !== this.currentSession) { await recorder.stop(); return; }
    const result = await recorder.start();
    if (result.status === 'error') throw new Error(result.message);
    if (sessionId !== this.currentSession) { await recorder.stop(); return; }
    this.active = true;
    this.callbacks.onStatus('calibrating');
  }

  private async cleanup(finalStatus: MicrophoneStatus) {
    this.active = false;
    const recorder = this.recorder;
    this.recorder = null;
    if (recorder) {
      recorder.clearOnAudioReady();
      recorder.clearOnError();
      if (recorder.isRecording()) await recorder.stop();
    }
    this.subscriptions.forEach((item) => item.remove());
    this.subscriptions = [];
    if (this.module) {
      this.module.AudioManager.observeAudioInterruptions(false);
      await this.module.AudioManager.setAudioSessionActivity(false).catch(() => undefined);
    }
    this.signal.reset();
    this.detector.reset();
    this.callbacks.onStatus(finalStatus);
  }

  private isUnsupported(error: unknown) {
    const text = error instanceof Error ? error.message : String(error);
    return /native|module|development build|TurboModule/i.test(text);
  }
}
