export const clamp = (value: number, min = 0, max = 1) =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;

export function peakBrightness(strength01: number): number {
  const strength = clamp(strength01);
  return strength <= 0.5
    ? 0.2 + 0.7 * strength
    : 0.55 + 0.9 * (strength - 0.5);
}

const toLinear = (channel: number) =>
  channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
const toSrgb = (channel: number) =>
  channel <= 0.0031308 ? 12.92 * channel : 1.055 * channel ** (1 / 2.4) - 0.055;

export function displayRgb(
  strength01: number,
  currentBrightness01: number,
): readonly [number, number, number] {
  const strength = clamp(strength01);
  const brightness = clamp(currentBrightness01);
  if (brightness === 0) return [0, 0, 0];
  const hueSrgb = [1, (138 / 255) * (1 - strength), 0];
  const baseLinear = hueSrgb.map(toLinear);
  const baseY = 0.2126 * baseLinear[0] + 0.7152 * baseLinear[1];
  const scale = (0.2126 * brightness) / baseY;
  return baseLinear.map((channel) =>
    Math.round(255 * toSrgb(clamp(channel * scale))),
  ) as unknown as readonly [number, number, number];
}

export const strengthLabel = (strength: number) =>
  strength < 1 / 3 ? 'Soft' : strength < 2 / 3 ? 'Medium' : 'Loud';

export const normalizeStrength = (peakDbfs: number, soft = -30, loud = -6) => {
  if (!Number.isFinite(peakDbfs) || !Number.isFinite(soft) || !Number.isFinite(loud) || loud - soft < 1) {
    soft = -30;
    loud = -6;
  }
  return clamp((peakDbfs - soft) / (loud - soft));
};
