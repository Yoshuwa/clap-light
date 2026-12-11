import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  PressableProps,
  StyleProp,
  StyleSheet,
  Text as RNText,
  TextProps,
  View,
  ViewProps,
  ViewStyle,
} from 'react-native';
import { createButton } from '@gluestack-ui/core/button/creator';
import { createSlider } from '@gluestack-ui/core/slider/creator';

const GluestackButton: any = createButton({
  Root: Pressable,
  Text: RNText,
  Group: View,
  Spinner: ActivityIndicator,
  Icon: View,
});

export const Box = View;
export const HStack = ({ style, ...props }: ViewProps) => <View style={[styles.row, style]} {...props} />;
export const VStack = ({ style, ...props }: ViewProps) => <View style={[styles.column, style]} {...props} />;
export const Text = ({ style, ...props }: TextProps) => <RNText style={[styles.text, style]} {...props} />;
export const Heading = ({ style, ...props }: TextProps) => <RNText style={[styles.heading, style]} {...props} />;

type ButtonVariant = 'solid' | 'outline' | 'ghost' | 'danger';
type ButtonProps = Omit<PressableProps, 'style'> & {
  variant?: ButtonVariant;
  style?: StyleProp<ViewStyle>;
};

export function Button({ variant = 'solid', style, ...props }: ButtonProps) {
  return <GluestackButton {...props} style={[styles.button, styles[`button_${variant}`], style]} />;
}
export function ButtonText(props: TextProps) { return <GluestackButton.Text {...props} style={[styles.buttonText, props.style]} />; }

const SliderBase: any = createSlider({ Root: View, ThumbInteraction: View, Thumb: View, Track: View, FilledTrack: View });
export const Slider = (props: React.ComponentProps<typeof SliderBase>) => <SliderBase {...props} style={[styles.slider, props.style]} />;
export const SliderTrack = (props: React.ComponentProps<typeof SliderBase.Track>) => <SliderBase.Track {...props} style={[styles.sliderTrack, props.style]} />;
export const SliderFilledTrack = (props: React.ComponentProps<typeof SliderBase.FilledTrack>) => <SliderBase.FilledTrack {...props} style={[styles.sliderFill, props.style]} />;
export const SliderThumb = (props: React.ComponentProps<typeof SliderBase.Thumb>) => <SliderBase.Thumb {...props} style={[styles.sliderThumb, props.style]} />;

export function Badge({ children, tone = 'neutral' }: React.PropsWithChildren<{ tone?: 'neutral' | 'live' | 'warning' }>) {
  return <View style={[styles.badge, tone === 'live' && styles.badgeLive, tone === 'warning' && styles.badgeWarning]}><RNText style={styles.badgeText}>{children}</RNText></View>;
}
export const Divider = (props: ViewProps) => <View {...props} style={[styles.divider, props.style]} />;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  column: { flexDirection: 'column' },
  text: { color: '#F5F5F7', fontSize: 16 },
  heading: { color: '#F5F5F7', fontWeight: '800', fontSize: 24, letterSpacing: -0.6 },
  button: { minHeight: 48, paddingHorizontal: 18, borderRadius: 14, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', borderWidth: 1 },
  button_solid: { backgroundColor: '#FF8A24', borderColor: '#FF8A24' },
  button_outline: { backgroundColor: '#22252B', borderColor: '#454A54' },
  button_ghost: { backgroundColor: 'transparent', borderColor: '#383C45' },
  button_danger: { backgroundColor: '#3A2020', borderColor: '#7A3737' },
  buttonText: { color: '#121316', fontSize: 15, fontWeight: '800' },
  slider: { height: 48, justifyContent: 'center' },
  sliderTrack: { height: 8, borderRadius: 4, backgroundColor: '#343841' },
  sliderFill: { height: 8, borderRadius: 4, backgroundColor: '#FF8A24' },
  sliderThumb: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFF7EF', borderColor: '#FF8A24', borderWidth: 3 },
  badge: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 99, backgroundColor: '#2A2D34', borderWidth: 1, borderColor: '#434750' },
  badgeLive: { backgroundColor: '#263A2C', borderColor: '#3B6B48' },
  badgeWarning: { backgroundColor: '#45351F', borderColor: '#8B652C' },
  badgeText: { color: '#E7E9ED', fontSize: 12, fontWeight: '700' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: '#383C45', width: '100%' },
});
