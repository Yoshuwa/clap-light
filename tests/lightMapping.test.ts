import { displayRgb, normalizeStrength, peakBrightness } from '@/core/lightMapping';

describe('light mapping', () => {
  test.each([[0, 0.2], [0.5, 0.55], [1, 1]])('maps strength %s to exact brightness %s', (strength, expected) => {
    expect(peakBrightness(strength)).toBeCloseTo(expected);
  });

  test('keeps blue at zero and luminance nondecreasing', () => {
    let previous = 0;
    for (let index = 0; index <= 100; index += 1) {
      const rgb = displayRgb(index / 100, peakBrightness(index / 100));
      expect(rgb[2]).toBe(0);
      const linear = rgb.map((value) => {
        const channel = value / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      });
      const luminance = 0.2126 * linear[0] + 0.7152 * linear[1];
      expect(luminance + 0.004).toBeGreaterThanOrEqual(previous);
      previous = luminance;
    }
  });

  test('normalization clamps and falls back from invalid anchors', () => {
    expect(normalizeStrength(-30)).toBe(0);
    expect(normalizeStrength(-18)).toBe(0.5);
    expect(normalizeStrength(-6)).toBe(1);
    expect(normalizeStrength(-18, 0, 0)).toBe(0.5);
  });
});
