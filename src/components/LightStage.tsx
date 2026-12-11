import { StyleSheet, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { Button, ButtonText, HStack, Heading, Text, VStack } from './ui/primitives';
import { LightFrame } from '@/core/types';
import { strengthLabel } from '@/core/lightMapping';

export function LightStage({ frame, lastEvent, onClear, reducedMotion }: { frame: LightFrame; lastEvent: LightFrame | null; onClear(): void; reducedMotion: boolean }) {
  const [r, g, b] = frame.displayRgb;
  const color = `rgb(${r},${g},${b})`;
  const glowOpacity = reducedMotion ? 0.2 : Math.min(0.75, frame.currentBrightness01 * 0.75);
  return (
    <VStack style={styles.card}>
      <HStack style={styles.cardHeader}>
        <View><Text style={styles.eyebrow}>VIRTUAL STRIP</Text><Heading>Light response</Heading></View>
        <Text style={styles.brightness}>{Math.round(frame.currentBrightness01 * 100)}%</Text>
      </HStack>
      <View accessible accessibilityLabel={`Virtual LED strip, ${Math.round(frame.currentBrightness01 * 100)} percent brightness`} style={styles.stage}>
        <Svg width="100%" height="150" viewBox="0 0 700 150">
          <Line x1="55" x2="645" y1="75" y2="75" stroke="#343840" strokeWidth="38" strokeLinecap="round" />
          {frame.currentBrightness01 > 0 && <>
            <Line x1="55" x2="645" y1="75" y2="75" stroke={color} strokeOpacity={glowOpacity * 0.22} strokeWidth="78" strokeLinecap="round" />
            <Line x1="55" x2="645" y1="75" y2="75" stroke={color} strokeOpacity={glowOpacity} strokeWidth="38" strokeLinecap="round" />
            <Line x1="55" x2="645" y1="75" y2="75" stroke={color} strokeWidth="15" strokeLinecap="round" />
          </>}
        </Svg>
      </View>
      <HStack style={styles.resultRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.muted}>Latest event</Text>
          <Text style={styles.result}>{lastEvent ? `${lastEvent.source === 'simulation' ? 'Simulated' : 'Microphone'} clap · ${strengthLabel(lastEvent.strength01)}` : 'No clap yet'}</Text>
          <Text style={styles.muted}>{lastEvent ? `Last clap peak: ${Math.round(lastEvent.peakBrightness01 * 100)}%` : 'Try a simulated clap or start your microphone.'}</Text>
        </View>
        <Button variant="outline" onPress={onClear} accessibilityLabel="Clear light" testID="clear-light"><ButtonText style={styles.lightButtonText}>Clear light</ButtonText></Button>
      </HStack>
    </VStack>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#191B20', borderRadius: 22, borderWidth: 1, borderColor: '#30343C', padding: 20, gap: 18 },
  cardHeader: { justifyContent: 'space-between', alignItems: 'flex-start' },
  eyebrow: { color: '#FF9B49', fontSize: 12, fontWeight: '800', letterSpacing: 1.5, marginBottom: 5 },
  brightness: { fontSize: 34, fontWeight: '800', color: '#FFB16C', fontVariant: ['tabular-nums'] },
  stage: { minHeight: 160, justifyContent: 'center', backgroundColor: '#111216', borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: '#282B32' },
  resultRow: { gap: 12, alignItems: 'center' },
  result: { fontWeight: '800', marginVertical: 4 },
  muted: { color: '#A9AFBA', fontSize: 14 },
  lightButtonText: { color: '#F5F5F7' },
});
