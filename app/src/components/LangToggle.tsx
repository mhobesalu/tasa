import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { getLang, type Lang } from "../i18n";
import { useStore } from "../store";
import { C, F } from "../theme";

// The language switch: always visible at the top of the app (no PIN), with flags,
// so someone who can't read the current language can still find it.
const OPTS: { lang: Lang; flag: string; code: string; name: string }[] = [
  { lang: "et", flag: "🇪🇪", code: "EE", name: "Eesti keel" },
  { lang: "en", flag: "🇬🇧", code: "EN", name: "English" },
];

export function LangToggle() {
  const { setLang } = useStore();
  const cur = getLang();
  return (
    <View style={st.wrap} accessibilityRole="radiogroup" accessibilityLabel="Keel / Language">
      {OPTS.map((o) => {
        const on = o.lang === cur;
        return (
          <Pressable
            key={o.lang}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={o.name}
            onPress={() => setLang(o.lang)}
            hitSlop={6}
            style={[st.opt, on && st.on]}
          >
            <Text style={st.flag}>{o.flag}</Text>
            <Text style={[st.code, { color: on ? C.card : C.muted }]}>{o.code}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { flexDirection: "row", borderWidth: 1.5, borderColor: C.line, borderRadius: 999, padding: 2, backgroundColor: C.card },
  opt: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 9, minHeight: 36, borderRadius: 999 },
  on: { backgroundColor: C.lakeInk },
  flag: { fontSize: 16 },
  code: { fontFamily: F.bodyBold, fontSize: 14 },
});
