import React, { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { useCelebrate } from "../components/Celebrate";
import { Btn, Card, Muted, Pill, Row, T } from "../components/ui";
import { longDate, relDate } from "../dates";
import { isDuplicate, parseGrades, parseMessage, parseMissed, parsePasted, reminderLabel, type Draft, type MessageAction, type MissedWork, type ParsedMessage, type RetakeHint } from "../importText";
import { canReadImages, readClipboard, textFromScreenshots } from "../native";
import { useStore } from "../store";
import { nextLesson } from "../timetable";
import { C, F } from "../theme";
import { EntryEditor } from "./EntryEditor";
import { tr } from "../i18n";

/**
 * Paste the homework list (or the grades summary) copied from the e-diary.
 * Read on the phone only. The parent checks the list before anything is added.
 */
export function PasteImport({ onRetake, onHomework }: { onRetake: (subject: string) => void; onHomework: (subject: string, title: string) => void }) {
  const { state, day, addAssignment, addMany, addEvent, attachNote, savePendingRetake } = useStore();
  const fx = useCelebrate();
  const [text, setText] = useState("");
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [hints, setHints] = useState<RetakeHint[]>([]);
  const [missed, setMissed] = useState<MissedWork[]>([]);
  const [on, setOn] = useState<Record<string, boolean>>({});
  const [msg, setMsg] = useState<ParsedMessage | null>(null);
  // the task just added from a message: shown open, so its date and links can be fixed right away
  const [fix, setFix] = useState<string | null>(null);

  const why = (d: Draft) =>
    d.due <= day ? tr("tähtaeg möödas", "deadline passed") : isDuplicate(d, state.assignments) ? tr("juba plaanis", "already in plan") : null;

  const read = () => {
    const d = parsePasted(text, day);
    const h = parseGrades(text);
    const mw = parseMissed(text, day);
    setMissed(mw);
    if (!d.length && !h.length && !mw.length) {
      const m = parseMessage(text, day, state.assignments);
      if (!m) return fx.toast(tr("Ei leidnud midagi. Kopeeri kogu nimekiri koos kuupäevadega.", "Found nothing. Copy the whole list with the dates."));
      setDrafts(null);
      setHints([]);
      setMsg(m);
      return;
    }
    setMsg(null);
    setDrafts(d);
    setHints(h);
    setOn(Object.fromEntries(d.map((x) => [x.key, why(x) === null])));
  };

  const clear = () => {
    setText("");
    setDrafts(null);
    setHints([]);
    setMissed([]);
    setMsg(null);
  };

  const act = (a: MessageAction) => {
    if (!msg) return;
    if (a.type === "attach") {
      attachNote(a.aid, `${tr("Õpetaja sõnum", "Teacher's message")}: ${msg.text}`);
      fx.toast(tr("Sõnum lisatud kontrolltöö juurde.", "Message added to the test."));
    } else if (a.type === "event") {
      addEvent({ title: a.title, day: a.day, time: a.time, weekly: false });
      fx.toast(tr("Lisatud kohustuslik aeg.", "Required time added."));
    } else {
      const [id] = addMany([{ kind: "homework", subject: a.subject, title: a.title, due: a.due, minutes: a.minutes, note: msg.text }]);
      clear();
      setFix(id);
      fx.toast(tr("Lisatud. Kontrolli tähtaeg üle.", "Added. Check the deadline."));
      return;
    }
    clear();
  };

  const actLabel = (a: MessageAction) =>
    a.type === "attach"
      ? `${tr("Lisa kordamise juurde", "Add to revision")} (${a.label.replace(/ \d{4}-\d{2}-\d{2}$/, "")})`
      : a.type === "event"
        ? tr(`Lisa kohustuslik aeg: ${longDate(a.day).toLowerCase()} kell ${a.time}`, `Add required time: ${longDate(a.day)} at ${a.time}`)
        : reminderLabel(a, day);

  const chosen = (drafts ?? []).filter((d) => on[d.key]);
  const add = () => {
    for (const d of chosen) {
      addAssignment({ kind: d.kind, subject: d.subject, title: d.title, due: d.due, minutes: d.minutes, note: d.note || undefined });
    }
    fx.toast(chosen.length === 1 ? tr("1 ülesanne lisatud plaani.", "1 task added to the plan.") : tr(`${chosen.length} ülesannet lisatud plaani.`, `${chosen.length} tasks added to the plan.`));
    clear();
  };

  return (
    <Card>
      <Muted>
        {tr("Tee e-päevikust ekraanipilt või kopeeri tekst: kodutööde nimekiri (Stuudiumis „Ülesanded, kodutööd ja kontrolltööd“), hinnete kokkuvõte või õpetaja sõnum. Ekraanipilt on kõige lihtsam. Kõik loetakse selles telefonis, midagi ei saadeta kuhugi ja hindeid ei salvestata.", "Take a screenshot of the e-diary or copy the text: the homework list (in Stuudium “Ülesanded, kodutööd ja kontrolltööd”), a grade summary or a teacher's message. A screenshot is easiest. Everything is read on this phone, nothing is sent anywhere and grades are not saved.")}
      </Muted>
      <TextInput
        value={text}
        onChangeText={setText}
        multiline
        placeholder={tr("Kleebi siia…", "Paste here…")}
        placeholderTextColor="#9AA0AE"
        accessibilityLabel={tr("Kleebi e-päeviku tekst", "Paste the e-diary text")}
        style={st.box}
        textAlignVertical="top"
      />
      <Row style={{ flexWrap: "wrap" }}>
        {canReadImages ? (
          <Btn
            small
            kind="ghost"
            title={tr("Ekraanipildilt", "From a screenshot")}
            onPress={async () => {
              try {
                const t = await textFromScreenshots();
                if (t !== null) setText(t);
              } catch {
                fx.toast(tr("Pilti ei õnnestunud lugeda.", "Could not read the picture."));
              }
            }}
          />
        ) : null}
        <Btn
          small
          kind="ghost"
          title={tr("Kleebi", "Paste")}
          onPress={async () => {
            const t = await readClipboard();
            if (t) setText(t);
            else fx.toast(tr("Vajuta kasti ja kleebi seal (Ctrl+V või pikk vajutus).", "Tap the box and paste there (Ctrl+V or long press)."));
          }}
        />
      </Row>
      <Row>
        <Btn title={tr("Loe", "Read")} onPress={read} />
        {text || drafts ? <Btn kind="ghost" title={tr("Tühjenda", "Clear")} onPress={clear} /> : null}
      </Row>

      {drafts && drafts.length ? (
        <View style={{ gap: 6 }}>
          <T bold>{tr("Leitud ülesanded", "Tasks found")}</T>
          <Muted>{tr("Vali, mida plaani lisada.", "Choose what to add to the plan.")}</Muted>
          {drafts.map((d) => {
            const sel = !!on[d.key];
            const reason = why(d);
            return (
              <Pressable
                key={d.key}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: sel }}
                onPress={() => setOn({ ...on, [d.key]: !sel })}
                style={[st.row, sel && { borderColor: C.lake, backgroundColor: C.lakeSoft }]}
              >
                <View style={[st.check, sel && { backgroundColor: C.lake, borderColor: C.lake }]}>
                  {sel ? <T style={{ color: C.white, fontSize: 14, lineHeight: 16 }}>✓</T> : null}
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T bold style={{ fontSize: 15 }}>
                    {d.subject} · {relDate(d.due, day)}
                  </T>
                  <T style={{ fontSize: 15 }}>{d.title}</T>
                  <View style={{ flexDirection: "row", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                    {d.kind === "test" ? <Pill tag="test" /> : null}
                    <Muted>{d.kind === "test" ? tr(`kordamist ${d.minutes} min`, `revision ${d.minutes} min`) : tr(`umbes ${d.minutes} min`, `about ${d.minutes} min`)}</Muted>
                    {reason ? <Muted style={{ fontStyle: "italic" }}>{reason}</Muted> : null}
                  </View>
                </View>
              </Pressable>
            );
          })}
          <Btn
            title={chosen.length ? tr(`Lisa ${chosen.length} plaani`, `Add ${chosen.length} to the plan`) : tr("Vali vähemalt üks", "Pick at least one")}
            onPress={() => (chosen.length ? add() : fx.toast(tr("Vali vähemalt üks ülesanne.", "Pick at least one task.")))}
          />
        </View>
      ) : null}

      {fix && state.assignments.some((a) => a.id === fix) ? (
        <View style={{ gap: 4 }}>
          <T bold>{tr("Lisatud plaani", "Added to the plan")}</T>
          <Muted>{tr("Kontrolli tähtaeg üle. Saad lisada ka lingid (ekraanipildil neid ei ole).", "Check the deadline. You can also add links (a screenshot has none).")}</Muted>
          <EntryEditor a={state.assignments.find((a) => a.id === fix)!} onDone={() => setFix(null)} />
        </View>
      ) : null}

      {msg ? (
        <View style={{ gap: 6 }}>
          <T bold>{tr("Sõnum", "Message")}: {msg.title}</T>
          <Muted>{tr("Mida TASA sellega tegema peaks?", "What should TASA do with this?")}</Muted>
          {msg.actions.map((a, i) => (
            <Btn key={i} kind={i === 0 ? "primary" : "ghost"} title={actLabel(a)} onPress={() => act(a)} />
          ))}
        </View>
      ) : null}

      {missed.length ? (
        <View style={{ gap: 6 }}>
          <T bold>{tr("Tegemata tööd", "Missed work")}</T>
          <Muted>
            {tr("Tavaliselt tuleb see teha järgmiseks tunniks. Kui seda ei saa kodus teha (näiteks tunnitöö), lepi õpetajaga kokku järeltöö aeg.", "Usually it must be done for the next lesson. If it can't be done at home (for example class work), agree a retake time with the teacher.")}
          </Muted>
          {missed.map((m) => (
            <View key={m.key} style={[st.row, { alignItems: "center" }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <T bold style={{ fontSize: 15 }}>{m.subject}</T>
                <Muted>{m.topic ? `${m.topic} · ` : ""}{tr("tund", "lesson")} {relDate(m.lessonDay, day)}</Muted>
              </View>
              <View style={{ gap: 6 }}>
                <Btn
                  small
                  kind="ghost"
                  title={tr("Tee kodus", "Do at home")}
                  onPress={() => {
                    const title = m.topic ? `${tr("Tegemata", "Missed")}: ${m.topic}` : tr("Tegemata töö", "Missed work");
                    const due = nextLesson(state, m.subject, day);
                    if (!due) return onHomework(m.subject, title); // lesson day unknown: the parent picks the date
                    addAssignment({ kind: "homework", subject: m.subject, title, due, minutes: 25 });
                    setMissed(missed.filter((x) => x.key !== m.key));
                    fx.toast(tr(`Lisatud järgmiseks tunniks (${relDate(due, day)}).`, `Added for the next lesson (${relDate(due, day)}).`));
                  }}
                />
                <Btn
                  small
                  kind="ghost"
                  title={tr("Järeltöö", "Retake")}
                  onPress={() => {
                    savePendingRetake(m.subject);
                    setMissed(missed.filter((x) => x.key !== m.key));
                    fx.toast(tr(`Salvestatud: ${m.subject} järeltöö. Lisa kuupäev, kui see selgub.`, `Saved: ${m.subject} retake. Add the date when you know it.`));
                  }}
                />
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {hints.length ? (
        <View style={{ gap: 6 }}>
          <T bold>{tr("Järeltöö võib olla vajalik", "A retake may be needed")}</T>
          <Muted>{tr("Kui kuupäev on teada, lisa järeltöö kohe. Kui ei, salvesta see: TASA lisab õpilasele sammu „Lepi õpetajaga kokku järeltöö aeg“ ja kuupäeva saad lisada hiljem.", "If the date is known, add the retake now. If not, save it: TASA gives the student a step “Agree the retake date with the teacher” and you can add the date later.")}</Muted>
          {hints.map((h) => (
            <View key={h.subject} style={[st.row, { alignItems: "center" }]}>
              <T style={{ flex: 1, fontSize: 15 }}>
                {h.subject} <T style={{ color: C.muted, fontSize: 15 }}>({h.marks.join(", ")})</T>
              </T>
              <View style={{ gap: 6 }}>
                <Btn small kind="ghost" title={tr("Kuupäev teada", "Date known")} onPress={() => onRetake(h.subject)} />
                <Btn
                  small
                  kind="ghost"
                  title={tr("Kuupäev hiljem", "Date later")}
                  onPress={() => {
                    savePendingRetake(h.subject);
                    setHints(hints.filter((x) => x.subject !== h.subject));
                    fx.toast(tr(`Salvestatud: ${h.subject} järeltöö. Lisa kuupäev, kui see selgub.`, `Saved: ${h.subject} retake. Add the date when you know it.`));
                  }}
                />
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

const st = StyleSheet.create({
  box: {
    minHeight: 120,
    maxHeight: 220,
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 14,
    padding: 12,
    fontFamily: F.body,
    fontSize: 15,
    color: C.ink,
    backgroundColor: C.card,
  },
  row: {
    flexDirection: "row",
    gap: 10,
    padding: 10,
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 14,
    backgroundColor: C.card,
  },
  check: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: C.line,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
});
