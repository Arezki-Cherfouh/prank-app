# 💀 Prank

A React Native / Expo prank app that disguises itself as a black, off-looking screen — then blasts a custom audio file when someone touches or shakes the phone.

## Features

- **Black screen camouflage** — looks like the phone is off
- **Touch trigger** — any tap plays the prank audio
- **Shake trigger** — accelerometer detects motion and fires the sound
- **Adjustable sensitivity** — MAX / HIGH / MED / LOW motion thresholds
- **Custom audio** — pick any file from your device
- **Hidden settings** — tap the screen 5 times fast to open the config panel
- **Persistent config** — audio file and sensitivity saved across sessions

## Setup

```bash
npm install
npx expo start
```

Requires `expo-av`, `expo-sensors`, `expo-document-picker`, `expo-file-system`, `@react-native-async-storage/async-storage`, and `expo-navigation-bar`.

## Usage

1. Open settings (5 rapid taps), pick an audio file, set sensitivity.
2. Hit **CLOSE & ARM** — the screen goes black.
3. Hand the phone to your victim. 💀