import React, { useState } from "react";
import { Pressable, View } from "react-native";
import { useCelebrate } from "../components/Celebrate";
import { DayPicker } from "../components/DayPicker";
import { Btn, Choice, Field, Muted, T } from "../components/ui";
import { addDays, diffDays } from "../dates";
import { findLinks, linkLabel, normalizeUrl } from "../links";
import { useStore } from "../store";
import { C } from "../theme";
import type { Assignment } from "../types";
import { tr } from "../i18n";

// sized by content (flex: 0 collapses to zero height on the web inside a ScrollView)
const NOFLEX = { flexGrow: 0, flexShrink: 0, flexBasis: "auto" as const };

const MINUTES = [15, 25, 50, 75, 100, 150, 200, 250];

/** Links for a task: add one at a time, remove with ✕. */
export function LinksField({ links, setLinks }: { links: string[]; setLinks: (l: string[]) => void }) {
  const fx = useCelebrate();
  const [box, setBox] = useState("");
  const add = () => {
    // one address, or a whole pasted text: every address in it is taken
    const one = normalizeUrl(box);
    const found = one ? [one] : findLinks(box);
    if (!found.length) return fx.toast(tr("See ei ole veebiaadress. Näiteks: https://www.opiq.ee/…", "That is not a web address. For example: https://www.opiq.ee/…"));
    setLinks([...links, ...found.filter((u) => !links.includes(u))]);
    setBox("");
  };
  return (
    <View style={{ gap: 6 }}>
      <T style={{ color: C.muted, fontSize: 14 }}>{tr("Lingid (valikuline)", "Links (optional)")}</T>
      {links.map((u) => (
        <View key={u} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <T style={{ flex: 1, fontSize: 15 }} numberOfLines={1}>🔗 {linkLabel(u)}</T>
          <Pressable accessibilityRole="button" accessibilityLabel={`${tr("Eemalda link", "Remove link")} ${linkLabel(u)}`} onPress={() => setLinks(links.filter((x) => x !== u))} hitSlop={8} style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}>
            <T bold style={{ color: C.muted }}>✕</T>
          </Pressable>
        </View>
      ))}
      <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-end" }}>
        <Field label={tr("Kleebi link (või mitu)", "Paste a link (or several)")} value={box} onChangeText={setBox} placeholder="https://…" autoCapitalize="none" autoCorrect={false} keyboardType="url" onSubmitEditing={add} maxLength={2000} />
        <Btn small kind="ghost" title={tr("Lisa link", "Add link")} onPress={add} />
      </View>
    </View>
  );
}

/** Fix a task after it was added: what, by when, how long, note and links. */
export function EntryEditor({ a, onDone }: { a: Assignment; onDone: () => void }) {
  const { day, updateAssignment } = useStore();
  const fx = useCelebrate();
  const [title, setTitle] = useState(a.title);
  const [due, setDue] = useState(a.due);
  const [minutes, setMinutes] = useState(a.minutes);
  const [note, setNote] = useState(a.note ?? "");
  const [links, setLinks] = useState(a.links ?? []);
  const timed = a.kind === "homework" || a.kind === "project" || a.kind === "test";
  const dueLabel = { homework: tr("Tähtaeg", "Deadline"), project: tr("Tähtaeg", "Deadline"), test: tr("Kontrolltöö päev", "Test day"), book: tr("Loetud peab olema", "Must be read by"), retake: tr("Järeltöö päev", "Retake day") }[a.kind];
  const from = addDays(day, 1);
  const opts = MINUTES.includes(minutes) ? MINUTES : [...MINUTES, minutes].sort((x, y) => x - y);
  const save = () => {
    if (a.kind !== "test" && a.kind !== "retake" && !title.trim()) return fx.toast(tr("Kirjuta, mis on vaja teha.", "Write what needs to be done."));
    updateAssignment(a.id, { title: title.trim() || a.title, due, minutes, note: note.trim(), links });
    fx.toast(tr("Salvestatud.", "Saved."));
    onDone();
  };
  return (
    <View style={{ gap: 10, marginTop: 6, flexShrink: 0 }}>
      {a.kind !== "retake" ? <Field label={a.kind === "book" ? tr("Raamatu nimi", "Book title") : tr("Mis on vaja teha?", "What needs to be done?")} value={title} onChangeText={setTitle} maxLength={80} style={NOFLEX} /> : null}
      <DayPicker label={dueLabel} value={due} onChange={setDue} from={due < from ? due : from} refDay={day} days={Math.max(30, diffDays(from, due) + 1)} />
      {timed ? (
        <Choice label={tr("Kui kaua see umbes võtab?", "About how long will it take?")} value={minutes} onChange={setMinutes} options={opts.map((m) => ({ value: m, label: `${m} min` }))} />
      ) : null}
      <Field label={tr("Märkus (valikuline)", "Note (optional)")} value={note} onChangeText={setNote} multiline maxLength={4000} style={NOFLEX} inputStyle={{ minHeight: 60, maxHeight: 200, textAlignVertical: "top" }} />
      <LinksField links={links} setLinks={setLinks} />
      {due <= day ? <Muted>{tr("Tähtaeg on möödas. Vali uus päev.", "The deadline has passed. Pick a new day.")}</Muted> : null}
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Btn small title={tr("Salvesta", "Save")} onPress={save} />
        <Btn small kind="ghost" title={tr("Tühista", "Cancel")} onPress={onDone} />
      </View>
    </View>
  );
}
