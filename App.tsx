import { useEffect, useRef, useState } from "react";
import { StatusBar } from "expo-status-bar";
import {
  View,
  StyleSheet,
  TouchableWithoutFeedback,
  Platform,
  Modal,
  Text,
  Pressable,
  Alert,
} from "react-native";
import { Audio } from "expo-av";
import { Accelerometer } from "expo-sensors";
import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system/next";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as NavigationBar from "expo-navigation-bar";

const AUDIO_URI_KEY = "prank_audio_uri";
const SENSITIVITY_KEY = "prank_sensitivity";
const SECRET_TAPS = 5;
const SECRET_WINDOW = 2000;

// ─── Settings Modal ────────────────────────────────────────────────────────
function SettingsModal({
  visible,
  onClose,
  audioUri,
  setAudioUri,
  sensitivity,
  setSensitivity,
}: {
  visible: boolean;
  onClose: () => void;
  audioUri: string | null;
  setAudioUri: (uri: string) => void;
  sensitivity: number;
  setSensitivity: (v: number) => void;
}) {
  const [fileName, setFileName] = useState("No file selected");

  useEffect(() => {
    if (audioUri) {
      const parts = audioUri.split("/");
      setFileName(parts[parts.length - 1]);
    }
  }, [audioUri]);

  const pickAudio = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "audio/*",
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        const dest = new File(Paths.document, "prank_" + Date.now() + "_" + asset.name);
        const src = new File(asset.uri);
        src.copy(dest);
        setAudioUri(dest.uri);
        await AsyncStorage.setItem(AUDIO_URI_KEY, dest.uri);
        setFileName(asset.name);
      }
    } catch {
      Alert.alert("Error", "Could not load audio file.");
    }
  };

  const saveSens = async (v: number) => {
    setSensitivity(v);
    await AsyncStorage.setItem(SENSITIVITY_KEY, String(v));
  };

  const levels = [
    { label: "MAX", value: 0.08 },
    { label: "HIGH", value: 0.25 },
    { label: "MED", value: 0.5 },
    { label: "LOW", value: 0.9 },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={s.overlay}>
        <View style={s.box}>
          <Text style={s.title}>PRANK SETTINGS</Text>
          <Text style={s.subtitle}>tap screen {SECRET_TAPS}x fast to open</Text>

          <View style={s.hr} />

          <Text style={s.label}>AUDIO FILE</Text>
          <View style={s.row}>
            <Text style={s.fileName} numberOfLines={1} ellipsizeMode="middle">
              {fileName}
            </Text>
            <Pressable
              style={({ pressed }) => [s.btn, pressed && s.btnPressed]}
              onPress={pickAudio}
            >
              <Text style={s.btnText}>BROWSE</Text>
            </Pressable>
          </View>

          <View style={s.hr} />

          <Text style={s.label}>MOTION SENSITIVITY</Text>
          <View style={s.row}>
            {levels.map((lv) => (
              <Pressable
                key={lv.value}
                onPress={() => saveSens(lv.value)}
                style={[s.sensBtn, sensitivity === lv.value && s.sensBtnOn]}
              >
                <Text style={[s.sensTxt, sensitivity === lv.value && s.sensTxtOn]}>
                  {lv.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={s.hr} />

          <Text style={s.note}>
            {"• Black screen = phone looks OFF\n• Any touch or shake plays audio\n• Volume set to maximum\n• Tap " + SECRET_TAPS + "x fast = open settings"}
          </Text>

          <Pressable
            style={({ pressed }) => [s.closeBtn, pressed && s.closeBtnPressed]}
            onPress={onClose}
          >
            <Text style={s.closeBtnTxt}>CLOSE & ARM 💀</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

// ─── Main App ──────────────────────────────────────────────────────────────
export default function App() {
  const soundRef = useRef<Audio.Sound | null>(null);
  const isPlayingRef = useRef(false);
  const accelSubRef = useRef<any>(null);
  const settingsVisibleRef = useRef(false);
  const audioUriRef = useRef<string | null>(null);
  const sensitivityRef = useRef(0.25);
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [settingsVisible, setSettingsVisible] = useState(false);
  const [audioUri, setAudioUri] = useState<string | null>(null);
  const [sensitivity, setSensitivity] = useState(0.25);

  useEffect(() => { settingsVisibleRef.current = settingsVisible; }, [settingsVisible]);
  useEffect(() => { audioUriRef.current = audioUri; }, [audioUri]);
  useEffect(() => { sensitivityRef.current = sensitivity; }, [sensitivity]);

  // Hide status bar + navigation bar
  useEffect(() => {
    if (Platform.OS === "android") {
      NavigationBar.setVisibilityAsync("hidden");
      NavigationBar.setBehaviorAsync("overlay-swipe");
    }
    return () => {
      };
  }, []);

  // Re-hide nav bar when coming back from settings
  useEffect(() => {
    if (!settingsVisible && Platform.OS === "android") {
      NavigationBar.setVisibilityAsync("hidden");
      NavigationBar.setBehaviorAsync("overlay-swipe");
    }
  }, [settingsVisible]);

  // Load saved prefs
  useEffect(() => {
    (async () => {
      const uri = await AsyncStorage.getItem(AUDIO_URI_KEY);
      if (uri) { setAudioUri(uri); audioUriRef.current = uri; }
      const sens = await AsyncStorage.getItem(SENSITIVITY_KEY);
      if (sens) { const v = parseFloat(sens); setSensitivity(v); sensitivityRef.current = v; }
    })();
  }, []);

  // Audio mode
  useEffect(() => {
    Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      staysActiveInBackground: true,
      playsInSilentModeIOS: true,
      shouldDuckAndroid: false,
    });
  }, []);

  const playSoundInternal = () => {
    const uri = audioUriRef.current;
    if (!uri || isPlayingRef.current) return;
    isPlayingRef.current = true;
    if (soundRef.current) {
      soundRef.current.stopAsync().catch(() => {});
      soundRef.current.unloadAsync().catch(() => {});
      soundRef.current = null;
    }
    Audio.Sound.createAsync(
      { uri },
      { shouldPlay: true, volume: 1.0, isLooping: false }
    ).then(({ sound }) => {
      soundRef.current = sound;
      sound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) {
          isPlayingRef.current = false;
        }
      });
    }).catch(() => { isPlayingRef.current = false; });
  };

  const stopSoundInternal = async () => {
    isPlayingRef.current = false;
    if (soundRef.current) {
      await soundRef.current.stopAsync().catch(() => {});
      await soundRef.current.unloadAsync().catch(() => {});
      soundRef.current = null;
    }
  };

  // Accelerometer
  useEffect(() => {
    Accelerometer.setUpdateInterval(120);
    let lastX = 0, lastY = 0, lastZ = 0;
    let ready = false;
    const warmup = setTimeout(() => { ready = true; }, 1500);

    accelSubRef.current = Accelerometer.addListener(({ x, y, z }) => {
      if (!ready || settingsVisibleRef.current) {
        lastX = x; lastY = y; lastZ = z;
        return;
      }
      const delta = Math.abs(x - lastX) + Math.abs(y - lastY) + Math.abs(z - lastZ);
      lastX = x; lastY = y; lastZ = z;
      if (delta > sensitivityRef.current) playSoundInternal();
    });

    return () => {
      clearTimeout(warmup);
      accelSubRef.current?.remove();
    };
  }, []);

  const handleTap = async () => {
    if (settingsVisibleRef.current) return;

    tapCountRef.current += 1;

    if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    tapTimerRef.current = setTimeout(() => {
      tapCountRef.current = 0;
      tapTimerRef.current = null;
    }, SECRET_WINDOW);

    if (tapCountRef.current >= SECRET_TAPS) {
      tapCountRef.current = 0;
      if (tapTimerRef.current) { clearTimeout(tapTimerRef.current); tapTimerRef.current = null; }
      await stopSoundInternal();
      setSettingsVisible(true);
      return;
    }

    playSoundInternal();
  };

  return (
    <View style={s.root}>
      <StatusBar hidden={true} style="light" translucent backgroundColor="#000000" />
      <TouchableWithoutFeedback onPress={handleTap}>
        <View style={s.screen} />
      </TouchableWithoutFeedback>

      <SettingsModal
        visible={settingsVisible}
        onClose={() => setSettingsVisible(false)}
        audioUri={audioUri}
        setAudioUri={(uri) => { setAudioUri(uri); audioUriRef.current = uri; }}
        sensitivity={sensitivity}
        setSensitivity={(v) => { setSensitivity(v); sensitivityRef.current = v; }}
      />
    </View>
  );
}

// ─── Styles ────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  screen: { flex: 1, backgroundColor: "#000" },

  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.97)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  box: {
    backgroundColor: "#000",
    borderWidth: 1,
    borderColor: "#ff2200",
    borderRadius: 6,
    width: "100%",
    maxWidth: 400,
    padding: 22,
  },
  title: {
    color: "#ff2200",
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: 4,
    textAlign: "center",
    marginBottom: 4,
  },
  subtitle: {
    color: "#333",
    fontSize: 11,
    textAlign: "center",
    letterSpacing: 1,
  },
  hr: { height: 1, backgroundColor: "#111", marginVertical: 16 },
  label: {
    color: "#ff2200",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 3,
    marginBottom: 10,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  fileName: {
    flex: 1,
    color: "#555",
    fontSize: 12,
    fontFamily: Platform.OS === "ios" ? "Courier New" : "monospace",
  },
  btn: {
    backgroundColor: "#ff2200",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 3,
  },
  btnPressed: { backgroundColor: "#cc1a00" },
  btnText: { color: "#000", fontSize: 11, fontWeight: "900", letterSpacing: 2 },
  sensBtn: {
    flex: 1,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "#1a1a1a",
    borderRadius: 3,
    alignItems: "center",
  },
  sensBtnOn: { borderColor: "#ff2200", backgroundColor: "#0d0000" },
  sensTxt: { color: "#333", fontSize: 10, fontWeight: "700", letterSpacing: 1 },
  sensTxtOn: { color: "#ff2200" },
  note: {
    color: "#2a2a2a",
    fontSize: 11,
    lineHeight: 19,
    fontFamily: Platform.OS === "ios" ? "Courier New" : "monospace",
  },
  closeBtn: {
    marginTop: 18,
    backgroundColor: "#ff2200",
    paddingVertical: 14,
    alignItems: "center",
    borderRadius: 3,
  },
  closeBtnPressed: { backgroundColor: "#cc1a00" },
  closeBtnTxt: { color: "#000", fontWeight: "900", letterSpacing: 3, fontSize: 13 },
});



