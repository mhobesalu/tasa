import React, { useState } from "react";
import { Linking, Pressable, Switch, View } from "react-native";
import { Logo } from "../components/Logo";
import { Btn, Card, Field, H, Muted, Row, T } from "../components/ui";
import { privacyUrl } from "../links";
import { tr } from "../i18n";
import { useStore } from "../store";
import { C } from "../theme";

export function Onboarding() {
  const { finishSetup } = useStore();
  const [name, setName] = useState("");
  const [grade, setGrade] = useState("");
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [sample, setSample] = useState(true);
  const [parentOk, setParentOk] = useState(false);
  const [studentOk, setStudentOk] = useState(false);
  const [err, setErr] = useState("");

  const go = async () => {
    if (!name.trim()) return setErr(tr("Kirjuta õpilase nimi.", "Write the student's name."));
    if (!/^\d{4}$/.test(pin)) return setErr(tr("PIN-kood peab olema 4 numbrit.", "The PIN must be 4 digits."));
    if (pin !== pin2) return setErr(tr("PIN-koodid ei ole samad.", "The PINs are not the same."));
    if (!parentOk || !studentOk) return setErr(tr("Alustamiseks on vaja mõlemat nõusolekut.", "Both consents are needed to start."));
    await finishSetup({ name: name.trim(), grade: grade.trim(), pin, sample });
  };

  return (
    <View style={{ gap: 14 }}>
      <View style={{ alignItems: "center", gap: 6, marginTop: 10 }}>
        <Logo width={200} />
        <T style={{ color: C.muted, fontStyle: "italic" }}>{tr("Tasa sõuad, kaugele jõuad.", "Slow and steady gets you far.")}</T>
      </View>
      <H size={28}>{tr("Tere tulemast!", "Welcome!")}</H>
      <T style={{ lineHeight: 23 }}>
        {tr(
          "TASA aitab lapsel koduste töödega alustada. Laps näeb ainult tänast päeva ja ühte asja korraga. Suured tööd jagatakse umbes 25-minutilisteks sammudeks.",
          "TASA helps a child get started with homework. The child sees only today and one thing at a time. Big tasks are split into steps of about 25 minutes.",
        )}
      </T>
      <Muted>{tr("Selle seadistab lapsevanem. Perele on TASA alati tasuta.", "A parent sets this up. TASA is always free for families.")}</Muted>

      <Card>
        {/* full width, so a full name (first and last, or two first names) fits */}
        <Field label={tr("Õpilase nimi (ees- ja perenimi)", "Student's name (first and last)")} value={name} onChangeText={setName} placeholder={tr("nt Mia-Liisa Tamm", "e.g. Mia Smith")} maxLength={80} autoCapitalize="words" autoComplete="name" textContentType="name" style={{ flexGrow: 0, flexShrink: 0, flexBasis: "auto" }} />
        <Field label={tr("Klass", "Class / grade")} value={grade} onChangeText={setGrade} placeholder={tr("nt 7.b", "e.g. 7B")} maxLength={10} style={{ flexGrow: 0, flexShrink: 0, flexBasis: "auto", maxWidth: 140 }} />
        <Row>
          <Field
            label={tr("Vanema PIN-kood", "Parent PIN")}
            value={pin}
            onChangeText={(v) => setPin(v.replace(/\D/g, "").slice(0, 4))}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={4}
            placeholder={tr("4 numbrit", "4 digits")}
          />
          <Field
            label={tr("PIN uuesti", "PIN again")}
            value={pin2}
            onChangeText={(v) => setPin2(v.replace(/\D/g, "").slice(0, 4))}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={4}
            placeholder={tr("4 numbrit", "4 digits")}
          />
        </Row>
        <Muted>{tr("PIN-kood kaitseb vanema vaadet. Laps seda vaadet ei näe.", "The PIN protects the parent view. The child does not see it.")}</Muted>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Switch value={sample} onValueChange={setSample} trackColor={{ true: C.lake, false: C.line }} accessibilityLabel={tr("Alusta näidisülesannetega", "Start with sample tasks")} />
          <T style={{ flex: 1 }}>{tr("Alusta näidisülesannetega (saad need hiljem eemaldada)", "Start with sample tasks (you can remove them later)")}</T>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Switch value={parentOk} onValueChange={setParentOk} trackColor={{ true: C.lake, false: C.line }} accessibilityLabel={tr("Lapsevanema nõusolek", "Parent consent")} />
          <T style={{ flex: 1 }}>{tr("Olen õpilase lapsevanem või eestkostja ja nõustun privaatsustingimustega.", "I am the student's parent or guardian and I agree to the privacy policy.")}</T>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Switch value={studentOk} onValueChange={setStudentOk} trackColor={{ true: C.lake, false: C.line }} accessibilityLabel={tr("Õpilase nõusolek", "Student consent")} />
          <T style={{ flex: 1 }}>{tr("Õpilane teab, mis on TASA, ja on nõus seda kasutama.", "The student knows what TASA is and agrees to use it.")}</T>
        </View>
        <Pressable accessibilityRole="link" onPress={() => Linking.openURL(privacyUrl()).catch(() => {})} style={{ minHeight: 44, justifyContent: "center" }}>
          <T style={{ color: C.lake, textDecorationLine: "underline" }}>{tr("Loe privaatsustingimusi (tasaplan.ee)", "Read the privacy policy (tasaplan.ee)")}</T>
        </Pressable>
        {err ? <T style={{ color: C.boatInk }}>{err}</T> : null}
        <Btn title={tr("Alusta", "Start")} onPress={go} />
      </Card>

      <Muted>
        {tr(
          "Kõik andmed on ainult selles telefonis. Ülesanded kleebib lapsevanem e-päevikust (eKool, Stuudium) või lisab käsitsi. Kui sul on TASA varukoopia fail, seadista TASA ja taasta see vaates „Lapsevanem“.",
          "All data stays on this phone only. The parent pastes tasks from the school e-diary (eKool, Stuudium) or adds them by hand. If you have a TASA backup file, set up TASA and restore it in the Parent view.",
        )}
      </Muted>
    </View>
  );
}
