import { AtkinsonHyperlegible_400Regular } from "@expo-google-fonts/atkinson-hyperlegible/400Regular";
import { AtkinsonHyperlegible_700Bold } from "@expo-google-fonts/atkinson-hyperlegible/700Bold";
import { Baloo2_700Bold } from "@expo-google-fonts/baloo-2/700Bold";
import { Baloo2_800ExtraBold } from "@expo-google-fonts/baloo-2/800ExtraBold";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { CelebrateProvider } from "./src/components/Celebrate";
import { LangToggle } from "./src/components/LangToggle";
import { Logo } from "./src/components/Logo";
import { tr } from "./src/i18n";
import { onReminderTap, syncReminder } from "./src/native";
import { Onboarding } from "./src/screens/Onboarding";
import { ParentScreen } from "./src/screens/Parent";
import { QuickAdd } from "./src/screens/QuickAdd";
import { TodayScreen } from "./src/screens/Today";
import { WeekScreen } from "./src/screens/Week";
import { StoreProvider, useStore } from "./src/store";
import { C, F } from "./src/theme";

type Tab = "today" | "week" | "parent";

export default function App() {
  const [fontsLoaded] = useFonts({
    Baloo2_700Bold,
    Baloo2_800ExtraBold,
    AtkinsonHyperlegible_400Regular,
    AtkinsonHyperlegible_700Bold,
  });
  if (!fontsLoaded) return <View style={{ flex: 1, backgroundColor: C.paper }} />;
  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <StoreProvider>
        <CelebrateProvider>
          <Shell />
        </CelebrateProvider>
      </StoreProvider>
    </SafeAreaProvider>
  );
}

function Shell() {
  const { state } = useStore();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>("today");
  const [unlocked, setUnlocked] = useState(false);
  const scroll = useRef<ScrollViewInstance>(null);
  const [quick, setQuick] = useState(false);

  // Tapping the daily reminder opens "Lisa e-päevikust" on Täna.
  useEffect(
    () =>
      onReminderTap(() => {
        setTab("today");
        setUnlocked(false);
        setQuick(true);
      }),
    [],
  );
  // Keep the scheduled reminder in step with the setting.
  const rem = state.reminder;
  useEffect(() => {
    if (state.setupDone && rem) syncReminder(rem.on, rem.hour);
  }, [state.setupDone, rem?.on, rem?.hour]);

  // Leaving the parent tab always locks it again.
  const go = (t: Tab) => {
    if (t !== "parent") setUnlocked(false);
    setTab(t);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  useEffect(() => {
    if (!state.setupDone) {
      setTab("today");
      setUnlocked(false);
    }
  }, [state.setupDone]);

  const body = !state.setupDone ? (
    <Onboarding />
  ) : tab === "today" ? (
    <TodayScreen onAdd={() => setQuick(true)} />
  ) : tab === "week" ? (
    <WeekScreen />
  ) : (
    <ParentScreen unlocked={unlocked} setUnlocked={setUnlocked} />
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          ref={scroll}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingTop: insets.top + 8,
            paddingBottom: 32,
            paddingHorizontal: 16,
            maxWidth: 560,
            width: "100%",
            alignSelf: "center",
          }}
        >
          {state.setupDone ? (
            <View style={st.brand}>
              <Logo width={96} />
              <Text style={st.kid} numberOfLines={2}>
                {state.child.name}
                {state.child.grade ? `, ${state.child.grade}` : ""}
              </Text>
              <LangToggle />
            </View>
          ) : (
            <View style={{ alignItems: "flex-end" }}>
              <LangToggle />
            </View>
          )}
          {body}
        </ScrollView>
      </KeyboardAvoidingView>
      {state.setupDone ? <QuickAdd open={quick} onClose={() => setQuick(false)} /> : null}
      {state.setupDone ? (
        <View style={[st.tabs, { paddingBottom: Math.max(insets.bottom, 8) }]} accessibilityRole="tablist">
          <TabBtn label={tr("Täna", "Today")} on={tab === "today"} onPress={() => go("today")} icon={(c) => (
            <Svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
              <Circle cx={12} cy={12} r={9} />
              <Path d="M8 12.5l3 3 5-6" />
            </Svg>
          )} />
          <TabBtn label={tr("Nädal", "Week")} on={tab === "week"} onPress={() => go("week")} icon={(c) => (
            <Svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={2.2} strokeLinecap="round">
              <Rect x={3} y={5} width={18} height={16} rx={3} />
              <Path d="M3 10h18M8 3v4M16 3v4" />
            </Svg>
          )} />
          <TabBtn label={tr("Lapsevanem", "Parent")} on={tab === "parent"} onPress={() => go("parent")} icon={(c) => (
            // A gear: settings look the same in every language.
            <Svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
              <Circle cx={12} cy={12} r={3} />
              <Path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </Svg>
          )} />
        </View>
      ) : null}
    </View>
  );
}

function TabBtn({ label, on, onPress, icon }: { label: string; on: boolean; onPress: () => void; icon: (c: string) => React.ReactNode }) {
  const c = on ? C.lakeInk : C.muted;
  return (
    <Pressable accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={onPress} style={st.tab}>
      {icon(c)}
      <Text style={{ color: c, fontFamily: F.bodyBold, fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  brand: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  kid: { fontFamily: F.bodyBold, color: C.muted, fontSize: 15, flex: 1, marginHorizontal: 10, textAlign: "right" },
  tabs: {
    flexDirection: "row",
    backgroundColor: C.card,
    borderTopWidth: 1,
    borderTopColor: C.line,
    paddingTop: 8,
  },
  tab: { flex: 1, alignItems: "center", gap: 2, paddingVertical: 4, minHeight: 52 },
});
