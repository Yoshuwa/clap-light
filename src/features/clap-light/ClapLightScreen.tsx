import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Linking,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AudioCandidate, AudioCaptureService, AudioTelemetry } from '@/audio/AudioCaptureService';
import { EffectEngine } from '@/core/effectEngine';
import { normalizeStrength, strengthLabel } from '@/core/lightMapping';
import { LightFrame, MicrophoneStatus, Preferences } from '@/core/types';
import { clearPreferences, DEFAULT_PREFERENCES, loadPreferences, savePreferences } from '@/state/preferences';
import { useCaptureLifecycle } from '@/hooks/useCaptureLifecycle';
import { InputHistory } from '@/components/InputHistory';
import { LightStage } from '@/components/LightStage';
import { Badge, Button, ButtonText, Divider, HStack, Heading, Slider, SliderFilledTrack, SliderThumb, SliderTrack, Text, VStack } from '@/components/ui/primitives';

const now = () => globalThis.performance?.now?.() ?? Date.now();
const OFF_FRAME: LightFrame = { eventId: null, source: null, strength01: 0, peakBrightness01: 0, currentBrightness01: 0, phase: 'off', displayRgb: [0, 0, 0] };

type TuneState = { phase: 'idle' | 'soft' | 'loud' | 'done' | 'failed'; soft: number[]; loud: number[]; message?: string };
const EMPTY_TUNE: TuneState = { phase: 'idle', soft: [], loud: [] };

const statusCopy: Record<MicrophoneStatus, string> = {
  off: 'Microphone off', requesting: 'Waiting for microphone permission…', starting: 'Starting microphone…',
  calibrating: 'Measuring background sound', listening: 'Listening for claps', interrupted: 'Listening stopped',
  unsupported: 'Live input unavailable', error: 'Microphone error',
};

export function ClapLightScreen() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const isWide = width >= 900;
  const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [simulationStrength, setSimulationStrength] = useState(50);
  const [microphoneStatus, setMicrophoneStatus] = useState<MicrophoneStatus>('off');
  const [statusMessage, setStatusMessage] = useState<string>();
  const [history, setHistory] = useState<number[]>([]);
  const [telemetry, setTelemetry] = useState<AudioTelemetry>();
  const [frame, setFrame] = useState<LightFrame>(OFF_FRAME);
  const [lastEvent, setLastEvent] = useState<LightFrame | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [tune, setTune] = useState<TuneState>(EMPTY_TUNE);
  const [anchors, setAnchors] = useState({ soft: -30, loud: -6 });
  const eventId = useRef(0);
  const sessionId = useRef<number | null>(null);
  const [engine] = useState(() => new EffectEngine());

  const acceptStrength = useCallback((strength: number, source: 'simulation' | 'microphone', candidate?: AudioCandidate) => {
    const event = { id: ++eventId.current, source, strength01: strength, receivedAtMs: now(), ...(candidate ? { audioSessionId: candidate.sessionId, audioFrame: candidate.audioFrame, peakDbfs: candidate.peakDbfs, clipped: candidate.clipped } : {}) };
    const next = engine.trigger(event);
    setFrame(next);
    if (next.eventId === event.id) setLastEvent(next);
  }, [engine]);

  const handleCandidate = useCallback((candidate: AudioCandidate) => {
    if (candidate.sessionId !== sessionId.current) return;
    const activeTune = tune;
    if ((activeTune.phase === 'soft' || activeTune.phase === 'loud')) {
      if (candidate.clipped) { setTune((value) => ({ ...value, message: 'That clap clipped. Move farther away and try again.' })); return; }
      setTune((value) => {
        const key = value.phase;
        if (key !== 'soft' && key !== 'loud') return value;
        const samples = [...value[key], candidate.peakDbfs];
        if (samples.length < 3) return { ...value, [key]: samples, message: undefined };
        if (key === 'soft') return { ...value, soft: samples, phase: 'loud', message: 'Now clap loudly three times.' };
        const soft = median(value.soft);
        const loud = median(samples);
        if (loud - soft < 6) return { ...value, loud: samples, phase: 'failed', message: 'The soft and loud claps were too similar. Adjust your distance and retry.' };
        setAnchors({ soft, loud });
        return { ...value, loud: samples, phase: 'done', message: 'Clap range calibrated' };
      });
      return;
    }
    acceptStrength(normalizeStrength(candidate.peakDbfs, anchors.soft, anchors.loud), 'microphone', candidate);
  }, [acceptStrength, anchors, tune]);

  const [service] = useState(() => new AudioCaptureService({
    onStatus: () => undefined,
    onTelemetry: () => undefined,
    onCandidate: () => undefined,
  }));
  useCaptureLifecycle(service);

  useEffect(() => service.setCallbacks({
    onStatus: (status, message) => { setMicrophoneStatus(status); setStatusMessage(message); if (status === 'off' || status === 'interrupted' || status === 'error') { setHistory([]); sessionId.current = null; } },
    onTelemetry: (value) => { setTelemetry(value); setHistory((old) => [...old.slice(-49), value.level01]); },
    onCandidate: handleCandidate,
  }), [handleCandidate, service]);

  useEffect(() => { service.setSensitivity(preferences.sensitivity); }, [preferences.sensitivity, service]);
  useEffect(() => { engine.setReleaseMs(preferences.releaseMs); }, [engine, preferences.releaseMs]);
  useEffect(() => { engine.setMode(preferences.responseMode, now()); }, [engine, preferences.responseMode]);
  useEffect(() => {
    let mounted = true;
    let edited = false;
    const markEdited = () => { edited = true; };
    void loadPreferences().then((saved) => { if (mounted && !edited) setPreferences(saved); });
    const timer = setTimeout(markEdited, 250);
    return () => { mounted = false; clearTimeout(timer); };
  }, []);
  useEffect(() => { void savePreferences(preferences).catch(() => undefined); }, [preferences]);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReducedMotion);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (frame.phase === 'off' || frame.phase === 'hold') return;
    const timer = setInterval(() => setFrame(engine.sample(now())), reducedMotion ? 50 : 16);
    return () => clearInterval(timer);
  }, [engine, frame.phase, frame.eventId, reducedMotion]);

  const clearLight = useCallback(() => { setFrame(engine.clear()); setLastEvent(null); }, [engine]);
  const start = () => { clearLight(); setHistory([]); setAnchors({ soft: -30, loud: -6 }); setTune(EMPTY_TUNE); sessionId.current = service.start(); };
  const stop = () => { sessionId.current = null; setTune(EMPTY_TUNE); void service.stop('off'); clearLight(); setHistory([]); };
  const simulate = (strength = simulationStrength / 100) => acceptStrength(strength, 'simulation');
  const updatePreferences = (patch: Partial<Preferences>) => setPreferences((old) => ({ ...old, ...patch }));
  const changeMode = (mode: Preferences['responseMode']) => { engine.setMode(mode, now()); setFrame(engine.sample(now())); updatePreferences({ responseMode: mode }); };
  const reset = () => { stop(); setSimulationStrength(50); setPreferences(DEFAULT_PREFERENCES); setAnchors({ soft: -30, loud: -6 }); void clearPreferences(); };
  const isStarting = microphoneStatus === 'requesting' || microphoneStatus === 'starting';
  const isActive = microphoneStatus === 'calibrating' || microphoneStatus === 'listening';

  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 28 }]} keyboardShouldPersistTaps="handled">
      <HStack style={styles.header}>
        <View style={{ flex: 1 }}><Text style={styles.kicker}>CLAP LIGHT</Text><Heading style={styles.title}>Turn sound into light.</Heading><Text style={styles.subtitle}>A clap-controlled LED prototype, entirely on your device.</Text></View>
        <Badge tone={microphoneStatus === 'listening' ? 'live' : microphoneStatus === 'error' || microphoneStatus === 'unsupported' ? 'warning' : 'neutral'}>{statusCopy[microphoneStatus]}</Badge>
      </HStack>

      <View style={[styles.layout, isWide && styles.layoutWide]}>
        <VStack style={[styles.mainColumn, isWide && styles.mainColumnWide]}>
          <LightStage frame={frame} lastEvent={lastEvent} onClear={clearLight} reducedMotion={reducedMotion} />
          <Section eyebrow="MANUAL INPUT" title="Simulate a clap">
            <HStack style={styles.presetRow}>
              {([{ label: 'Soft', value: 0 }, { label: 'Medium', value: 0.5 }, { label: 'Loud', value: 1 }] as const).map((preset) => <Button key={preset.label} variant="outline" style={{ flex: 1 }} testID={`preset-${preset.label.toLowerCase()}`} accessibilityLabel={`Simulate ${preset.label} clap`} onPress={() => { setSimulationStrength(preset.value * 100); simulate(preset.value); }}><ButtonText style={styles.lightButtonText}>{preset.label}</ButtonText></Button>)}
            </HStack>
            <LabelRow label="Clap strength" value={`${Math.round(simulationStrength)}% · ${strengthLabel(simulationStrength / 100)}`} />
            <Slider testID="simulation-strength" value={simulationStrength} minValue={0} maxValue={100} step={1} onChange={setSimulationStrength} accessibilityLabel="Clap strength"><SliderTrack><SliderFilledTrack /></SliderTrack><SliderThumb /></Slider>
            <Button testID="simulate-clap" onPress={() => simulate()} accessibilityLabel={`Simulate clap at ${Math.round(simulationStrength)} percent strength`}><ButtonText>Simulate clap</ButtonText></Button>
          </Section>
        </VStack>

        <VStack style={[styles.sideColumn, isWide && styles.sideColumnWide]}>
          <Section eyebrow="MICROPHONE" title="Listen for claps">
            <Text style={styles.privacy}>Sound is processed on your device. Audio is not saved or uploaded.</Text>
            {isStarting ? <Button variant="outline" testID="cancel-microphone" onPress={() => { sessionId.current = null; void service.cancel(); }}><ButtonText style={styles.lightButtonText}>Cancel</ButtonText></Button> : isActive ? <Button variant="danger" testID="stop-microphone" onPress={stop}><ButtonText style={styles.lightButtonText}>Stop microphone</ButtonText></Button> : <Button testID="start-microphone" onPress={start}><ButtonText>Start microphone</ButtonText></Button>}
            {statusMessage && <Text style={styles.warning}>{statusMessage}</Text>}
            {microphoneStatus === 'unsupported' && <Text style={styles.helper}>Simulated claps still work. Install the development build to use live input.</Text>}
            {statusMessage?.includes('settings') && <Button variant="ghost" onPress={() => Linking.openSettings()}><ButtonText style={styles.lightButtonText}>Open app settings</ButtonText></Button>}
            {microphoneStatus === 'calibrating' && <Text style={styles.helper}>Measuring background sound. Stay quiet for a moment. {Math.round((telemetry?.calibrationProgress ?? 0) * 100)}%</Text>}
            <InputHistory values={history} active={isActive} />
            {isActive && <Button variant="ghost" onPress={() => { setTune(EMPTY_TUNE); service.recalibrate(); }}><ButtonText style={styles.lightButtonText}>Recalibrate background</ButtonText></Button>}
          </Section>

          <Section eyebrow="RESPONSE" title="After each clap">
            <HStack style={styles.segment}>
              {(['fade', 'hold'] as const).map((mode) => <Button key={mode} variant={preferences.responseMode === mode ? 'solid' : 'ghost'} style={{ flex: 1 }} testID={`mode-${mode}`} accessibilityRole="button" accessibilityState={{ selected: preferences.responseMode === mode }} onPress={() => changeMode(mode)}><ButtonText style={preferences.responseMode === mode ? undefined : styles.lightButtonText}>{mode === 'fade' ? 'Fade out' : 'Hold'}</ButtonText></Button>)}
            </HStack>
            <LabelRow label="Fade time" value={`${(preferences.releaseMs / 1000).toFixed(1)} s`} />
            <Slider value={preferences.releaseMs} minValue={200} maxValue={2000} step={100} onChange={(value: number) => updatePreferences({ releaseMs: value })} accessibilityLabel="Fade time"><SliderTrack><SliderFilledTrack /></SliderTrack><SliderThumb /></Slider>
            <LabelRow label="Sensitivity" value={`${preferences.sensitivity}%`} />
            <Slider value={preferences.sensitivity} minValue={0} maxValue={100} step={1} onChange={(value: number) => updatePreferences({ sensitivity: value })} accessibilityLabel="Microphone sensitivity"><SliderTrack><SliderFilledTrack /></SliderTrack><SliderThumb /></Slider>
          </Section>

          <Section eyebrow="TUNING" title="Tune clap range">
            {tune.phase === 'idle' ? <><Text style={styles.helper}>Optional. Stay at the distance where you plan to use the app.</Text><Button variant="outline" disabled={microphoneStatus !== 'listening'} onPress={() => setTune({ phase: 'soft', soft: [], loud: [], message: 'Clap softly three times.' })}><ButtonText style={styles.lightButtonText}>Tune clap range</ButtonText></Button></> : <CalibrationStatus tune={tune} onCancel={() => setTune(EMPTY_TUNE)} onRetry={() => setTune({ phase: 'soft', soft: [], loud: [], message: 'Clap softly three times.' })} />}
          </Section>

          <Button variant="ghost" onPress={() => setShowDetails((value) => !value)} accessibilityState={{ expanded: showDetails }}><ButtonText style={styles.lightButtonText}>{showDetails ? 'Hide diagnostics' : 'Show diagnostics & settings'}</ButtonText></Button>
          {showDetails && <Section eyebrow="DIAGNOSTICS" title="Session details"><DiagnosticRow label="Input RMS" value={telemetry ? `${telemetry.rmsDbfs.toFixed(1)} dBFS` : '—'} /><DiagnosticRow label="Input peak" value={telemetry ? `${telemetry.peakDbfs.toFixed(1)} dBFS` : '—'} /><DiagnosticRow label="Noise floor" value={telemetry ? `${telemetry.noiseFloorDb.toFixed(1)} dBFS` : '—'} /><DiagnosticRow label="Threshold" value={telemetry ? `${telemetry.thresholdDb.toFixed(1)} dBFS` : '—'} /><Divider /><Button variant="danger" testID="reset-settings" onPress={reset}><ButtonText style={styles.lightButtonText}>Reset settings</ButtonText></Button></Section>}
        </VStack>
      </View>
      <HStack style={styles.legend}><Legend color="#FF8A24" label="Soft · 20%" /><Legend color="#FF5A18" label="Medium · 55%" /><Legend color="#FF0000" label="Loud · 100%" /></HStack>
    </ScrollView>
  );
}

function Section({ eyebrow, title, children }: React.PropsWithChildren<{ eyebrow: string; title: string }>) { return <VStack style={styles.section}><Text style={styles.kicker}>{eyebrow}</Text><Heading style={styles.sectionTitle}>{title}</Heading>{children}</VStack>; }
function LabelRow({ label, value }: { label: string; value: string }) { return <HStack style={styles.labelRow}><Text style={styles.controlLabel}>{label}</Text><Text style={styles.controlValue}>{value}</Text></HStack>; }
function DiagnosticRow({ label, value }: { label: string; value: string }) { return <HStack style={styles.labelRow}><Text style={styles.helper}>{label}</Text><Text style={styles.controlValue}>{value}</Text></HStack>; }
function Legend({ color, label }: { color: string; label: string }) { return <HStack style={{ gap: 7 }}><View style={[styles.legendDot, { backgroundColor: color }]} /><Text style={styles.helper}>{label}</Text></HStack>; }
function CalibrationStatus({ tune, onCancel, onRetry }: { tune: TuneState; onCancel(): void; onRetry(): void }) {
  const count = tune.phase === 'soft' ? tune.soft.length : tune.phase === 'loud' ? tune.loud.length : 3;
  return <VStack style={{ gap: 12 }}><Text style={tune.phase === 'failed' ? styles.warning : styles.helper}>{tune.message}</Text>{(tune.phase === 'soft' || tune.phase === 'loud') && <Text style={styles.controlValue}>{tune.phase === 'soft' ? 'Soft' : 'Loud'} claps: {count} / 3</Text>}<HStack style={{ gap: 10 }}>{tune.phase === 'failed' && <Button variant="outline" style={{ flex: 1 }} onPress={onRetry}><ButtonText style={styles.lightButtonText}>Retry</ButtonText></Button>}<Button variant="ghost" style={{ flex: 1 }} onPress={onCancel}><ButtonText style={styles.lightButtonText}>{tune.phase === 'done' ? 'Done' : 'Cancel'}</ButtonText></Button></HStack></VStack>;
}
function median(values: number[]) { const sorted = [...values].sort((a, b) => a - b); return sorted[Math.floor(sorted.length / 2)] ?? 0; }

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#101114' }, content: { width: '100%', maxWidth: 1240, alignSelf: 'center', paddingHorizontal: 18, gap: 20 },
  header: { justifyContent: 'space-between', gap: 16, alignItems: 'flex-start', paddingHorizontal: 4 }, kicker: { color: '#FF9B49', fontSize: 11, fontWeight: '900', letterSpacing: 1.7 },
  title: { fontSize: 34, lineHeight: 40, marginTop: 4 }, subtitle: { color: '#AEB4BF', marginTop: 5, lineHeight: 23 }, layout: { gap: 16 }, layoutWide: { flexDirection: 'row', alignItems: 'flex-start' },
  mainColumn: { gap: 16 }, mainColumnWide: { flex: 2 }, sideColumn: { gap: 16 }, sideColumnWide: { flex: 1, minWidth: 330 },
  section: { backgroundColor: '#191B20', borderRadius: 20, borderWidth: 1, borderColor: '#30343C', padding: 18, gap: 14 }, sectionTitle: { fontSize: 21 },
  privacy: { color: '#C5CAD2', fontSize: 14, lineHeight: 20 }, helper: { color: '#9DA4AF', fontSize: 14, lineHeight: 20 }, warning: { color: '#FFBE70', fontSize: 14, lineHeight: 20 },
  presetRow: { gap: 9 }, lightButtonText: { color: '#F5F5F7' }, labelRow: { justifyContent: 'space-between', gap: 12 }, controlLabel: { fontWeight: '700' }, controlValue: { color: '#FFB16C', fontWeight: '800', fontVariant: ['tabular-nums'] },
  segment: { backgroundColor: '#121318', padding: 4, borderRadius: 16, gap: 4 }, legend: { flexWrap: 'wrap', gap: 18, justifyContent: 'center', paddingVertical: 4 }, legendDot: { width: 10, height: 10, borderRadius: 5 },
});
