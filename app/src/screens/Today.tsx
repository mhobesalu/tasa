import * as Haptics from "expo-haptics";
import React, { useEffect, useMemo, useState } from "react";
import { Linking, Modal, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { useCelebrate } from "../components/Celebrate";
import { DayPicker } from "../components/DayPicker";
import { LinkList, LinkText } from "../components/Links";
import { Btn, Card, Field, H, Muted, Pill, Section, T, Tick } from "../components/ui";
import { addDays, diffDays, longDate, mondayOf, weekdayShort, type Day } from "../dates";
import { dayFull, dayItems, rewardSummary, weekStillPossible, type TodayItem } from "../logic";
import { HELP_LINKS, MOODS, offerLighter, offerShare } from "../mood";
import { buildPlan, eventsOn, type DayEvent } from "../planner";
import { useStore } from "../store";
import { shortSubject } from "../subjects";
import { lessonsOn } from "../timetable";
import { C, F } from "../theme";
import { tr } from "../i18n";

const LINES = () => [tr("Boom! 🎉", "Boom! 🎉"), tr("Tubli!", "Well done!"), tr("Üks samm korras!", "One step done!"), tr("Sõudsid jälle natuke edasi.", "You rowed a little further again."), tr("Nii see käibki!", "That's how it's done!"), tr("Vaata, kui hästi läheb!", "Look how well it's going!"), tr("Super, järgmine!", "Great, next one!")];

export function tagFor(x: { kind: string; due: Day; leftover?: boolean; excused?: boolean }, day: Day): string | null {
  if (x.excused) return "exc";
  if (x.leftover) return "old";
  if (x.kind === "retake") return "retake";
  if (x.kind === "test") return "test";
  const n = diffDays(day, x.due);
  if (n <= 0) return "dueToday";
  if (n === 1) return "due";
  if (x.kind === "book") return "book";
  if (x.kind === "project") return "project";
  return null;
}

function Meta({ x, day }: { x: TodayItem | (TodayItem & { leftover: false }); day: Day }) {
  const tag = tagFor(x, day);
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
      <Muted>
        {x.subject}
        {x.minutes ? ` · ${x.minutes} min` : ""}
      </Muted>
      {tag ? <Pill tag={tag} /> : null}
    </View>
  );
}

export function EventRow({ e, day }: { e: DayEvent; day?: Day }) {
  const { removeEvent, skipEvent } = useStore();
  const [ask, setAsk] = useState(false);
  // the student's own things (trenn, arstiaeg …) can be taken off the day view; school requirements only in the parent view
  const canRemove = !!day && e.tag === "act" && !!e.eventId;
  return (
    <View style={[st.req, { flexWrap: "wrap" }]}>
      <Pill tag={e.tag === "due" ? "dueToday" : e.tag} label={e.tag === "due" ? tr("Ära anda", "Hand in") : undefined} />
      <T style={{ flex: 1, fontSize: 15 }}>
        <T bold style={{ fontSize: 15 }}>{e.title}</T>
        {e.when ? `, ${e.when}` : ""}
      </T>
      {canRemove && !ask ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${tr("Eemalda", "Remove")}: ${e.title}`} onPress={() => setAsk(true)} hitSlop={8} style={st.x}>
          <Text style={{ color: C.muted, fontSize: 18, fontFamily: F.bodyBold }}>✕</Text>
        </Pressable>
      ) : null}
      {canRemove && ask ? (
        <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap", width: "100%" }}>
          {e.weekly ? (
            <>
              <Btn small kind="ghost" title={tr("Ainult sel päeval", "Only on this day")} onPress={() => { skipEvent(e.eventId!, day!); setAsk(false); }} />
              <Btn small kind="danger" title={tr("Iga nädal", "Every week")} onPress={() => removeEvent(e.eventId!)} />
            </>
          ) : (
            <Btn small kind="danger" title={tr("Jah, eemalda", "Yes, remove")} onPress={() => removeEvent(e.eventId!)} />
          )}
          <Btn small kind="ghost" title={tr("Ei", "No")} onPress={() => setAsk(false)} />
        </View>
      ) : null}
    </View>
  );
}

export function TodayScreen({ onAdd }: { onAdd?: () => void }) {
  const { state, day, plan, tick } = useStore();
  const fx = useCelebrate();
  const [askFor, setAskFor] = useState<string | null>(null); // subject whose retake day we ask
  const [offset, setOffset] = useState(0); // -1 yesterday, 0 today, 1 tomorrow
  const [open, setOpen] = useState(true);
  const [showRest, setShowRest] = useState(false);
  const [timerFor, setTimerFor] = useState<TodayItem | null>(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => { setOffset(0); setShowRest(false); }, [day]);

  const items = useMemo(() => dayItems(state, day), [state, day]);
  const active = items.filter((x) => !x.excused);
  const doneN = active.filter((x) => x.done).length;
  const full = dayFull(state, day);
  const next = active.find((x) => !x.done);
  const events = eventsOn(state, day, day);

  const doTick = (id: string) => {
    const was = items.find((x) => x.id === id);
    if (!was) return;
    const res = tick(id);
    if (res === "undone") {
      fx.toast(tr("Linnuke võetud ära.", "Tick removed."));
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const a = state.assignments.find((x) => x.id === was.aid);
    if (a && state.studentRetakeDate !== false && (a.askDate || a.title === "Lepi õpetajaga kokku järeltöö aeg"))
      setAskFor(a.subject);
    const left = active.length - doneN - 1;
    if (left <= 0) {
      fx.all();
      fx.toast(tr("Kõik tehtud! Tasa sõuad, kaugele jõuad. 🚣", "All done! Slow and steady gets you far. 🚣"));
    } else {
      fx.one();
      fx.toast(stepLine(left));
    }
  };

  function stepLine(left: number) {
    const r = state.reward;
    const lines = LINES();
    const l = lines[Math.floor(Math.random() * lines.length)];
    if (!r.on) return tr(`${l} Veel ${left}.`, `${l} ${left} to go.`);
    if (r.per === "step") return tr(`Kuldtäht ⭐ +${r.amount} ${r.unit}!`, `Gold star ⭐ +${r.amount} ${r.unit}!`);
    return tr(`${l} Veel ${left} ja ${r.amount} ${r.unit} on sinu!`, `${l} ${left} more and ${r.amount} ${r.unit} is yours!`);
  }

  if (offset !== 0) return <OtherDay offset={offset} setOffset={setOffset} />;

  return (
    <View>
      <DayHead title={tr("Täna", "Today")} sub={longDate(day)} lessons={lessonsOn(state, day)} onPrev={() => setOffset(-1)} onNext={() => setOffset(1)} />
      {doneN && next ? (
        <Muted style={{ marginTop: 6 }}>
          {doneN === 1 ? tr("1 samm juba tehtud ✓", "1 step already done ✓") : tr(`${doneN} sammu juba tehtud ✓`, `${doneN} steps already done ✓`)}
        </Muted>
      ) : null}

      {state.reward.on ? <RewardCard open={open} setOpen={setOpen} /> : null}

      {events.length ? <View style={{ gap: 8, marginTop: 12 }}>{events.map((e) => <EventRow key={e.key} e={e} day={day} />)}</View> : null}
      <Pressable accessibilityRole="button" onPress={() => setAdding(true)} style={st.addAct}>
        <Text style={st.restTxt}>{tr("＋ Lisa trenn või muu oma asi", "＋ Add practice or something of your own")}</Text>
      </Pressable>

      {next ? (
        <View style={st.now} accessible={false}>
          <Text style={st.eyebrow}>{tr("Tee seda nüüd", "Do this now")}</Text>
          <H size={26} style={{ color: C.white }}>{next.title}</H>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <Text style={{ color: "#E6F4F2", fontFamily: F.body, fontSize: 15 }}>
              {next.subject} · {next.minutes} min
            </Text>
            {tagFor(next, day) ? <Pill tag={tagFor(next, day)!} /> : null}
          </View>
          {next.note ? <LinkText text={next.note} style={st.note} linkColor={C.sun} /> : null}
          <LinkList links={next.links} color={C.white} />
          <Btn title={tr("Tehtud", "Done")} kind="sun" icon={<Tick color={C.onSun} />} onPress={() => doTick(next.id)} />
          <Pressable accessibilityRole="button" onPress={() => setTimerFor(next)} style={st.timerBtn}>
            <Text style={{ color: C.white, fontFamily: F.bodyBold, fontSize: 16 }}>{tr(`Käivita ${next.minutes} min taimer`, `Start ${next.minutes} min timer`)}</Text>
          </Pressable>
        </View>
      ) : active.length ? (
        <Card style={{ marginTop: 16, alignItems: "center", backgroundColor: C.sunSoft }}>
          <H size={28}>{tr("Päev on tehtud! 🎉", "The day is done! 🎉")}</H>
          <T style={{ textAlign: "center" }}>{doneMsg()}</T>
        </Card>
      ) : (
        <Card style={{ marginTop: 16, alignItems: "center" }}>
          <H size={26}>{tr("Täna pole midagi plaanis", "Nothing planned today")}</H>
          <T style={{ textAlign: "center" }}>{tr("Puhka. Uued ülesanded ilmuvad siia, kui need tulevad.", "Rest. New tasks will appear here when they come.")}</T>
        </Card>
      )}

      {next && items.length > 1 ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: showRest }}
            onPress={() => setShowRest(!showRest)}
            style={st.restBtn}
          >
            <Text style={st.restTxt}>{showRest ? tr("Peida ülejäänud", "Hide the rest") : tr("Mis veel tänaseks?", "What else is there today?")}</Text>
          </Pressable>
          {showRest ? <RestList items={items.filter((x) => x !== next)} day={day} onTick={doTick} /> : null}
        </>
      ) : !next && items.length ? (
        <>
          <Section>{tr("Tänased sammud", "Today's steps")}</Section>
          <RestList items={items} day={day} onTick={doTick} />
        </>
      ) : null}

      <MoodCard />

      {onAdd ? (
        <Btn kind="ghost" title={tr("＋ Lisa e-päevikust", "＋ Add from e-diary")} onPress={onAdd} style={{ marginTop: 16 }} accessibilityHint={tr("Kleebi või pildista kodutööde nimekiri", "Paste or photograph the homework list")} />
      ) : null}

      <RetakeDayModal subject={askFor} onClose={() => setAskFor(null)} />
      <ActivityModal open={adding} onClose={() => setAdding(false)} />
      <TimerModal item={timerFor} onClose={() => setTimerFor(null)} onDone={(id) => { setTimerFor(null); doTick(id); }} />
    </View>
  );

  function doneMsg() {
    const r = state.reward;
    if (!r.on) return tr("Kõik sammud said tehtud. Puhka nüüd.", "All steps are done. Rest now.");
    if (r.per === "day" && full) return tr(`+${r.amount} ${r.unit} on sinu. Puhka nüüd.`, `+${r.amount} ${r.unit} is yours. Rest now.`);
    return tr(`Täna kogusid ${rewardSummary(state, day).today} ${r.unit}. Puhka nüüd.`, `Today you collected ${rewardSummary(state, day).today} ${r.unit}. Rest now.`);
  }
}

function RestList({ items, day, onTick }: { items: TodayItem[]; day: Day; onTick: (id: string) => void }) {
  return (
    <Card style={{ paddingVertical: 4, gap: 0 }}>
      {items.map((x, i) => (
        <ItemRow key={x.id} x={x} day={day} first={i === 0} onTick={() => onTick(x.id)} />
      ))}
    </Card>
  );
}

export function ItemRow({ x, day, first, onTick, readOnly }: { x: TodayItem; day: Day; first?: boolean; onTick?: () => void; readOnly?: boolean }) {
  return (
    <View style={[st.item, !first && { borderTopWidth: 1, borderTopColor: C.line }, x.excused && { opacity: 0.55 }]}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: x.done, disabled: readOnly || x.excused }}
        accessibilityLabel={(x.done ? tr("Võta linnuke ära: ", "Remove tick: ") : tr("Märgi tehtuks: ", "Mark as done: ")) + x.title}
        disabled={readOnly || x.excused}
        onPress={onTick}
        hitSlop={8}
        style={[st.chk, x.done && { backgroundColor: C.lake, borderColor: C.lake }]}
      >
        {x.done ? <Tick size={20} /> : null}
      </Pressable>
      <View style={{ flex: 1, gap: 4 }}>
        <T style={[{ fontSize: 17 }, x.done && { textDecorationLine: "line-through", color: C.muted }]}>{x.title}</T>
        <Meta x={x} day={day} />
      </View>
    </View>
  );
}

function DayHead({ title, sub, lessons, onPrev, onNext }: { title: string; sub: string; lessons?: string[]; onPrev?: () => void; onNext?: () => void }) {
  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <NavBtn label={tr("Eelmine päev", "Previous day")} sym="‹" onPress={onPrev} />
        <H size={36}>{title}</H>
        <NavBtn label={tr("Järgmine päev", "Next day")} sym="›" onPress={onNext} />
      </View>
      <Muted style={{ textAlign: "center", fontSize: 16 }}>{sub}</Muted>
      {lessons?.length ? (
        <View accessible accessibilityLabel={`${tr("Tunnid", "Lessons")}: ${lessons.join(", ")}`} style={st.lessons}>
          {lessons.map((l) => (
            <View key={l} style={st.lesson}>
              <Text style={st.lessonTxt}>{shortSubject(l)}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const ACT_PRESETS = () => [tr("⚽ Trenn", "⚽ Practice"), tr("🎨 Huviring", "🎨 Hobby club"), tr("🎵 Muusikakool", "🎵 Music school"), tr("🩺 Arstiaeg", "🩺 Doctor"), tr("🎂 Sünnipäev", "🎂 Birthday")];

/** The student (or parent) adds their own thing for a day: practice, a hobby group, a doctor's visit … */
function ActivityModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { day, addEvent } = useStore();
  const fx = useCelebrate();
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("");
  const [on, setOn] = useState<Day>(day);
  const [weekly, setWeekly] = useState(false);
  useEffect(() => {
    if (!open) return;
    setTitle("");
    setTime("");
    setOn(day);
    setWeekly(false);
  }, [open, day]);
  if (!open) return null;
  const save = () => {
    if (!title.trim()) return fx.toast(tr("Kirjuta, mis see on.", "Write what it is."));
    addEvent({ title: title.trim(), day: on, time: time.trim(), weekly, activity: true });
    fx.toast(on === day ? tr("Lisatud tänasesse päeva.", "Added to today.") : tr("Lisatud.", "Added."));
    onClose();
  };
  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <Pressable style={st.scrim} onPress={onClose} accessibilityLabel={tr("Sulge", "Close")}>
        <Pressable style={st.sheet} onPress={() => {}}>
          <H size={24}>{tr("Soovid midagi veel lisada?", "Want to add something else?")}</H>
          <Muted>{tr("Trenn, huviring, arstiaeg või muu. See ei ole kodutöö: linnukest ega preemiat siin pole, see on päeva meeldetuletuseks.", "Practice, a hobby club, a doctor's visit or anything else. It is not homework: no tick or reward here, it is a reminder for the day.")}</Muted>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {ACT_PRESETS().map((p) => (
              <Pressable
                key={p}
                accessibilityRole="button"
                accessibilityState={{ selected: title === p }}
                onPress={() => setTitle(p)}
                style={[st.preset, title === p && { borderColor: C.lake, backgroundColor: C.lakeSoft }]}
              >
                <T style={{ fontSize: 15 }}>{p}</T>
              </Pressable>
            ))}
          </View>
          <Field label={tr("Mis see on?", "What is it?")} value={title} onChangeText={setTitle} placeholder={tr("nt ⚽ Jalgpallitrenn", "e.g. ⚽ Football practice")} maxLength={60} style={{ flexGrow: 0, flexBasis: "auto" }} />
          <Field label={tr("Kellaaeg (kui tahad)", "Time (if you like)")} value={time} onChangeText={setTime} placeholder={tr("nt 17:00–18:30", "e.g. 17:00–18:30")} maxLength={20} style={{ flexGrow: 0, flexBasis: "auto" }} />
          <DayPicker label={tr("Päev", "Day")} value={on} onChange={setOn} from={day} refDay={day} days={14} />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Switch value={weekly} onValueChange={setWeekly} trackColor={{ true: C.lake, false: C.line }} accessibilityLabel={tr("Iga nädal samal päeval", "Every week on the same day")} />
            <T>{tr("Iga nädal samal päeval", "Every week on the same day")}</T>
          </View>
          <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap", marginTop: 4 }}>
            <Btn title={tr("Lisa", "Add")} onPress={save} />
            <Btn title={tr("Tühista", "Cancel")} kind="ghost" onPress={onClose} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function NavBtn({ label, sym, onPress }: { label: string; sym: string; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={!onPress}
      onPress={onPress}
      style={[st.nav, !onPress && { opacity: 0.25 }]}
    >
      <Text style={{ fontSize: 30, lineHeight: 34, color: C.lakeInk, fontFamily: F.bodyBold }}>{sym}</Text>
    </Pressable>
  );
}

function OtherDay({ offset, setOffset }: { offset: number; setOffset: (n: number) => void }) {
  const { state, day } = useStore();
  const d = addDays(day, offset);
  let items: TodayItem[];
  if (offset < 0) items = dayItems(state, d);
  else {
    // Plan tomorrow the way it will be planned when tomorrow comes: today's unfinished steps move on.
    const carry = new Set(dayItems(state, day).filter((x) => !x.done && !x.excused).map((x) => x.id));
    const future = buildPlan(state, d);
    items = (future.byDay[d] ?? [])
      .map((x) => ({ ...x, done: false, excused: false, leftover: carry.has(x.id) }))
      .sort((a, b) => Number(b.leftover) - Number(a.leftover));
  }
  const events = eventsOn(state, d, day);
  const mins = items.filter((x) => !x.excused).reduce((m, x) => m + x.minutes, 0);
  const leftovers = items.filter((x) => x.leftover).length;
  return (
    <View>
      <DayHead
        title={offset < 0 ? tr("Eile", "Yesterday") : tr("Homme", "Tomorrow")}
        sub={longDate(d)}
        lessons={lessonsOn(state, d)}
        onPrev={offset > 0 ? () => setOffset(0) : undefined}
        onNext={offset < 0 ? () => setOffset(0) : undefined}
      />
      {offset > 0 ? (
        <Card style={{ marginTop: 14, backgroundColor: C.violetSoft }}>
          <T style={{ fontSize: 15 }}>
            {tr("See on homne plaan. Homme näed jälle ainult seda päeva.", "This is tomorrow's plan. Tomorrow you will again see only that day.")}
            {leftovers
              ? tr(" Tänasest pooleli jäänud sammud tulevad homme kõige ette.", " Steps left unfinished today come first tomorrow.") +
                (state.reward.on && state.reward.per === "day" ? tr(" Tänast päevapreemiat need enam ei too, sest see tuleb ainult samal päeval lõpetatud päeva eest.", " They no longer earn today's day reward, because it only comes for a day finished on that same day.") : "")
              : ""}
          </T>
        </Card>
      ) : (
        <Muted style={{ marginTop: 10, textAlign: "center" }}>
          {items.length ? (dayFull(state, d) ? tr("Terve päev tehtud samal päeval ✓", "Whole day done on the day ✓") : `${items.filter((x) => x.done).length} / ${items.length} ${tr("tehtud", "done")}`) : tr("Eile polnud midagi plaanis.", "Nothing was planned yesterday.")}
        </Muted>
      )}
      {events.length ? <View style={{ gap: 8, marginTop: 12 }}>{events.map((e) => <EventRow key={e.key} e={e} day={offset > 0 ? d : undefined} />)}</View> : null}
      {items.length ? (
        <>
          <Section>
            {offset < 0 ? tr("Eilsed sammud", "Yesterday's steps") : tr("Homsed sammud", "Tomorrow's steps")}
          </Section>
          <Card style={{ paddingVertical: 4, gap: 0 }}>
            {items.map((x, i) => (
              <ItemRow key={x.id} x={x} day={d} first={i === 0} readOnly />
            ))}
          </Card>
        </>
      ) : null}
      <View style={{ marginTop: 18, alignItems: "center" }}>
        <Btn small kind="ghost" title={tr("Tagasi tänase juurde", "Back to today")} onPress={() => setOffset(0)} style={{ alignSelf: "center" }} />
      </View>
    </View>
  );
}

function RewardCard({ open, setOpen }: { open: boolean; setOpen: (b: boolean) => void }) {
  const { state, day } = useStore();
  const r = state.reward;
  const sum = rewardSummary(state, day);
  const items = dayItems(state, day).filter((x) => !x.excused);
  const left = items.filter((x) => !x.done).length;
  const full = dayFull(state, day);
  let big: string;
  let line: string;
  if (r.goal > 0) {
    const need = Math.max(0, r.goal - sum.balance);
    big = `${Math.min(sum.balance, r.goal)} / ${r.goal} ${r.unit}`;
    line = need ? tr(`Veel ${need} ${r.unit} ja ${r.name} on käes`, `${need} ${r.unit} more and ${r.name} is yours`) : tr(`${r.name} on käes! 🎉`, `${r.name} is yours! 🎉`);
  } else {
    big = `${sum.balance} ${r.unit}`;
    line =
      r.per === "step"
        ? tr(`Iga linnuke = +${r.amount} ${r.unit}`, `Every tick = +${r.amount} ${r.unit}`)
        : full
          ? tr(`Tänane +${r.amount} ${r.unit} on käes!`, `Today's +${r.amount} ${r.unit} is yours!`)
          : items.length
            ? tr(`Veel ${left} ja täna +${r.amount} ${r.unit}`, `${left} more and +${r.amount} ${r.unit} today`)
            : `${r.name}`;
  }
  const m = mondayOf(day);
  const rules =
    (r.per === "step" ? tr("Iga tehtud samm", "Every step done") : tr("Kõik päeva ülesanded tehtud samal päeval", "All of the day's tasks done on that day")) +
    ` → +${r.amount} ${r.unit}.` +
    (r.goal > 0 ? ` ${r.goal} ${r.unit} → ${r.name}.` : "") +
    (r.bonus > 0 ? tr(` Terve nädal (E–P) samal päeval tehtud → +${r.bonus} ${r.unit} boonus.`, ` Whole week (Mon–Sun) done on the day → +${r.bonus} ${r.unit} bonus.`) : "") +
    tr(" Reeglid paneb paika lapsevanem.", " The parent sets the rules.");
  return (
    <Card style={{ marginTop: 14, gap: 10 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={{ flexDirection: "row", alignItems: "center", gap: 12, flexWrap: "wrap" }}
      >
        <Text style={{ fontFamily: F.display, fontSize: 28, color: C.lakeInk }}>{big}</Text>
        <T style={{ flex: 1, fontSize: 15, minWidth: 140 }}>{line}</T>
        <Text style={{ color: C.muted, fontSize: 18 }}>{open ? "▴" : "▾"}</Text>
      </Pressable>
      {open ? (
        <>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            {weekdayShort().map((w, i) => {
              const d = addDays(m, i);
              const ok = dayFull(state, d);
              const cur = d === day;
              return (
                <View key={w} style={{ alignItems: "center", gap: 4 }}>
                  <View style={[st.dot, ok && { backgroundColor: C.lake, borderColor: C.lake }, cur && { borderColor: C.sun, borderWidth: 3 }]}>
                    {ok ? <Tick size={16} /> : null}
                  </View>
                  <Muted style={{ fontSize: 13 }}>{w}</Muted>
                </View>
              );
            })}
          </View>
          {r.bonus > 0 ? (
            <Muted>{weekStillPossible(state, day) ? tr(`Terve nädal → +${r.bonus} ${r.unit}`, `Whole week → +${r.bonus} ${r.unit}`) : tr("Selle nädala boonus jäi seekord saamata. Uus nädal, uus võimalus.", "No bonus this week. New week, new chance.")}</Muted>
          ) : null}
          <Muted>{rules}</Muted>
        </>
      ) : null}
    </Card>
  );
}

/** Optional end-of-day check-in. Only on this phone; the parent view never shows it. Used only to offer a lighter day. */
function MoodCard() {
  const { state, day, setMood, lighterTomorrow, answerShare, clearShare } = useStore();
  const fx = useCelebrate();
  const [saidNo, setSaidNo] = useState(false);
  useEffect(() => setSaidNo(false), [day]);
  const mood = state.moods?.[day];
  const askShare = offerShare(state, day);
  const heavy = (mood ?? 0) >= 3;
  const offer = offerLighter(state, day);
  const tomorrowLight = state.lighter?.includes(addDays(day, 1));
  return (
    <Card style={{ marginTop: 18, gap: 10 }}>
      <H size={20}>{tr("Kuidas tänane päev tundus?", "How did today feel?")}</H>
      <Muted>{tr("Ainult sinu jaoks. Lapsevanem seda ei näe.", "Only for you. Your parent doesn't see it.")}</Muted>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {MOODS().map((o) => {
          const on = mood === o.m;
          return (
            <Pressable
              key={o.m}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={o.label}
              onPress={() => setMood(on ? null : o.m)}
              style={[st.mood, on && { borderColor: C.lake, backgroundColor: C.lakeSoft }]}
            >
              <Text style={{ fontSize: 28 }}>{o.face}</Text>
              <Text style={{ fontFamily: F.body, fontSize: 13, color: C.ink, textAlign: "center" }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {offer ? (
        <View style={{ gap: 8 }}>
          <T style={{ fontSize: 15 }}>{tr("Viimased päevad on olnud rasked. Kas teeme homse päeva kergemaks? Osa töid liigub hilisematele päevadele, kui tähtaeg lubab.", "The last few days have been hard. Shall we make tomorrow lighter? Some work moves to later days if the deadline allows.")}</T>
          <Btn
            small
            title={tr("Jah, kergem homme", "Yes, lighter tomorrow")}
            onPress={() => {
              lighterTomorrow();
              fx.toast(tr("Homme on kergem päev.", "Tomorrow is a lighter day."));
            }}
          />
        </View>
      ) : tomorrowLight ? (
        <Muted>{tr("Homme on kergem päev.", "Tomorrow is a lighter day.")}</Muted>
      ) : null}
      {askShare ? (
        <View style={st.share}>
          <T bold style={{ fontSize: 16 }}>{tr("Viimased nädalad on olnud väga rasked. Kas tahad, et lapsevanem teaks?", "The last few weeks have been very hard. Do you want your parent to know?")}</T>
          <T style={{ fontSize: 15 }}>{tr("Kui ütled jah, näeb lapsevanem oma vaates ainult seda lauset: „Viimased nädalad on olnud rasked.“ Sinu igapäevaseid vastuseid ta ei näe. Võid selle ka hiljem tagasi võtta.", "If you say yes, your parent sees only this sentence in their view: “The last few weeks have been hard.” They don't see your daily answers. You can take it back later.")}</T>
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            <Btn small title={tr("Jah, las lapsevanem teab", "Yes, let my parent know")} onPress={() => { answerShare(true); fx.toast(tr("Lapsevanem saab teada. Hea, et ütlesid.", "Your parent will know. Good that you said it.")); }} />
            <Btn small kind="ghost" title={tr("Ei, praegu mitte", "No, not now")} onPress={() => { answerShare(false); setSaidNo(true); }} />
          </View>
        </View>
      ) : null}
      {state.moodNote ? (
        <View style={{ gap: 6 }}>
          <Muted>{tr("Lapsevanem saab teada, et viimased nädalad on olnud rasked. Muud ta ei näe.", "Your parent will know that the last few weeks have been hard. Nothing else.")}</Muted>
          <Btn small kind="ghost" title={tr("Võta tagasi", "Take it back")} onPress={() => { clearShare(); fx.toast(tr("Võetud tagasi. Lapsevanem seda ei näe.", "Taken back. Your parent won't see it.")); }} style={{ alignSelf: "flex-start" }} />
        </View>
      ) : saidNo ? (
        <T style={{ fontSize: 15 }}>{tr("Selge, see jääb sinu teada. Kui tahad, räägi kellegagi, keda usaldad: sõbra, klassijuhataja või kooli tugispetsialistiga.", "OK, this stays with you. If you want, talk to someone you trust: a friend, your class teacher or the school support staff.")}</T>
      ) : null}
      {heavy ? (
        <View style={{ gap: 6 }}>
          <T style={{ fontSize: 15 }}>{tr("Kui on raske, räägi kellegagi, keda usaldad. Siit leiad ka abi:", "If things are hard, talk to someone you trust. You can also find help here:")}</T>
          {HELP_LINKS().map((l) => (
            <Pressable key={l.url} accessibilityRole="link" onPress={() => Linking.openURL(l.url).catch(() => {})} style={{ paddingVertical: 6, minHeight: 44, justifyContent: "center" }}>
              <Text style={{ fontFamily: F.bodyBold, fontSize: 16, color: C.lakeInk, textDecorationLine: "underline" }}>{l.title}</Text>
              <Muted style={{ fontSize: 13 }}>{l.sub}</Muted>
            </Pressable>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

/** Asked when the student ticks "Lepi õpetajaga kokku järeltöö aeg". No grades shown. */
function RetakeDayModal({ subject, onClose }: { subject: string | null; onClose: () => void }) {
  const { day, studentRetake } = useStore();
  const fx = useCelebrate();
  const [due, setDue] = useState<Day | null>(null);
  useEffect(() => setDue(null), [subject]);
  if (!subject) return null;
  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <Pressable style={st.scrim} onPress={onClose} accessibilityLabel={tr("Sulge", "Close")}>
        <Pressable style={st.sheet} onPress={() => {}}>
          <Text style={[st.eyebrow, { color: C.lakeInk }]}>{subject}</Text>
          <H size={24}>{tr("Mis päeval järeltöö on?", "What day is the retake?")}</H>
          <T>{tr("Vali päev, milles õpetajaga kokku leppisid. TASA jagab kordamise päevade peale enne seda.", "Pick the day you agreed with your teacher. TASA spreads the revision over the days before it.")}</T>
          <DayPicker label={tr("Järeltöö päev", "Retake day")} value={due ?? ""} onChange={setDue} from={addDays(day, 1)} refDay={day} days={21} />
          <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap", marginTop: 8 }}>
            <Btn
              title={tr("Lisa plaani", "Add to plan")}
              disabled={!due}
              onPress={() => {
                if (!due) return;
                studentRetake(subject, due);
                fx.toast(tr("Järeltöö on plaanis.", "The retake is in the plan."));
                onClose();
              }}
            />
            <Btn title={tr("Veel ei tea", "Don't know yet")} kind="ghost" onPress={onClose} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function TimerModal({ item, onClose, onDone }: { item: TodayItem | null; onClose: () => void; onDone: (id: string) => void }) {
  const [end, setEnd] = useState(0);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!item) return;
    setEnd(Date.now() + item.minutes * 60_000);
    setNow(Date.now());
    const iv = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(iv);
  }, [item]);
  if (!item) return null;
  const left = Math.max(0, Math.round((end - now) / 1000));
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}>
      <Pressable style={st.scrim} onPress={onClose} accessibilityLabel={tr("Sulge", "Close")}>
        <Pressable style={st.sheet} onPress={() => {}}>
          <Text style={[st.eyebrow, { color: C.lakeInk, textAlign: "center" }]}>{tr("Fookuse aeg", "Focus time")}</Text>
          <H size={24} style={{ textAlign: "center" }}>{item.title}</H>
          <Text style={st.big} accessibilityLabel={tr(`${Math.ceil(left / 60)} minutit jäänud`, `${Math.ceil(left / 60)} minutes left`)}>
            {left ? `${mm}:${ss}` : tr("Aeg läbi!", "Time's up!")}
          </Text>
          <T style={{ textAlign: "center" }}>{tr("Pane telefon eemale. Kui aeg saab läbi, tee 5 min pausi.", "Put the phone away. When the time is up, take a 5 min break.")}</T>
          <View style={{ flexDirection: "row", gap: 10, justifyContent: "center", marginTop: 8 }}>
            <Btn title={tr("Tehtud", "Done")} icon={<Tick />} onPress={() => onDone(item.id)} />
            <Btn title={tr("Sulge", "Close")} kind="ghost" onPress={onClose} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const st = StyleSheet.create({
  bar: { height: 14, borderRadius: 99, backgroundColor: C.track, overflow: "hidden", marginTop: 16 },
  barFill: { height: "100%", backgroundColor: C.lake, borderRadius: 99 },
  now: { marginTop: 16, backgroundColor: C.lake, borderRadius: 22, padding: 20, gap: 12 },
  eyebrow: { fontFamily: F.bodyBold, color: C.sun, fontSize: 14, textTransform: "uppercase", letterSpacing: 1 },
  note: { color: C.white, fontFamily: F.body, fontSize: 16, lineHeight: 23 },
  restBtn: { alignItems: "center", paddingVertical: 12, minHeight: 44, justifyContent: "center", marginTop: 8 },
  restTxt: { color: C.lake, fontFamily: F.bodyBold, fontSize: 16 },
  timerBtn: { alignItems: "center", paddingVertical: 10, minHeight: 44, justifyContent: "center" },
  item: { flexDirection: "row", gap: 12, paddingVertical: 12, alignItems: "flex-start" },
  chk: { width: 36, height: 36, borderRadius: 12, borderWidth: 2.5, borderColor: C.lake, alignItems: "center", justifyContent: "center", marginTop: 1 },
  nav: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  req: { flexDirection: "row", gap: 10, alignItems: "center", padding: 12, borderRadius: 14, backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
  lessons: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6, marginTop: 8 },
  lesson: { backgroundColor: C.lakeSoft, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 3 },
  lessonTxt: { color: C.lakeInk, fontFamily: F.bodyBold, fontSize: 14 },
  addAct: { alignSelf: "center", paddingVertical: 8, paddingHorizontal: 12, minHeight: 44, justifyContent: "center", marginTop: 4 },
  x: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  preset: { borderWidth: 2, borderColor: C.line, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8, minHeight: 44, justifyContent: "center", backgroundColor: C.card },
  share: { gap: 8, padding: 14, borderRadius: 14, backgroundColor: C.lakeSoft },
  mood: { flex: 1, alignItems: "center", gap: 2, paddingVertical: 8, borderRadius: 14, borderWidth: 2, borderColor: C.line, minHeight: 64 },
  dot: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: C.line, alignItems: "center", justifyContent: "center" },
  scrim: { flex: 1, backgroundColor: "rgba(15,20,35,.45)", justifyContent: "flex-end" },
  sheet: { backgroundColor: C.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40, gap: 10 },
  big: { fontFamily: F.display, fontSize: 72, lineHeight: 84, color: C.lakeInk, textAlign: "center" },
});
