import { StyleSheet, View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';
import { Text, VStack } from './ui/primitives';

export function InputHistory({ values, active }: { values: number[]; active: boolean }) {
  const samples = values.length ? values : Array.from({ length: 40 }, () => 0);
  const points = samples.map((value, index) => `${(index / Math.max(1, samples.length - 1)) * 300},${58 - value * 52}`).join(' ');
  return <VStack style={styles.wrap}><Text style={styles.label}>Sound input</Text><View accessibilityLabel={active ? 'Recent live microphone input history' : 'Sound input idle'} style={styles.chart}><Svg width="100%" height="64" viewBox="0 0 300 64" preserveAspectRatio="none"><Polyline points={points} fill="none" stroke={active ? '#FF8A24' : '#555A64'} strokeWidth="3" /></Svg></View></VStack>;
}

const styles = StyleSheet.create({ wrap: { gap: 8 }, label: { fontSize: 14, color: '#B9BEC8', fontWeight: '700' }, chart: { height: 64, backgroundColor: '#121318', borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: '#30343C' } });
