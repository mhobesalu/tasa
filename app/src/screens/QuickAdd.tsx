import React, { useState } from "react";
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useCelebrate } from "../components/Celebrate";
import { PagesAsk } from "../components/PagesAsk";
import { Btn, Field, Muted, T } from "../components/ui";
import { longDate, relDate } from "../dates";
import { reminderLabel, type Draft, type MessageAction, type ParsedMessage } from "../importText";
import { askNotifications, canReadImages, readClipboard, syncReminder, textFromScreenshots } from "../native";
import { parseReview, rangeText, READING } from "../planner";
import { diffDays } from "../dates";
import { planImport } from "../quickImport";
import { useStore } from "../store";
import { EntryEditor } from "./EntryEditor";
import { C, F } from "../theme";
import { tr } from "../i18n";

type View_ =
  | { s: "start" }
  | { s: "busy" }
  | { s: "added"; items: Draft[]; ids: string[]; skipped: number; missed: number }
  | { s: "message"; msg: ParsedMessage }
  | { s: "review"; text: string; head: string }
  | { s: "none"; why: string }
  | { s: "remind" };

/**
 * tr("Lisa e-päevikust", "Add from e-diary"): copy the e-diary page or take screenshots, then one tap.
 * New items go straight into the plan; the whole batch can be undone.
 */
export function QuickAdd({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, day, addMany, removeMany, attachNote, addEvent, addAssignment, setReminder, setReview } = useStore();
  const fx = useCelebrate();
  const [v, setV] = useState<View_>({ s: "start" });
  // a browser won't let the page read the clipboard: paste into a box instead
  const web = Platform.OS === "web";
  const [box, setBox] = useState("");
  const [fix, setFix] = useState<string | null>(null);

  const close = () => {
    setV({ s: "start" });
    setFix(null);
    onClose();
  };

  const run = async (get: () => Promise<string | null>) => {
    setV({ s: "busy" });
    let text: string | null = null;
    try {
      text = await get();
    } catch {
      setV({ s: "none", why: tr("Pilti ei õnnestunud lugeda. Proovi uuesti või kopeeri tekst.", "Could not read the picture. Try again or copy the text.") });
      return;
    }
    if (text === null) return setV({ s: "start" });
    if (!text.trim()) return setV({ s: "none", why: web ? tr("Kast on tühi. Kopeeri e-päevikust kodutööde nimekiri ja kleebi see kasti.", "The box is empty. Copy the homework list from the e-diary and paste it into the box.") : tr("Lõikelaud on tühi. Kopeeri e-päevikust kodutööde nimekiri ja proovi uuesti.", "The clipboard is empty. Copy the homework list from the e-diary and try again.") });
    const r = planImport(text, day, state.assignments);
    if (r.add.length) {
      const ids = addMany(
        r.add.map((d) => ({ kind: d.kind, subject: d.subject, title: d.title, due: d.due, minutes: d.minutes, note: d.note || undefined })),
      );
      return setV({ s: "added", items: r.add, ids, skipped: r.skipped, missed: r.missed });
    }
    if (r.review.length)
      return setV({
        s: "review",
        text: r.review.every((x) => /^\d+$/.test(x)) ? rangeText(r.review) : r.review.join("\n"),
        head: text.trim().split(/\n/).slice(0, 2).join(" "),
      });
    if (r.message) return setV({ s: "message", msg: r.message });
    if (r.skipped) return setV({ s: "none", why: tr(`Uut ei leidnud: kõik ${r.skipped} on juba plaanis või tähtaeg on möödas.`, `Nothing new: all ${r.skipped} are already in the plan or past their deadline.`) });
    if (r.grades.length) return setV({ s: "none", why: tr("See on hinnete leht. Järeltöö saab lisada lapsevanema vaates.", "This is a grades page. A retake can be added in the parent view.") });
    setV({ s: "none", why: tr("Ei leidnud ülesandeid. Kopeeri või pildista e-päevikust kodutööde nimekiri koos kuupäevadega.", "No tasks found. Copy or photograph the homework list from the e-diary, with the dates.") });
  };

  const done = () => {
    // After the first successful import, offer the daily reminder once.
    if (!state.reminder?.asked) return setV({ s: "remind" });
    close();
  };

  const act = (msg: ParsedMessage, a: MessageAction) => {
    if (a.type === "attach") attachNote(a.aid, `${tr("Õpetaja sõnum", "Teacher's message")}: ${msg.text}`);
    else if (a.type === "event") addEvent({ title: a.title, day: a.day, time: a.time, weekly: false });
    else {
      // show it like any other import, so the date and text can still be fixed
      const ids = addMany([{ kind: "homework", subject: a.subject, title: a.title, due: a.due, minutes: a.minutes, note: msg.text }]);
      setV({ s: "added", items: [{ key: ids[0], kind: "homework", subject: a.subject, title: a.title, due: a.due, minutes: a.minutes, note: msg.text }], ids, skipped: 0, missed: 0 });
      return;
    }
    fx.toast(a.type === "attach" ? tr("Sõnum lisatud kontrolltöö juurde.", "Message added to the test.") : tr("Lisatud kohustuslik aeg.", "Required time added."));
    done();
  };

  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={st.back} onPress={close} accessibilityLabel={tr("Sulge", "Close")} />
      <View style={st.sheet}>
        {v.s === "start" || v.s === "busy" ? (
          <>
            <T bold style={st.h}>{tr("Lisa e-päevikust", "Add from e-diary")}</T>
            <Muted>
              {tr("Ava e-päevikus kodutööde nimekiri. Kopeeri see või tee ekraanipilt. TASA loeb selle telefonis ja lisab uued ülesanded plaani. Midagi ei saadeta kuhugi.", "Open the homework list in the e-diary. Copy it or take a screenshot. TASA reads it on the phone and adds the new tasks to the plan. Nothing is sent anywhere.")}
            </Muted>
            {v.s === "busy" ? (
              <ActivityIndicator color={C.lake} style={{ marginVertical: 24 }} />
            ) : (
              <View style={{ gap: 10, marginTop: 6 }}>
                {web ? (
                  <>
                    <TextInput
                      value={box}
                      onChangeText={(t) => {
                        setBox(t);
                        if (t.length - box.length > 40) {
                          setBox("");
                          run(async () => t);
                        }
                      }}
                      multiline
                      placeholder={tr("Kleebi siia (Ctrl+V või pikk vajutus)…", "Paste here (Ctrl+V or long press)…")}
                      placeholderTextColor="#9AA0AE"
                      accessibilityLabel={tr("Kleebi e-päeviku tekst", "Paste the e-diary text")}
                      style={st.box}
                      textAlignVertical="top"
                    />
                    <Btn title={tr("Loe", "Read")} onPress={() => { const t = box; setBox(""); run(async () => t); }} />
                  </>
                ) : (
                  <Btn title={tr("Kleebi kopeeritud tekst", "Paste copied text")} onPress={() => run(readClipboard)} />
                )}
                {canReadImages ? <Btn kind="ghost" title={tr("Loe ekraanipildilt", "Read from a screenshot")} onPress={() => run(textFromScreenshots)} /> : null}
                <Btn kind="ghost" title={tr("Sulge", "Close")} onPress={close} />
              </View>
            )}
          </>
        ) : v.s === "added" && fix && state.assignments.some((a) => a.id === fix) ? (
          <ScrollView style={{ maxHeight: 560 }} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
            <T bold style={st.h}>{tr("Muuda", "Edit")}</T>
            {(() => {
              const a = state.assignments.find((x) => x.id === fix)!;
              return (
                <>
                  <Muted>{a.subject}</Muted>
                  <EntryEditor a={a} onDone={() => setFix(null)} />
                </>
              );
            })()}
          </ScrollView>
        ) : v.s === "added" ? (
          <>
            <T bold style={st.h}>{v.items.length === 1 ? tr("Lisatud 1 ülesanne", "Added 1 task") : tr(`Lisatud ${v.items.length} ülesannet`, `Added ${v.items.length} tasks`)}</T>
            <View style={{ gap: 6 }}>
              {v.ids.slice(0, 8).map((id, i) => {
                const a = state.assignments.find((x) => x.id === id);
                const d = a ?? v.items[i];
                return (
                  <View key={id} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <T style={{ fontSize: 15, flex: 1 }}>
                      <T bold style={{ fontSize: 15 }}>{d.subject}</T> · {relDate(d.due, day)}
                      {d.kind === "test" ? ` · ${tr("kontrolltöö", "test")}` : ""}
                    </T>
                    {a ? (
                      <Pressable accessibilityRole="button" accessibilityLabel={`${tr("Muuda", "Edit")}: ${d.subject}`} onPress={() => setFix(id)} hitSlop={6} style={{ minHeight: 40, justifyContent: "center", paddingHorizontal: 6 }}>
                        <T bold style={{ color: C.lakeInk, fontSize: 15 }}>{tr("muuda", "edit")}</T>
                      </Pressable>
                    ) : null}
                  </View>
                );
              })}
              {v.items.length > 8 ? <Muted>{tr("ja veel", "and")} {v.items.length - 8}{tr("", " more")}</Muted> : null}
              {v.skipped ? <Muted>{tr(`${v.skipped} oli juba plaanis või tähtaeg on möödas.`, `${v.skipped} already in the plan or past the deadline.`)}</Muted> : null}
              {state.assignments
                .filter((a) => v.ids.includes(a.id) && a.kind !== "book" && READING.test(a.title) && diffDays(day, a.due) >= 2)
                .slice(0, 3)
                .map((a) => (
                  <View key={a.id} style={{ gap: 4, marginTop: 6 }}>
                    <Muted>{tr("Lugemine: mis leheküljest mis leheküljeni? Siis jagab TASA leheküljed päevade peale.", "Reading: from which page to which? Then TASA spreads the pages over the days.")}</Muted>
                    <PagesAsk a={a} />
                  </View>
                ))}
              {v.missed ? <Muted>{v.missed === 1 ? tr("Leidsin ka 1 tegemata töö. Need saab lisada lapsevanema vaates.", "I also found 1 missed assignment. It can be added in the parent view.") : tr(`Leidsin ka ${v.missed} tegemata tööd. Need saab lisada lapsevanema vaates.`, `I also found ${v.missed} missed assignments. They can be added in the parent view.`)}</Muted> : null}
            </View>
            <View style={{ gap: 10, marginTop: 6 }}>
              <Btn title={tr("Valmis", "Done")} onPress={done} />
              <Btn
                kind="ghost"
                title={tr("Võta tagasi", "Undo")}
                onPress={() => {
                  removeMany(v.ids);
                  fx.toast(tr("Võetud tagasi.", "Undone."));
                  close();
                }}
              />
            </View>
          </>
        ) : v.s === "review" ? (
          <ReviewPick
            text={v.text}
            setText={(text) => setV({ s: "review", text, head: v.head })}
            tests={state.assignments
              .filter((a) => a.kind === "test" && a.due > day)
              .sort((a, b) => a.due.localeCompare(b.due))
              // the sheet's heading usually names the subject (tr("Ajalugu: … (KT 12.11)", "History: … (test 12.11)")): offer that test first
              .sort((a, b) => Number(namesSubject(v.head, b.subject)) - Number(namesSubject(v.head, a.subject)))}
            day={day}
            onPick={(id) => {
              setReview(id, parseReview(v.text), state.assignments.find((a) => a.id === id)?.note);
              fx.toast(tr("Kordamisülesanded lisatud.", "Revision problems added."));
              done();
            }}
            onClose={close}
          />
        ) : v.s === "message" ? (
          <>
            <T bold style={st.h}>{tr("Sõnum", "Message")}: {v.msg.title}</T>
            <Muted>{tr("Mida TASA sellega tegema peaks?", "What should TASA do with this?")}</Muted>
            <View style={{ gap: 10, marginTop: 6 }}>
              {v.msg.actions.map((a, i) => (
                <Btn
                  key={i}
                  kind={i === 0 ? "primary" : "ghost"}
                  title={
                    a.type === "attach"
                      ? `${tr("Lisa kordamise juurde", "Add to revision")} (${a.label.replace(/ \d{4}-\d{2}-\d{2}$/, "")})`
                      : a.type === "event"
                        ? tr(`Lisa kohustuslik aeg: ${longDate(a.day).toLowerCase()} kell ${a.time}`, `Add required time: ${longDate(a.day)} at ${a.time}`)
                        : reminderLabel(a, day)
                  }
                  onPress={() => act(v.msg, a)}
                />
              ))}
              <Btn kind="ghost" title={tr("Sulge", "Close")} onPress={close} />
            </View>
          </>
        ) : v.s === "remind" ? (
          <>
            <T bold style={st.h}>{tr("Kas tuletame iga päev meelde?", "Shall we remind you every day?")}</T>
            <Muted>
              {tr("Kell 17 on uued kodutööd e-päevikus olemas (pärast seda õpetajad järgmiseks päevaks enam ei lisa). TASA saadab siis lühikese meeldetuletuse. Kella saab muuta lapsevanema vaates.", "By 17:00 the new homework is in the e-diary (teachers rarely add anything for the next day after that). TASA then sends a short reminder. The time can be changed in the parent view.")}
            </Muted>
            <View style={{ gap: 10, marginTop: 6 }}>
              <Btn
                title={tr("Jah, kell 17", "Yes, at 17:00")}
                onPress={async () => {
                  const ok = await askNotifications();
                  setReminder({ on: ok, hour: 17, asked: true });
                  await syncReminder(ok, 17);
                  fx.toast(ok ? tr("Meeldetuletus iga päev kell 17.", "Reminder every day at 17:00.") : tr("Teavitused on telefonis välja lülitatud.", "Notifications are turned off on the phone."));
                  close();
                }}
              />
              <Btn
                kind="ghost"
                title={tr("Ei, aitäh", "No, thanks")}
                onPress={() => {
                  setReminder({ on: false, hour: 17, asked: true });
                  close();
                }}
              />
            </View>
          </>
        ) : (
          <>
            <T bold style={st.h}>{tr("Midagi ei lisatud", "Nothing was added")}</T>
            <Muted>{v.why}</Muted>
            <View style={{ gap: 10, marginTop: 6 }}>
              <Btn title={tr("Proovi uuesti", "Try again")} onPress={() => setV({ s: "start" })} />
              <Btn kind="ghost" title={tr("Sulge", "Close")} onPress={close} />
            </View>
          </>
        )}
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  box: {
    minHeight: 110,
    maxHeight: 200,
    borderWidth: 1.5,
    borderColor: C.line,
    borderRadius: 14,
    padding: 12,
    fontFamily: F.body,
    fontSize: 15,
    color: C.ink,
    backgroundColor: C.card,
  },
  back: { flex: 1, backgroundColor: "rgba(20,30,50,0.35)" },
  sheet: {
    backgroundColor: C.paper,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
    paddingBottom: 36,
    gap: 10,
  },
  h: { fontFamily: F.display, fontSize: 24, color: C.ink },
});

/** A photographed worksheet: check the numbers (cross out what the teacher left out), pick the test. */
function ReviewPick({ text, setText, tests, day, onPick, onClose }: {
  text: string; setText: (t: string) => void; tests: import("../types").Assignment[]; day: string;
  onPick: (id: string) => void; onClose: () => void;
}) {
  const items = parseReview(text);
  const numeric = items.length > 0 && items.every((x) => /^\d+$/.test(x));
  return (
    <>
      <T bold style={{ fontFamily: F.display, fontSize: 22 }}>{tr("Kordamisülesanded", "Revision problems")}</T>
      <Muted>
        {tr(`Leidsin ${items.length} ${numeric ? "ülesannet" : "küsimust"}. Kontrolli üle ja kustuta need, mida õpetaja ei andnud.`, `I found ${items.length} ${numeric ? "problems" : "questions"}. Check them and delete any the teacher did not give.`)}
      </Muted>
      <Field
        label={numeric ? tr("Ülesannete numbrid", "Problem numbers") : tr("Küsimused", "Questions")}
        value={text}
        onChangeText={setText}
        multiline
        style={{ flex: 0 }}
        inputStyle={{ minHeight: 48, maxHeight: 200, textAlignVertical: "top" }}
      />
      {tests.length ? (
        <View style={{ gap: 10, marginTop: 6 }}>
          <Muted>{tr("Millise kontrolltöö kordamiseks?", "For which test's revision?")}</Muted>
          {tests.slice(0, 4).map((a, i) => (
            <Btn key={a.id} kind={i === 0 ? "primary" : "ghost"} disabled={!items.length} title={`${a.subject}, ${relDate(a.due, day)}`} onPress={() => onPick(a.id)} />
          ))}
          <Btn kind="ghost" title={tr("Sulge", "Close")} onPress={onClose} />
        </View>
      ) : (
        <View style={{ gap: 10, marginTop: 6 }}>
          <Muted>{tr("Plaanis pole veel kontrolltööd. Lisa kõigepealt kontrolltöö e-päevikust või lapsevanema vaates, siis saad need selle juurde lisada.", "There is no test in the plan yet. First add the test from the e-diary or in the parent view, then you can add these to it.")}</Muted>
          <Btn kind="ghost" title={tr("Sulge", "Close")} onPress={onClose} />
        </View>
      )}
    </>
  );
}

function namesSubject(head: string, subject: string): boolean {
  const h = head.toLowerCase();
  const sub = subject.toLowerCase().replace(/\s*\d+$/, "").trim();
  const first = h.split(/[:–-]/)[0].trim();
  return (!!sub && h.includes(sub)) || (first.length >= 4 && sub.includes(first));
}
