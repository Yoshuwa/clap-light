# Clap Light

Clap Light turns a clap into a pulse on a virtual LED strip. Softer claps glow orange at lower brightness. Stronger claps push the strip toward red at higher brightness. The manual simulator lets you try the full range without microphone access.

Built with React Native, TypeScript, Expo development builds, and gluestack-ui.

<img src="assets/clap-light-preview.png" alt="Clap Light on Android showing a red virtual LED strip at 100 percent after a simulated loud clap" width="300" />

## How it works

The microphone path processes short PCM buffers on-device, measures background noise, and looks for brief peaks above that baseline. Guided calibration maps three soft and three loud claps to a personal response range. Only derived measurements reach the interface, and the app never saves or uploads audio.

Manual and microphone events share the same effect engine. Its elapsed-time animation controls the onset, peak, and fade, or holds the last response in place. Rapid claps are combined to avoid restarting the strip repeatedly.

## Stack and resolved versions

| Area | Version / choice |
| --- | --- |
| Expo | SDK 58.1 (`expo ~58.1.2`) |
| React Native / React | 0.88.2 / 19.3.0 |
| UI | gluestack core 3.0 with generated local wrappers |
| Styling track | NativeWind 4.1.23 + Tailwind CSS 3.4.17 |
| Native audio | `react-native-audio-api` 1.0.2, callback-only |
| Graphics / animation | `react-native-svg` 15.16; elapsed-time effect engine |
| Tests | Jest 30, `jest-expo` 58, React Native Testing Library 14 |

The gluestack v3 CLI line is pinned because the product specification explicitly requires the NativeWind v4/Tailwind v3 track. Current gluestack v5 defaults to a different styling generation.

## Project layout

- `src/app/`: Expo Router routes and root providers.
- `src/features/clap-light/`: responsive feature screen and application state.
- `src/components/`: strip, meter, and local gluestack components.
- `src/audio/`: serialized native recorder ownership and guarded module loading.
- `src/core/`: deterministic signal windows, transient detector, normalization, mapping, and effect timeline.
- `src/state/`: validated versioned preferences.
- `tests/`: pure deterministic unit tests.
- `.maestro/`: native simulation smoke flow.

## Install and verify

Node 22.13 or newer is required by Expo SDK 58.

```bash
npm ci
npm run lint
npm run typecheck
npm test
npx expo-doctor
```

## Development build

Real microphone input is unavailable in Expo Go. Build and install a development client containing `react-native-audio-api`:

```bash
# Android on Windows/macOS/Linux; Android Studio SDK and a device/emulator required
npx expo run:android --device

# iOS requires macOS, Xcode and an appropriate simulator/device signing setup
npx expo run:ios --device

# After the native build is installed
npm start
```

Changing a native dependency or `app.json` requires rebuilding the development client. The audio config plugin requests only `RECORD_AUDIO`, disables background audio/foreground services/FFmpeg, and supplies the iOS microphone-use message.

On Windows, keep the checkout path short when compiling `react-native-audio-api`. Ninja can exceed its path limit in a deeply nested directory. After prebuild, Gradle accepts `-PreactNativeArchitectures=x86_64` for an x86_64 emulator or `-PreactNativeArchitectures=arm64-v8a` for an arm64 device.

## Use

Manual Soft, Medium, and Loud produce exact peaks of 20%, 55%, and 100%. The slider sets the next simulation without triggering it. Fade out uses a 25 ms attack, 75 ms peak, and selected quadratic release; Hold retains the latest response. The 400 ms visual coalescing rule prevents rapid black/red restarts.

For microphone use, tap **Start microphone**, grant access, and stay quiet during the short baseline measurement. Sensitivity changes the detection margin only. **Recalibrate background** repeats the baseline. **Tune clap range** collects three soft and three loud, non-clipped claps and requires at least 6 dB of separation.

If permission is denied, use the app-settings action and start again. Backgrounding, interruption, route change, Stop, or navigation cleanup retires the session; capture never restarts silently. PCM is processed synchronously, discarded after feature extraction, and is never saved, logged, uploaded, or placed in React state.

## Detector limitations

This is a relative clap-like transient detector, not a sound-level meter or classifier. Snaps, knocks, speech consonants, and percussion can trigger it. Microphone gain, distance, device processing, and room acoustics affect strength. Defaults are engineering starting points that require real-device tuning.

## E2E

With Maestro installed and a development build running:

```bash
npm run test:e2e
```

The flow covers launch, the three exact manual peaks, Clear, and Hold. Permission denial and real PCM must be checked on physical devices.

## Verification record

- Lint, TypeScript, and 19 Jest tests passed.
- Android debug development clients compiled for arm64 and x86_64. On the Android API 35 x86_64 emulator, all three manual presets reported the expected peaks and Clear reset the display.
- Physical-device microphone behavior and iOS builds still need verification.
