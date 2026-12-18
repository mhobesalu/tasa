import React, { useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useCelebrate } from "../components/Celebrate";
import { DayPicker } from "../components/DayPicker";
import { PagesAsk } from "../components/PagesAsk";
import { Btn, Card, Choice, Field, H, Muted, Row, Section, T } from "../components/ui";
import { addDays, diffDays, relDate, shortDate, weekdayNames, weekdayShort, type Day } from "../dates";
import { dayItems, rewardSummary, weekStats } from "../logic";
import { BUDGETS, numList, parseReview, rangeText, READING, stepsOf } from "../planner";
import { useStore } from "../store";
import { LinkList } from "../components/Links";
import { findLinks, privacyUrl } from "../links";
import { APP_VERSION, CHANGELOG, changesFor } from "../changelog";
import { backupName, makeBackup, readBackup, type Restored } from "../backup";
import { EntryEditor, LinksField } from "./EntryEditor";
import { C, F } from "../theme";
import { askNotifications, canReadImages, piecesFromScreenshots, readClipboard, pickTextFile, shareFile, textFromScreenshots } from "../native";
import { readTimetable, type FoundSubject } from "../timetableShot";
import { knownSubjects, lessonDays, setDays } from "../timetable";
import { PasteImport } from "./PasteImport";
import type { Kind, RewardConfig } from "../types";
import { tr } from "../i18n";

export function ParentScreen({ unlocked, setUnlocked }: { unlocked: boolean; setUnlocked: (b: boolean) => void }) {
  if (!unlocked) return <PinGate onOk={() => setUnlocked(true)} />;
  return <ParentHome onLock={() => setUnlocked(false)} />;
}

function PinGate({ onOk }: { onOk: () => void }) {
  const { checkPin } = useStore();
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");
  const [forgot, setForgot] = useState(false);
  const tryPin = async (v: string) => {
    if (!/^\d{4}$/.test(v)) return;
    if (await checkPin(v)) onOk();
    else {
      setErr(tr("Vale PIN-kood. Proovi uuesti.", "Wrong PIN. Try again."));
      setPin("");
    }
  };
  return (
    <View>
      <H size={36}>{tr("Lapsevanem", "Parent")}</H>
      <Muted style={{ fontSize: 16 }}>{tr("See vaade on ainult lapsevanemale. Laps seda ei näe.", "This view is only for the parent. The child does not see it.")}</Muted>
      <Card style={{ marginTop: 18 }}>
        <T style={{ color: C.muted, fontSize: 14 }}>{tr("Vanema PIN-kood", "Parent PIN")}</T>
        <TextInput
          value={pin}
          onChangeText={(v) => {
            const d = v.replace(/\D/g, "").slice(0, 4);
            setPin(d);
            setErr("");
            if (d.length === 4) tryPin(d);
          }}
          keyboardType="number-pad"
          secureTextEntry
          maxLength={4}
          autoFocus
          accessibilityLabel={tr("Vanema PIN-kood", "Parent PIN")}
          placeholder="••••"
          placeholderTextColor="#9AA0AE"
          style={st.pin}
        />
        {err ? <T style={{ color: C.boatInk }}>{err}</T> : null}
        <Pressable accessibilityRole="button" onPress={() => setForgot(!forgot)}>
          <T style={{ color: C.lakeInk, textDecorationLine: "underline", fontSize: 15 }}>{tr("Unustasid PIN-koodi?", "Forgot the PIN?")}</T>
        </Pressable>
        {forgot ? (
          <Muted>
            {tr("PIN-koodi ei saa taastada, sest see on ainult selles telefonis. Lapsevanem saab TASA telefonist eemaldada ja uuesti paigaldada. Siis algab kõik otsast.", "The PIN can't be recovered, because it is only on this phone. The parent can remove TASA from the phone and install it again. Then everything starts over.")}
          </Muted>
        ) : null}
      </Card>
    </View>
  );
}

const KINDS = (): { value: Kind | "event"; label: string }[] => [
  { value: "homework", label: tr("Kodune töö", "Homework") },
  { value: "project", label: tr("Suur töö", "Big task") },
  { value: "test", label: tr("Kontrolltöö", "Test") },
  { value: "book", label: tr("Raamat", "Book") },
  { value: "retake", label: tr("Järeltöö", "Retake") },
  { value: "event", label: tr("Kohustuslik aeg", "Required time") },
];


export function AddForm({ prefill }: { prefill?: { kind: Kind; subject: string; title?: string } }) {
  const { day, addAssignment, addEvent } = useStore();
  const fx = useCelebrate();
  const [kind, setKind] = useState<Kind | "event">(prefill?.kind ?? "homework");
  const [subject, setSubject] = useState(prefill?.subject ?? "");
  const [title, setTitle] = useState(prefill?.title ?? "");
  const [due, setDue] = useState<Day>(addDays(day, 2));
  const [minutes, setMinutes] = useState(50);
  const [pFrom, setPFrom] = useState("1");
  const [pTo, setPTo] = useState("");
  const [review, setReview] = useState("");
  const [reviewFrom, setReviewFrom] = useState("");
  const [time, setTime] = useState("15:00–15:45");
  const [weekly, setWeekly] = useState(true);
  const [links, setLinks] = useState<string[]>([]);

  const reset = () => {
    setTitle("");
    setPTo("");
    setReview("");
    setReviewFrom("");
    setLinks([]);
  };

  const submit = () => {
    const subj = subject.trim();
    if (kind === "event") {
      if (!title.trim()) return fx.toast(tr("Kirjuta, mis see on.", "Write what it is."));
      addEvent({ title: title.trim(), day: due, time: time.trim(), weekly });
      fx.toast(tr("Lisatud.", "Added."));
      return reset();
    }
    if (!subj) return fx.toast(tr("Kirjuta aine nimi.", "Write the subject name."));
    if (kind === "book") {
      const a = parseInt(pFrom, 10), b = parseInt(pTo, 10);
      if (!(a > 0 && b >= a)) return fx.toast(tr("Kirjuta leheküljed, näiteks 41 kuni 180.", "Write the pages, for example 41 to 180."));
      addAssignment({ kind, subject: subj, title: title.trim() || "raamat", due, minutes: 0, pageFrom: a, pageTo: b, ...(links.length ? { links } : {}) });
    } else if (kind === "retake") {
      const r = parseReview(review);
      addAssignment({
        kind, subject: subj, title: tr("järeltöö", "retake"), due, minutes: 0,
        ...(r.length ? { review: r } : {}),
        ...(reviewFrom.trim() ? { note: reviewFrom.trim() } : {}),
        ...(links.length ? { links } : {}),
      });
    } else {
      if (kind !== "test" && !title.trim()) return fx.toast(tr("Kirjuta, mis on vaja teha.", "Write what needs to be done."));
      const r = kind === "test" ? parseReview(review) : [];
      addAssignment({
        kind, subject: subj, title: title.trim() || tr("kontrolltöö", "test"), due, minutes,
        ...(r.length ? { review: r } : {}),
        ...(kind === "test" && reviewFrom.trim() ? { note: reviewFrom.trim() } : {}),
        ...(links.length ? { links } : {}),
      });
    }
    fx.toast(tr("Lisatud plaani.", "Added to the plan."));
    reset();
  };

  const dueLabel = { homework: tr("Tähtaeg", "Deadline"), project: tr("Tähtaeg", "Deadline"), test: tr("Kontrolltöö päev", "Test day"), book: tr("Loetud peab olema", "Must be read by"), retake: tr("Järeltöö päev", "Retake day"), event: tr("Päev", "Day") }[kind];

  return (
    <Card>
      <Muted>
        {tr("Lisa ülesanne, mida e-päevikus pole (näiteks õpetaja ütles selle ainult tunnis). TASA jagab selle sammudeks enne tähtaega.", "Add a task that isn't in the e-diary (for example the teacher only said it in class). TASA splits it into steps before the deadline.")}
      </Muted>
      <Choice value={kind} options={KINDS()} onChange={(k) => setKind(k)} />
      {kind !== "event" ? (
        <Field label={tr("Aine", "Subject")} value={subject} onChangeText={setSubject} placeholder={tr("nt Filmiõpetus", "e.g. Film studies")} maxLength={30} />
      ) : null}
      {kind === "homework" || kind === "project" || kind === "event" || kind === "book" ? (
        <Field
          label={kind === "book" ? tr("Raamatu nimi", "Book title") : kind === "event" ? tr("Mis see on?", "What is it?") : tr("Mis on vaja teha?", "What needs to be done?")}
          value={title}
          onChangeText={setTitle}
          placeholder={kind === "book" ? tr("nt „Kevade“", "e.g. “Charlotte's Web”") : kind === "event" ? tr("nt Matemaatika konsultatsioon", "e.g. Maths help session") : tr("nt Lühifilmi stsenaarium, 1 lk", "e.g. Short film script, 1 page")}
          maxLength={60}
        />
      ) : null}
      {kind === "retake" ? (
        <View style={{ gap: 8 }}>
          <Muted>
            {tr("Kui õpetaja andis järeltööks kordamisküsimused või -ülesanded, lisa need: TASA jagab need päevade peale. Kui ei andnud, kordab õpilane teemat oma vihiku ja kooli materjali järgi. Õpilane näeb ainult samme, mitte hinnet.", "If the teacher gave revision questions or problems for the retake, add them: TASA spreads them over the days. If not, the student revises the topic from their notebook and school materials. The student sees only steps, not the grade.")}
          </Muted>
          <ReviewFields review={review} setReview={setReview} from={reviewFrom} setFrom={setReviewFrom} />
        </View>
      ) : null}

      <DayPicker label={dueLabel} value={due} onChange={setDue} from={kind === "event" ? day : addDays(day, 1)} refDay={day} days={kind === "test" || kind === "book" ? 30 : 21} />

      {kind === "homework" || kind === "project" || kind === "test" ? (
        <Choice
          label={kind === "test" ? tr("Kui palju kordamist kokku?", "How much revision in total?") : tr("Kui kaua see umbes võtab?", "About how long will it take?")}
          value={minutes}
          onChange={setMinutes}
          options={(kind === "homework" ? [15, 25, 50, 75, 100] : [50, 75, 100, 150, 200, 250]).map((m) => ({
            value: m,
            label: `${m} min`,
          }))}
        />
      ) : null}

      {kind === "test" ? <ReviewFields review={review} setReview={setReview} from={reviewFrom} setFrom={setReviewFrom} /> : null}

      {kind === "book" ? (
        <Row>
          <Field label={tr("Alates leheküljest", "From page")} value={pFrom} onChangeText={(v) => setPFrom(v.replace(/\D/g, ""))} keyboardType="number-pad" maxLength={4} />
          <Field label={tr("Kuni leheküljeni", "To page")} value={pTo} onChangeText={(v) => setPTo(v.replace(/\D/g, ""))} keyboardType="number-pad" maxLength={4} placeholder={tr("nt 180", "e.g. 180")} />
        </Row>
      ) : null}

      {kind === "event" ? (
        <>
          <Field label={tr("Kellaaeg", "Time")} value={time} onChangeText={setTime} placeholder={tr("nt 15:00–15:45", "e.g. 15:00–15:45")} maxLength={20} />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Switch value={weekly} onValueChange={setWeekly} trackColor={{ true: C.lake, false: C.line }} accessibilityLabel={tr("Iga nädal", "Every week")} />
            <T>{tr("Iga nädal samal päeval", "Every week on the same day")}</T>
          </View>
        </>
      ) : null}

      {kind !== "event" ? <LinksField links={links} setLinks={setLinks} /> : null}

      <Btn title={tr("Lisa plaani", "Add to plan")} onPress={submit} />
    </Card>
  );
}

export function PlannedList() {
  const { state, day, removeAssignment, removeEvent } = useStore();
  const [confirm, setConfirm] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [fixing, setFixing] = useState<string | null>(null);
  const list = [...state.assignments]
    .filter((a) => diffDays(day, a.due) >= -1)
    .sort((a, b) => a.due.localeCompare(b.due));
  const kindLabel: Record<Kind, string> = { homework: tr("Kodune töö", "Homework"), project: tr("Suur töö", "Big task"), test: tr("Kontrolltöö", "Test"), book: tr("Raamat", "Book"), retake: tr("Järeltöö", "Retake") };
  return (
    <Card style={{ gap: 0, paddingVertical: 6 }}>
      {!list.length && !state.events.length ? <Muted style={{ paddingVertical: 10 }}>{tr("Plaanis pole veel midagi.", "Nothing in the plan yet.")}</Muted> : null}
      {list.map((a, i) => {
        const steps = stepsOf(a).filter((x) => !state.excused[x.id]);
        const done = steps.filter((x) => state.done[x.id]).length;
        return (
          <View key={a.id} style={[st.prow, i > 0 && st.rowLine]}>
            <View style={{ flex: 1, gap: 2 }}>
              <T>
                {a.subject}: {a.kind === "book" ? `${a.title}, ${tr("lk", "p.")} ${a.pageFrom}–${a.pageTo}` : a.kind === "retake" ? (a.wrong?.length && !a.review?.length ? `${tr("järeltöö", "retake")}, ${numList(a.wrong)}` : tr("järeltöö", "retake")) : a.title}
              </T>
              <Muted>
                {kindLabel[a.kind]} · {relDate(a.due, day)} · {done} / {steps.length} {tr("sammu tehtud", "steps done")}
                {a.source === "sample" ? tr(" · näidis", " · sample") : ""}
              </Muted>
              <LinkList links={[...new Set([...(a.links ?? []), ...findLinks(a.note ?? "")])]} />
              {fixing === a.id ? (
                <EntryEditor a={a} onDone={() => setFixing(null)} />
              ) : (
                <Pressable accessibilityRole="button" accessibilityLabel={`${tr("Muuda", "Edit")}: ${a.subject}`} onPress={() => setFixing(a.id)} style={{ minHeight: 36, justifyContent: "center" }}>
                  <T style={{ color: C.lakeInk, fontSize: 15 }} bold>{tr("Muuda", "Edit")}</T>
                </Pressable>
              )}
              {a.kind === "homework" && READING.test(a.title) && diffDays(day, a.due) >= 2 ? (
                editing === a.id ? (
                  <PagesAsk a={a} compact onDone={() => setEditing(null)} />
                ) : (
                  <Pressable accessibilityRole="button" onPress={() => setEditing(a.id)} style={{ minHeight: 36, justifyContent: "center" }}>
                    <T style={{ color: C.lakeInk, fontSize: 15 }} bold>{tr("＋ Lisa leheküljed", "＋ Add pages")}</T>
                  </Pressable>
                )
              ) : null}
              {a.kind === "test" || a.kind === "retake" ? (
                editing === a.id ? (
                  <ReviewEditor a={a} onDone={() => setEditing(null)} />
                ) : (
                  <Pressable accessibilityRole="button" onPress={() => setEditing(a.id)} style={{ minHeight: 36, justifyContent: "center" }}>
                    <T style={{ color: C.lakeInk, fontSize: 15 }} bold>
                      {a.review?.length ? `${a.review.every((x) => /^\d+$/.test(x)) ? tr("Kordamisülesandeid", "Revision problems") : tr("Kordamisküsimusi", "Revision questions")} ${a.review.length} · ${tr("muuda", "edit")}` : tr("＋ Lisa kordamisküsimused", "＋ Add revision questions")}
                    </T>
                  </Pressable>
                )
              ) : null}
            </View>
            {confirm === a.id ? (
              <Btn small kind="danger" title={tr("Jah, eemalda", "Yes, remove")} onPress={() => { removeAssignment(a.id); setConfirm(null); }} />
            ) : (
              <Btn small kind="ghost" title={tr("Eemalda", "Remove")} onPress={() => setConfirm(a.id)} />
            )}
          </View>
        );
      })}
      {state.events.map((e, i) => (
        <View key={e.id} style={[st.prow, (i > 0 || list.length > 0) && st.rowLine]}>
          <View style={{ flex: 1, gap: 2 }}>
            <T>{e.title}</T>
            <Muted>
              {e.activity ? tr("Oma asi", "Own thing") : tr("Kohustuslik", "Required")} · {e.weekly ? `${tr("iga", "every")} ${weekdayNames()[(new Date(e.day + "T12:00").getDay() + 6) % 7]}` : shortDate(e.day)} {e.time}
            </Muted>
          </View>
          <Btn small kind="ghost" title={tr("Eemalda", "Remove")} onPress={() => removeEvent(e.id)} />
        </View>
      ))}
    </Card>
  );
}

function ReviewFields({ review, setReview, from, setFrom }: { review: string; setReview: (v: string) => void; from: string; setFrom: (v: string) => void }) {
  const fx = useCelebrate();
  const [busy, setBusy] = useState(false);
  const items = parseReview(review);
  const numeric = items.length > 0 && items.every((x) => /^\d+$/.test(x));
  // read questions from a screenshot / photo or the clipboard, then show them one per line to check
  const take = (raw: string | null) => {
    if (raw === null) return;
    if (!raw.trim()) return fx.toast(tr("Vajuta kasti „Või kirjuta“ ja kleebi seal (Ctrl+V või pikk vajutus).", "Tap the box “Or type” and paste there (Ctrl+V or long press)."));
    const got = parseReview(raw);
    if (!got.length) return fx.toast(tr("Küsimusi ei leidnud. Proovi teist pilti või kirjuta need.", "No questions found. Try another picture or type them."));
    setReview(got.every((x) => /^\d+$/.test(x)) ? rangeText(got) : got.join("\n"));
    fx.toast(tr(`Leidsin ${got.length}. Vaata üle.`, `Found ${got.length}. Check them.`));
  };
  return (
    <View style={{ gap: 8 }}>
      <T style={{ color: C.muted, fontSize: 14 }}>{tr("Kordamisküsimused või -ülesanded (kui õpetaja andis)", "Revision questions or problems (if the teacher gave any)")}</T>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        {canReadImages ? (
          <Btn
            small
            kind="ghost"
            title={busy ? tr("Loen…", "Reading…") : tr("Ekraanipildilt", "From a screenshot")}
            disabled={busy}
            onPress={async () => {
              setBusy(true);
              try { take(await textFromScreenshots()); } catch { fx.toast(tr("Pilti ei saanud lugeda.", "Could not read the picture.")); }
              setBusy(false);
            }}
          />
        ) : null}
        <Btn small kind="ghost" title={tr("Kleebi", "Paste")} onPress={async () => take(await readClipboard())} />
      </View>
      <Field
        label={tr("Või kirjuta", "Or type")}
        value={review}
        onChangeText={setReview}
        placeholder={tr("nt 1–12, 15\nvõi iga küsimus eraldi real", "e.g. 1–12, 15\nor each question on its own line")}
        multiline
        style={{ flex: 0 }}
        inputStyle={{ minHeight: 70, maxHeight: 260, textAlignVertical: "top" }}
        maxLength={6000}
      />
      <Field style={{ flex: 0 }} label={tr("Kust need on? (valikuline)", "Where are they from? (optional)")} value={from} onChangeText={setFrom} placeholder={tr("nt Kordamisleht, töövihik lk 45", "e.g. Revision sheet, workbook p. 45")} maxLength={200} />
      {items.length ? (
        <Muted>{numeric ? tr(`${items.length} ülesannet`, `${items.length} problems`) : tr(`${items.length} küsimust`, `${items.length} questions`)}. TASA jagab need kordamise sammudele järjest. Pilt jääb telefoni.</Muted>
      ) : null}
    </View>
  );
}

function ReviewEditor({ a, onDone }: { a: import("../types").Assignment; onDone: () => void }) {
  const { setReview } = useStore();
  const fx = useCelebrate();
  const numeric = (a.review ?? []).every((x) => /^\d+$/.test(x));
  const [text, setText] = useState(numeric ? rangeText(a.review ?? []) : (a.review ?? []).join("\n"));
  const [from, setFrom] = useState(a.note ?? "");
  return (
    <View style={{ gap: 8, marginTop: 6 }}>
      <ReviewFields review={text} setReview={setText} from={from} setFrom={setFrom} />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Btn small title={tr("Salvesta", "Save")} onPress={() => { setReview(a.id, parseReview(text), from.trim()); fx.toast(tr("Salvestatud.", "Saved.")); onDone(); }} />
        <Btn small kind="ghost" title={tr("Tühista", "Cancel")} onPress={onDone} />
      </View>
    </View>
  );
}

function TodayExcuse() {
  const { state, day, toggleExcuse } = useStore();
  const items = dayItems(state, day);
  return (
    <Card style={{ gap: 0, paddingVertical: 6 }}>
      <Muted style={{ paddingVertical: 8 }}>{tr("Kui laps on haige, saad sammu vabandada. See ei loe siis päeva tulemuse sisse.", "If the child is ill, you can excuse a step. It then doesn't count in the day's result.")}</Muted>
      {!items.length ? <Muted style={{ paddingBottom: 8 }}>{tr("Täna pole samme.", "No steps today.")}</Muted> : null}
      {items.map((x) => (
        <View key={x.id} style={[st.prow, st.rowLine]}>
          <View style={{ flex: 1, gap: 2 }}>
            <T>{x.title}</T>
            <Muted>{x.excused ? tr("Vabandatud", "Excused") : x.done ? tr("Tehtud ✓", "Done ✓") : tr("Tegemata", "Not done")}</Muted>
          </View>
          <Btn small kind="ghost" title={x.excused ? tr("Taasta", "Restore") : tr("Vabanda", "Excuse")} onPress={() => toggleExcuse(x.id)} />
        </View>
      ))}
    </Card>
  );
}

const PRESETS = (): Omit<RewardConfig, "since">[] => [
  { on: true, name: tr("Ekraaniaeg", "Screen time"), unit: tr("minutit", "minutes"), per: "step", amount: 10, goal: 0, bonus: 30 },
  { on: true, name: tr("Filmiõhtu vanemaga", "Movie night with a parent"), unit: tr("tähte", "stars"), per: "step", amount: 1, goal: 30, bonus: 0 },
  { on: true, name: tr("Pereretk aasta lõpus", "Family trip at the end of the year"), unit: tr("tähte", "stars"), per: "day", amount: 1, goal: 120, bonus: 2 },
];

function RewardSettings() {
  const { state, day, saveReward, pay } = useStore();
  const fx = useCelebrate();
  const r = state.reward;
  const [f, setF] = useState({ ...r, amount: String(r.amount), goal: String(r.goal), bonus: String(r.bonus) });
  const sum = rewardSummary(state, day);
  const num = (v: string) => Math.max(0, Math.min(10000, parseInt(v || "0", 10) || 0));
  const save = (o?: Omit<RewardConfig, "since">) => {
    const next = o ?? { on: f.on, name: f.name.trim() || tr("Preemia", "Reward"), unit: f.unit.trim() || "punkti", per: f.per, amount: num(f.amount), goal: num(f.goal), bonus: num(f.bonus) };
    saveReward(next);
    if (o) setF({ ...o, since: r.since, amount: String(o.amount), goal: String(o.goal), bonus: String(o.bonus) });
    fx.toast(tr("Salvestatud.", "Saved."));
  };
  const reached = r.goal > 0 && sum.balance >= r.goal;
  return (
    <Card>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Switch
          value={f.on}
          onValueChange={(on) => {
            setF({ ...f, on });
            saveReward({ ...r, on });
          }}
          trackColor={{ true: C.lake, false: C.line }}
          accessibilityLabel={tr("Preemia on sees", "Reward is on")}
        />
        <T bold>{tr("Preemia on sees", "Reward is on")}</T>
      </View>
      {!f.on ? <Muted>{tr("Laps näeb ainult edenemist ja tähistusi.", "The child sees only progress and celebrations.")}</Muted> : (
        <>
          <Row>
            <Field label={tr("Mis on preemia?", "What is the reward?")} value={f.name} onChangeText={(name) => setF({ ...f, name })} placeholder={tr("nt Ekraaniaeg", "e.g. Screen time")} maxLength={30} />
            <Field label={tr("Ühik", "Unit")} value={f.unit} onChangeText={(unit) => setF({ ...f, unit })} placeholder={tr("nt minutit", "e.g. minutes")} maxLength={12} style={{ maxWidth: 130 }} />
          </Row>
          <Choice
            label={tr("Mille eest?", "For what?")}
            value={f.per}
            onChange={(per) => setF({ ...f, per })}
            options={[
              { value: "step", label: tr("iga tehtud samm", "every step done") },
              { value: "day", label: tr("terve päev tehtud samal päeval", "whole day done on the day") },
            ]}
          />
          <Row>
            <Field label={`${tr("Kui palju", "How many")} (${f.unit || tr("ühikut", "units")})`} value={f.amount} onChangeText={(amount) => setF({ ...f, amount })} keyboardType="number-pad" maxLength={5} />
            <Field label={tr("Eesmärk (0 = pole)", "Goal (0 = none)")} value={f.goal} onChangeText={(goal) => setF({ ...f, goal })} keyboardType="number-pad" maxLength={5} />
            <Field label={tr("Nädala boonus", "Weekly bonus")} value={f.bonus} onChangeText={(bonus) => setF({ ...f, bonus })} keyboardType="number-pad" maxLength={5} />
          </Row>
          <Muted>{tr("Nädala boonus tuleb, kui iga päev esmaspäevast pühapäevani said tehtud samal päeval.", "The weekly bonus comes when every day from Monday to Sunday was done on the day.")}</Muted>
          <Btn small title={tr("Salvesta preemia", "Save reward")} onPress={() => save()} />
          <Muted>
            {tr("Proovi:", "Try:")}{" "}
            {PRESETS().map((p) => (
              <Text key={p.name} onPress={() => save(p)} style={{ color: C.lakeInk, textDecorationLine: "underline" }} accessibilityRole="button">
                {p.name} · {p.unit}{"   "}
              </Text>
            ))}
          </Muted>
          <View style={[st.prow, st.rowLine]}>
            <T style={{ flex: 1 }}>
              {r.goal > 0 ? `${tr("Kogutud", "Collected")}: ${sum.balance} / ${r.goal} ${r.unit}` : `${tr("Välja andmata", "Not yet given")}: ${sum.balance} ${r.unit}`}
            </T>
            {r.goal > 0 && !reached ? (
              <Muted>{tr("Veel kogumisel", "Still collecting")}</Muted>
            ) : (
              <Btn
                small
                title={r.goal > 0 ? tr("Preemia antud", "Reward given") : tr("Märgi antuks", "Mark as given")}
                disabled={sum.balance <= 0}
                onPress={() => {
                  const amt = r.goal > 0 ? r.goal : sum.balance;
                  pay(amt, r.goal > 0 ? tr(`${r.name} antud`, `${r.name} given`) : tr(`Välja antud ${amt} ${r.unit}`, `Gave ${amt} ${r.unit}`));
                  fx.toast(tr("Salvestatud.", "Saved."));
                }}
              />
            )}
          </View>
          {state.payouts.length ? (
            <Muted>{state.payouts.slice(0, 5).map((p) => `${shortDate(p.day)}: ${p.note}`).join("\n")}</Muted>
          ) : null}
        </>
      )}
    </Card>
  );
}

function Settings() {
  const { state, parentUpdate, setPin, setReminder } = useStore();
  const fx = useCelebrate();
  const [name, setName] = useState(state.child.name);
  const [grade, setGrade] = useState(state.child.grade);
  const [pin1, setPin1] = useState("");
  return (
    <Card>
      <Field label={tr("Õpilase nimi (ees- ja perenimi)", "Student's name (first and last)")} value={name} onChangeText={setName} maxLength={80} autoCapitalize="words" autoComplete="name" textContentType="name" style={{ flexGrow: 0, flexShrink: 0, flexBasis: "auto" }} />
      <Field label={tr("Klass", "Class / grade")} value={grade} onChangeText={setGrade} maxLength={10} style={{ flexGrow: 0, flexShrink: 0, flexBasis: "auto", maxWidth: 140 }} />
      <Choice
        label={tr("Meeldetuletus: lisa homsed kodutööd", "Reminder: add tomorrow's homework")}
        value={state.reminder?.on ? state.reminder.hour : 0}
        onChange={async (hour) => {
          const ok = hour === 0 ? false : await askNotifications();
          setReminder({ on: ok, hour: hour || state.reminder?.hour || 17, asked: true });
          if (hour && !ok) fx.toast(tr("Teavitused on telefonis välja lülitatud. Luba need telefoni seadetes.", "Notifications are turned off on the phone. Allow them in the phone settings."));
        }}
        options={[
          { value: 0, label: tr("Väljas", "Off") },
          ...[16, 17, 18, 19].map((h) => ({ value: h, label: tr(`kell ${h}`, `at ${h}:00`) })),
        ]}
      />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Switch
          value={state.studentRetakeDate !== false}
          onValueChange={(on) => parentUpdate((s) => ({ ...s, studentRetakeDate: on }))}
          trackColor={{ true: C.lake, false: C.line }}
          accessibilityLabel={tr("Õpilane lisab ise järeltöö aja", "The student adds the retake date")}
        />
        <View style={{ flex: 1 }}>
          <T>{tr("Õpilane lisab ise järeltöö aja", "The student adds the retake date")}</T>
          <Muted>{tr("Kui õpilane on õpetajaga kokku leppinud, valib ta päeva ise. Hinnet ta ei näe.", "When the student has agreed it with the teacher, they pick the day themselves. They don't see the grade.")}</Muted>
        </View>
      </View>
      <Choice
        label={tr("Õppimise aeg päevas (umbes)", "Study time per day (about)")}
        value={state.budget}
        onChange={(budget) => parentUpdate((s) => ({ ...s, budget }))}
        options={BUDGETS.map((m) => ({ value: m, label: `${m} min` }))}
      />
      <Muted>{tr("TASA jagab sammud päevade peale nii, et päeva kokku tuleks umbes nii palju. Õpilane seda numbrit tänases vaates ei näe.", "TASA spreads the steps so each day comes to about this much. The student doesn't see this number in the Today view.")}</Muted>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Switch
          value={!!state.studentBudget}
          onValueChange={(on) => parentUpdate((s) => ({ ...s, studentBudget: on }))}
          trackColor={{ true: C.lake, false: C.line }}
          accessibilityLabel={tr("Õpilane valib ise päeva õppimise aja", "The student chooses their daily study time")}
        />
        <View style={{ flex: 1 }}>
          <T>{tr("Õpilane valib ise päeva õppimise aja", "The student chooses their daily study time")}</T>
          <Muted>{tr("Sobib vanemale õpilasele. Valik on vaates „Nädal“.", "Suits an older student. The choice is in the Week view.")}</Muted>
        </View>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Switch
          value={!!state.studentEdits}
          onValueChange={(on) => parentUpdate((s) => ({ ...s, studentEdits: on }))}
          trackColor={{ true: C.lake, false: C.line }}
          accessibilityLabel={tr("Õpilane lisab ja muudab ise kodutöid", "The student adds and edits homework")}
        />
        <View style={{ flex: 1 }}>
          <T>{tr("Õpilane lisab ja muudab ise kodutöid", "The student adds and edits homework")}</T>
          <Muted>{tr("Sobib alates 13. eluaastast. Õpilane saab vaates „Nädal“ ülesandeid lisada, tähtaegu ja linke muuta ilma PIN-koodita. Preemia, seaded ja lapsevanema vaade jäävad PIN-koodi taha.", "Suits ages 13 and up. In the Week view the student can add tasks and change deadlines and links without the PIN. The reward, settings and parent view stay behind the PIN.")}</Muted>
        </View>
      </View>
      <Btn
        small
        kind="ghost"
        title={tr("Salvesta nimi ja klass", "Save name and class")}
        onPress={() => {
          parentUpdate((s) => ({ ...s, child: { name: name.trim() || s.child.name, grade: grade.trim() } }));
          fx.toast(tr("Salvestatud.", "Saved."));
        }}
      />
      <Row style={{ alignItems: "flex-end" }}>
        <Field label={tr("Uus PIN-kood (4 numbrit)", "New PIN (4 digits)")} value={pin1} onChangeText={(v) => setPin1(v.replace(/\D/g, "").slice(0, 4))} keyboardType="number-pad" secureTextEntry maxLength={4} />
        <Btn
          small
          kind="ghost"
          title={tr("Muuda PIN", "Change PIN")}
          disabled={pin1.length !== 4}
          onPress={async () => {
            await setPin(pin1);
            setPin1("");
            fx.toast(tr("PIN-kood muudetud.", "PIN changed."));
          }}
        />
      </Row>
    </Card>
  );
}

/**
 * Only when the student chose tr("Jah, las lapsevanem teab", "Yes, let my parent know") after many very hard days.
 * One sentence and gentle tips; the student's daily answers are never shown here.
 */
function MoodNoteNotice() {
  const { state, clearShare } = useStore();
  if (!state.moodNote) return null;
  const name = state.child.name.split(/\s+/)[0] || tr("Õpilane", "Student");
  return (
    <Card style={{ marginTop: 14, gap: 6, borderWidth: 2, borderColor: C.sun }}>
      <T bold>{tr(`${name} soovis, et sa teaksid: viimased nädalad on olnud rasked.`, `${name} wanted you to know: the last few weeks have been hard.`)}</T>
      <Muted>{tr(`${name} otsustas ise, et sa seda näed (${shortDate(state.moodNote.day)}). Muid vastuseid TASA sulle ei näita.`, `${name} decided that you see this (${shortDate(state.moodNote.day)}). TASA shows you no other answers.`)}</Muted>
      {[
        tr("Küsi rahulikult, kuidas tal läheb, ja kuula. Hinnetest ja tegemata töödest räägi mõni teine kord.", "Calmly ask how they are doing, and listen. Talk about grades and missed work another time."),
        tr("Vaadake koos, kas plaan on liiga täis. Päeva õppeaega saad muuta allpool „Seaded“ juures.", "Look together whether the plan is too full. You can change the daily study time below under “Settings”."),
        tr("Kui raskus jääb, räägi klassijuhataja või kooli tugispetsialistiga.", "If it stays hard, talk to the class teacher or the school support staff."),
        tr("Nõu saad ka Peaasjad.ee-st ja Lasteabist (116 111, tasuta, ööpäev läbi).", "You can also get advice from Peaasjad.ee and Lasteabi (116 111, free, day and night)."),
      ].map((t) => (
        <T key={t} style={{ fontSize: 15, lineHeight: 22 }}>• {t}</T>
      ))}
      <Pressable accessibilityRole="link" onPress={() => Linking.openURL(privacyUrl()).catch(() => {})} style={{ minHeight: 44, justifyContent: "center" }}>
        <T style={{ fontSize: 15, color: C.lake, textDecorationLine: "underline" }}>{tr("Privaatsustingimused (tasaplan.ee)", "Privacy policy (tasaplan.ee)")}</T>
      </Pressable>
      <Btn small kind="ghost" title={tr("Selge, loetud", "OK, read")} onPress={clearShare} style={{ marginTop: 4 }} />
    </Card>
  );
}

/** Once after an update: what changed in this version. */
function WhatsNewNotice() {
  const { state, parentUpdate } = useStore();
  if (state.seenVersion === APP_VERSION) return null;
  const r = CHANGELOG[0];
  return (
    <Card style={{ marginTop: 14, gap: 6, borderWidth: 2, borderColor: C.lake }}>
      <T bold>{tr(`TASA uuenes (versioon ${r.version}). Mis on uut:`, `TASA was updated (version ${r.version}). What's new:`)}</T>
      {changesFor(r).map((c) => (
        <T key={c} style={{ fontSize: 15, lineHeight: 22 }}>• {c}</T>
      ))}
      <Btn small kind="ghost" title={tr("Selge", "OK")} onPress={() => parentUpdate((s) => ({ ...s, seenVersion: APP_VERSION }))} style={{ marginTop: 4 }} />
    </Card>
  );
}

/** Every version's changes, newest first. */
function WhatsNew() {
  const [all, setAll] = useState(false);
  const list = all ? CHANGELOG : CHANGELOG.slice(0, 1);
  return (
    <Card style={{ gap: 6 }}>
      <Muted>{tr(`Sinu versioon: ${APP_VERSION}. Uue versiooni saad App Store’ist, TestFlightist või Google Playst.`, `Your version: ${APP_VERSION}. Get new versions from the App Store, TestFlight or Google Play.`)}</Muted>
      {list.map((r) => (
        <View key={r.version} style={{ gap: 4, marginTop: 4 }}>
          <T bold>
            {r.version} <T style={{ color: C.muted, fontSize: 14 }}>· {r.date}</T>
          </T>
          {changesFor(r).map((c) => (
            <T key={c} style={{ fontSize: 15, lineHeight: 22 }}>• {c}</T>
          ))}
        </View>
      ))}
      {CHANGELOG.length > 1 ? <Btn small kind="ghost" title={all ? tr("Näita ainult viimast", "Show only the latest") : tr("Näita varasemaid", "Show earlier")} onPress={() => setAll(!all)} style={{ marginTop: 4 }} /> : null}
    </Card>
  );
}

function Privacy() {
  const { wipe } = useStore();
  const [sure, setSure] = useState(false);
  return (
    <Card style={{ gap: 6 }}>
      {[
        tr("Lapsevanem annab nõusoleku. Lapsevanema vaade on PIN-koodi taga.", "The parent gives consent. The parent view is behind a PIN."),
        tr("Kõik andmed on ainult selles telefonis. TASA ei saada neid kuhugi. Androidis ei lähe need Google'i automaatsesse varukoopiasse. iPhone'is võib telefoni enda iCloudi varukoopia need sisaldada, kui see on sisse lülitatud.", "All data is only on this phone. TASA does not send it anywhere. On Android it is not included in Google's automatic backup. On iPhone, the phone's own iCloud backup may include it if that is turned on."),
        tr("E-päeviku parooli ei küsita kunagi. Ülesanded lisad sina e-päevikust: ekraanipildiga, kopeerides või käsitsi.", "The e-diary password is never asked for. You add tasks from the e-diary: by screenshot, by copying or by hand."),
        tr("Õpetajad ei näe midagi. Diagnoose ei salvestata.", "Teachers see nothing. No diagnoses are stored."),
        tr("Õpilase enesetunde vastuseid sa ei näe. Kui õpilane on kahe nädala jooksul mitu korda valinud „Väga raske“, küsib TASA temalt, kas ta tahab, et sa teaksid. Ainult kui ta ütleb jah, näed siin üht lauset: viimased nädalad on olnud rasked.", "You don't see the student's mood answers. If the student has picked “Very hard” several times within two weeks, TASA asks them whether they want you to know. Only if they say yes, you see one sentence here: the last few weeks have been hard."),
        tr("Kui kustutad TASA telefonist, kaovad ka TASA andmed. TASA-l pole serverit, kust neid tagasi saaks. Et andmed alles jääksid (ka uue telefoni jaoks), salvesta allpool varukoopia fail.", "If you delete TASA from the phone, its data is gone too. TASA has no server to get it back from. To keep the data (also for a new phone), save a backup file below."),
        tr("Rakenduse uuendamine andmeid ei kustuta. Androidis ei kustuta neid ka „Tühjenda vahemälu“, aga rakenduse andmete või salvestusruumi kustutamine kustutab.", "Updating the app does not delete data. On Android “Clear cache” doesn't either, but clearing the app's data or storage does."),
      ].map((t) => (
        <T key={t} style={{ fontSize: 15, lineHeight: 22 }}>• {t}</T>
      ))}
      <Backup />
      {sure ? (
        <View style={{ gap: 8, marginTop: 6 }}>
          <T bold>{tr("Kas kustutada kõik TASA andmed sellest telefonist? Seda ei saa tagasi võtta.", "Delete all TASA data from this phone? This cannot be undone.")}</T>
          <Row>
            <Btn small kind="danger" title={tr("Jah, kustuta kõik", "Yes, delete everything")} onPress={wipe} />
            <Btn small kind="ghost" title={tr("Ei", "No")} onPress={() => setSure(false)} />
          </Row>
        </View>
      ) : (
        <Btn small kind="ghost" title={tr("Kustuta kõik andmed", "Delete all data")} onPress={() => setSure(true)} style={{ marginTop: 6 }} />
      )}
    </Card>
  );
}

/** Save all data to a file the family keeps, or restore it (e.g. on a new phone). */
function Backup() {
  const { state, day, restore } = useStore();
  const fx = useCelebrate();
  const [found, setFound] = useState<Extract<Restored, { ok: true }> | null>(null);
  const save = async () => {
    try {
      const ok = await shareFile(backupName(state, day), makeBackup(state, day, APP_VERSION));
      if (!ok) fx.toast(tr("Selles telefonis ei saa faili jagada.", "This phone can't share the file."));
    } catch {
      fx.toast(tr("Varukoopiat ei õnnestunud salvestada.", "Could not save the backup."));
    }
  };
  const open = async () => {
    try {
      const text = await pickTextFile();
      if (text === null) return;
      const r = readBackup(text, state, day);
      if (!r.ok) return fx.toast(r.why);
      setFound(r);
    } catch {
      fx.toast(tr("Faili ei õnnestunud lugeda.", "Could not read the file."));
    }
  };
  return (
    <View style={{ gap: 8, marginTop: 10 }}>
      <T bold>{tr("Varukoopia", "Backup")}</T>
      <Muted>
        {tr("Salvesta kõik TASA andmed ühte faili ja hoia seda, kus soovid (nt Failid, oma pilv või e-post iseendale). Uues telefonis seadista TASA, siis vali „Taasta failist“. PIN-koodi ja õpilase enesetunde vastuseid faili ei panda. Fail on sinu oma: TASA ei saada seda kuhugi.", "Save all TASA data in one file and keep it where you like (e.g. Files, your own cloud or an email to yourself). On a new phone, set up TASA, then choose “Restore from file”. The PIN and the student's mood answers are not put in the file. The file is yours: TASA does not send it anywhere.")}
      </Muted>
      {found ? (
        <View style={{ gap: 8 }}>
          <T>
            {tr(
              `Varukoopia ${shortDate(found.savedOn)}: ${found.state.child.name}, ${found.tasks} ülesannet. Kas asendada selle telefoni TASA andmed varukoopiaga? PIN-kood jääb samaks.`,
              `Backup ${shortDate(found.savedOn)}: ${found.state.child.name}, ${found.tasks} tasks. Replace the TASA data on this phone with the backup? The PIN stays the same.`,
            )}
          </T>
          <Row>
            <Btn
              small
              kind="danger"
              title={tr("Jah, taasta", "Yes, restore")}
              onPress={() => {
                restore(found.state);
                setFound(null);
                fx.toast(tr("Andmed taastatud.", "Data restored."));
              }}
            />
            <Btn small kind="ghost" title={tr("Ei", "No")} onPress={() => setFound(null)} />
          </Row>
        </View>
      ) : (
        <Row style={{ flexWrap: "wrap" }}>
          <Btn small title={tr("Salvesta varukoopia", "Save backup")} onPress={save} />
          <Btn small kind="ghost" title={tr("Taasta failist", "Restore from file")} onPress={open} />
        </Row>
      )}
    </View>
  );
}

function ParentHome({ onLock }: { onLock: () => void }) {
  const { state, day, removePendingRetake } = useStore();
  const fx = useCelebrate();
  const [prefill, setPrefill] = useState<{ kind: Kind; subject: string; title?: string; n: number } | undefined>();
  const w = weekStats(state, day);
  const pct = w.stepsPlanned ? Math.round((w.stepsDone / w.stepsPlanned) * 100) : 0;
  return (
    <View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <H size={36}>{tr("Lapsevanem", "Parent")}</H>
        <Btn small kind="ghost" title={tr("Lukusta", "Lock")} onPress={onLock} />
      </View>
      <Muted style={{ fontSize: 16 }}>{tr("Laps seda vaadet ei näe. Hindeid näed e-päevikust, TASA näitab pingutust.", "The child doesn't see this view. You see grades in the e-diary; TASA shows effort.")}</Muted>
      <MoodNoteNotice />
      <WhatsNewNotice />

      <Section>{tr("See nädal", "This week")}</Section>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        <Stat n={`${pct}%`} l={tr("sammudest tehtud", "of steps done")} />
        <Stat n={String(w.minutes)} l={tr("minutit õpitud", "minutes studied")} />
        <Stat n={String(w.daysOpened)} l={tr("päeva avatud", "days opened")} />
        <Stat n={String(w.missedDeadlines)} l={tr("tähtaega mööda", "deadlines missed")} />
      </View>

      <Section>{tr("Lisa e-päevikust", "Add from e-diary")}</Section>
      <PasteImport
        onRetake={(subject) => {
          setPrefill((p) => ({ kind: "retake", subject, n: (p?.n ?? 0) + 1 }));
          fx.toast(tr("Järeltöö on all valmis: vali kuupäev ja lisa kordamisküsimused, kui need on.", "The retake is ready below: pick the date and add revision questions if there are any."));
        }}
        onHomework={(subject, title) => {
          setPrefill((p) => ({ kind: "homework", subject, title, n: (p?.n ?? 0) + 1 }));
          fx.toast(tr("Ülesanne on all valmis: vali tähtajaks järgmine tund.", "The task is ready below: pick the next lesson as the deadline."));
        }}
      />

      {(state.pendingRetakes ?? []).length ? (
        <>
          <Section>{tr("Järeltöö vajalik, kuupäev teadmata", "Retake needed, date unknown")}</Section>
          <Card>
            {(state.pendingRetakes ?? []).map((r) => (
              <View key={r.id} style={[st.prow, { justifyContent: "space-between" }]}>
                <T style={{ flex: 1, fontSize: 16 }}>{r.subject}</T>
                <Btn
                  small
                  title={tr("Lisa kuupäev", "Add date")}
                  onPress={() => {
                    setPrefill((p) => ({ kind: "retake", subject: r.subject, n: (p?.n ?? 0) + 1 }));
                    fx.toast(tr("Järeltöö on all valmis: vali kuupäev ja lisa kordamisküsimused, kui need on.", "The retake is ready below: pick the date and add revision questions if there are any."));
                  }}
                />
                <Btn small kind="ghost" title={tr("Eemalda", "Remove")} onPress={() => removePendingRetake(r.id)} />
              </View>
            ))}
          </Card>
        </>
      ) : null}

      <Section>{tr("Lisa plaani", "Add to plan")}</Section>
      <AddForm key={prefill?.n ?? 0} prefill={prefill} />

      <Section>{tr("Plaanis", "In the plan")}</Section>
      <PlannedList />

      <Section>{tr("Tänased sammud", "Today's steps")}</Section>
      <TodayExcuse />

      <Section>{tr("Preemia", "Reward")}</Section>
      <RewardSettings />

      <Section>{tr("Seaded", "Settings")}</Section>
      <Settings />

      <Section>{tr("Tunniplaan", "Timetable")}</Section>
      <Timetable />

      <Section>{tr("Andmed ja privaatsus", "Data and privacy")}</Section>
      <Privacy />

      <Section>{tr("Mis on uut", "What's new")}</Section>
      <WhatsNew />
    </View>
  );
}

function Timetable() {
  const { state, parentUpdate, renameSubject } = useStore();
  const fx = useCelebrate();
  const subjects = knownSubjects(state);
  const [edit, setEdit] = useState<{ from: string; to: string } | null>(null);
  const [found, setFound] = useState<(FoundSubject & { on: boolean })[] | null>(null);
  const [busy, setBusy] = useState(false);
  const fromShot = async () => {
    setBusy(true);
    try {
      const pieces = await piecesFromScreenshots();
      if (pieces) {
        const r = readTimetable(pieces, subjects);
        if (!r.length) fx.toast(tr("Tunniplaani ei leidnud. Pildil peavad olema nädalapäevad (E, T, K… või Esmaspäev…).", "No timetable found. The picture must show the weekdays (Mon, Tue… or E, T, K…)."));
        else setFound(r.map((x) => ({ ...x, on: x.known })));
      }
    } catch {
      fx.toast(tr("Pilti ei õnnestunud lugeda.", "Could not read the picture."));
    }
    setBusy(false);
  };
  const saveFound = () => {
    const chosen = (found ?? []).filter((x) => x.on);
    parentUpdate((s) => chosen.reduce((acc, x) => setDays(acc, x.name, x.days), s));
    fx.toast(chosen.length === 1 ? tr("1 aine tunnipäevad salvestatud.", "Lesson days saved for 1 subject.") : tr(`${chosen.length} aine tunnipäevad salvestatud.`, `Lesson days saved for ${chosen.length} subjects.`));
    setFound(null);
  };
  const count = (sub: string) => state.assignments.filter((a) => a.subject.toLowerCase() === sub.toLowerCase()).length;
  const save = () => {
    if (!edit) return;
    const to = edit.to.trim();
    if (!to) return fx.toast(tr("Kirjuta aine nimi.", "Write the subject name."));
    const into = subjects.find((x) => x.toLowerCase() === to.toLowerCase() && x.toLowerCase() !== edit.from.toLowerCase());
    renameSubject(edit.from, to);
    fx.toast(into ? `${tr("Liidetud", "Merged")}: ${edit.from} → ${into}` : `${tr("Nimi muudetud", "Name changed")}: ${to}`);
    setEdit(null);
  };
  return (
    <Card>
      <Muted>
        {tr("TASA õpib tunnipäevad kodutööde tähtaegadest. Kontrolli ja paranda vajadusel: siis saab tegemata töö tähtajaks järgmise tunni. Kui aine nimi on valesti loetud, vajuta nimele ja paranda see. Kui kirjutad olemasoleva aine nime, liidetakse need kokku.", "TASA learns the lesson days from homework deadlines. Check and fix them if needed: then missed work gets the next lesson as its deadline. If a subject name was misread, tap the name and fix it. If you write the name of an existing subject, the two are merged.")}
      </Muted>
      {canReadImages && !found ? (
        <Btn small kind="ghost" title={busy ? tr("Loen…", "Reading…") : tr("Lisa tunniplaan ekraanipildilt", "Add timetable from a screenshot")} disabled={busy} onPress={fromShot} />
      ) : null}
      {found ? (
        <View style={{ gap: 6 }}>
          <T bold>{tr("Tunniplaanist leitud", "Found in the timetable")}</T>
          <Muted>{tr("Vali, mida salvestada. TASA-s olemas olevad ained on juba valitud. Pilt jääb telefoni.", "Choose what to save. Subjects already in TASA are selected. The picture stays on the phone.")}</Muted>
          {found.map((x, i) => (
            <Pressable
              key={x.name}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: x.on }}
              onPress={() => setFound(found.map((y, j) => (j === i ? { ...y, on: !y.on } : y)))}
              style={[st.prow, st.rowLine]}
            >
              <T style={{ fontSize: 18, width: 26, color: x.on ? C.lakeInk : C.muted }}>{x.on ? "☑" : "☐"}</T>
              <T style={{ flex: 1, fontSize: 15 }}>{x.name}</T>
              <Muted>{x.days.map((d) => weekdayShort()[d]).join(", ")}</Muted>
            </Pressable>
          ))}
          <Row>
            <Btn small title={tr("Salvesta", "Save")} onPress={saveFound} />
            <Btn small kind="ghost" title={tr("Loobu", "Cancel")} onPress={() => setFound(null)} />
          </Row>
        </View>
      ) : null}
      {subjects.length ? (
        subjects.map((sub) => {
          const { days, manual } = lessonDays(state, sub);
          if (edit && edit.from === sub) {
            const others = subjects.filter((x) => x !== sub);
            return (
              <View key={sub} style={[st.rowLine, { gap: 8, paddingVertical: 8 }]}>
                <Field
                  label={tr(`Aine nimi (${count(sub)} ülesannet)`, `Subject name (${count(sub)} tasks)`)}
                  value={edit.to}
                  onChangeText={(to) => setEdit({ ...edit, to })}
                  autoFocus
                  onSubmitEditing={save}
                />
                {others.length ? (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    <Muted>{tr("Või liida:", "Or merge:")}</Muted>
                    {others.map((o) => (
                      <Pressable key={o} onPress={() => setEdit({ ...edit, to: o })} accessibilityRole="button" style={st.chip}>
                        <T style={{ fontSize: 14 }}>{o}</T>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
                <Row>
                  <Btn small title={tr("Salvesta", "Save")} onPress={save} />
                  <Btn small kind="ghost" title={tr("Loobu", "Cancel")} onPress={() => setEdit(null)} />
                </Row>
              </View>
            );
          }
          return (
            <View key={sub} style={[st.prow, st.rowLine, { flexWrap: "wrap" }]}>
              <Pressable
                style={{ flex: 1, minWidth: 120 }}
                accessibilityRole="button"
                accessibilityLabel={`${tr("Muuda aine nime", "Rename subject")}: ${sub}`}
                onPress={() => setEdit({ from: sub, to: sub })}
              >
                <T style={{ fontSize: 15 }}>
                  {sub}
                  {!manual && days.length ? <T style={{ color: C.muted, fontSize: 13 }}> {tr("(tähtaegade järgi)", "(by deadline)")}</T> : null}
                  <T style={{ color: C.lakeInk, fontSize: 13 }}>  ✎</T>
                </T>
              </Pressable>
              <View style={{ flexDirection: "row", gap: 4 }}>
                {weekdayShort().slice(0, 5).map((w, i) => {
                  const on = days.includes(i);
                  return (
                    <Pressable
                      key={w}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={`${sub}: ${weekdayNames()[i]}`}
                      onPress={() => parentUpdate((s) => setDays(s, sub, on ? days.filter((x) => x !== i) : [...days, i]))}
                      style={[st.wd, on && { backgroundColor: C.lake, borderColor: C.lake }]}
                    >
                      <T bold style={{ fontSize: 14, color: on ? C.white : C.ink }}>{w}</T>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        })
      ) : (
        <Muted>{tr("Aineid veel pole. Need tulevad siia, kui lisad ülesandeid.", "No subjects yet. They appear here when you add tasks.")}</Muted>
      )}
    </Card>
  );
}

function Stat({ n, l }: { n: string; l: string }) {
  return (
    <Card style={{ flexBasis: "47%", flexGrow: 1, gap: 2, padding: 14 }}>
      <Text style={{ fontFamily: F.display, fontSize: 30, color: C.lakeInk }}>{n}</Text>
      <Muted>{l}</Muted>
    </Card>
  );
}

const st = StyleSheet.create({
  pin: {
    fontFamily: F.bodyBold,
    fontSize: 28,
    letterSpacing: 12,
    textAlign: "center",
    color: C.ink,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.paper,
    paddingVertical: 10,
    maxWidth: 220,
  },
  dayChip: { borderWidth: 2, borderColor: C.line, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8, minHeight: 44, justifyContent: "center", backgroundColor: C.card },
  prow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
  rowLine: { borderTopWidth: 1, borderTopColor: C.line },
  wd: { width: 34, height: 34, borderRadius: 9, borderWidth: 2, borderColor: C.line, alignItems: "center", justifyContent: "center", backgroundColor: C.card },
  chip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99, borderWidth: 1.5, borderColor: C.line, backgroundColor: C.card },
});
