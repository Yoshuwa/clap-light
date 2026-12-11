import { DEFAULT_PREFERENCES, parsePreferences } from '@/state/preferences';

describe('preference validation', () => {
  test('accepts the versioned schema', () => {
    expect(parsePreferences(JSON.stringify({ schemaVersion: 1, sensitivity: 40, releaseMs: 900, responseMode: 'hold' }))).toEqual({ schemaVersion: 1, sensitivity: 40, releaseMs: 900, responseMode: 'hold' });
  });
  test.each(['bad json', '{}', '{"schemaVersion":1,"sensitivity":101,"releaseMs":700,"responseMode":"fade"}'])('falls back for corrupt or invalid values', (raw) => {
    expect(parsePreferences(raw)).toEqual(DEFAULT_PREFERENCES);
  });
});
