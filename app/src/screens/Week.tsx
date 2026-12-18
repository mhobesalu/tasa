import React, { useState } from "react";
import { View } from "react-native";
import { Btn, Card, Choice, H, Muted, Pill, Section, T } from "../components/ui";
import { AddForm, PlannedList } from "./Parent";
import { addDays, longDate, type Day } from "../dates";
import { dayItems } from "../logic";
import { BUDGETS, eventsOn } from "../planner";
import { useStore } from "../store";
import { C } from "../theme";
import { tagFor } from "./Today";
import { tr } from "../i18n";

export function WeekScreen() {
  const { state, day, plan, setBudget } = useStore();
  const [edit, setEdit] = useState(false);
  const days: Day[] = Array.from({ length: 7 }, (_, i) => addDays(day, i));
  return (
    <View>
      <H size={36}>{tr("Järgmised 7 päeva", "The next 7 days")}</H>
      <Muted style={{ fontSize: 16 }}>
        {tr("Tavaliselt piisab vaatest „Täna“. See vaade on ülevaateks, kui tahad ette vaadata.", "Usually the Today view is enough. This view is an overview for when you want to look ahead.")}
      </Muted>

      <Section>{tr("Plaan", "Plan")}</Section>
      <View style={{ gap: 10 }}>
        {days.map((d, i) => {
          const items =
            i === 0
              ? dayItems(state, d).map((x) => ({ ...x }))
              : (plan.byDay[d] ?? []).map((x) => ({ ...x, done: false, excused: false, leftover: false }));
          const ev = eventsOn(state, d, day);
          return (
            <Card key={d} style={[{ gap: 8 }, i === 0 && { borderWidth: 2, borderColor: C.lake }]}>
              <View style={{ gap: 0 }}>
                <H size={21}>{i === 0 ? tr("Täna · ", "Today · ") : i === 1 ? tr("Homme · ", "Tomorrow · ") : ""}{longDate(d)}</H>
                <Muted>{items.length ? tr(`${items.length} sammu`, `${items.length} steps`) : tr("Vaba päev", "Free day")}</Muted>
              </View>
              {ev.map((e) => (
                <View key={e.key} style={{ flexDirection: "row", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <Pill tag={e.tag === "due" ? "dueToday" : e.tag} label={e.tag === "due" ? tr("Ära anda", "Hand in") : undefined} />
                  <T style={{ fontSize: 15, flexShrink: 1 }}>{e.title}{e.tag === "req" ? `, ${e.when.replace(/^\S+\s/, "")}` : ""}</T>
                </View>
              ))}
              {items.map((x) => {
                const tag = tagFor(x, d);
                return (
                  <View key={x.id} style={{ gap: 4, paddingTop: 8, borderTopWidth: 1, borderTopColor: C.line }}>
                    <T style={[{ fontSize: 16 }, x.done && { color: C.muted, textDecorationLine: "line-through" }]}>
                      {x.done ? "✓ " : ""}
                      {x.title}
                    </T>
                    <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                      <Muted>{x.minutes} min</Muted>
                      {tag ? <Pill tag={tag} /> : null}
                    </View>
                  </View>
                );
              })}
            </Card>
          );
        })}
      </View>

      {state.studentBudget ? (
        <>
          <Section>{tr("Minu õppimise aeg päevas", "My study time per day")}</Section>
          <Card style={{ gap: 8 }}>
            <Choice
              value={state.budget}
              onChange={setBudget}
              options={BUDGETS.map((m) => ({ value: m, label: `${m} min` }))}
            />
            <Muted>{tr("TASA jagab sammud nii, et päeva kokku tuleks umbes nii palju. Tänases vaates näed alati ainult järgmist sammu.", "TASA spreads the steps so each day comes to about this much. In the Today view you always see only the next step.")}</Muted>
          </Card>
        </>
      ) : null}

      {state.studentEdits ? (
        <>
          <Section>{tr("Minu kodutööd", "My homework")}</Section>
          {edit ? (
            <View style={{ gap: 12 }}>
              <AddForm />
              <PlannedList />
              <Btn kind="ghost" title={tr("Sulge", "Close")} onPress={() => setEdit(false)} />
            </View>
          ) : (
            <Btn kind="ghost" title={tr("＋ Lisa või muuda kodutöid", "＋ Add or change homework")} onPress={() => setEdit(true)} />
          )}
        </>
      ) : null}

      <Section>{tr("Kuidas TASA plaani teeb", "How TASA makes the plan")}</Section>
      <Card style={{ gap: 8 }}>
        {[
          tr("Suured tööd jagatakse umbes 25-minutilisteks sammudeks, lähim tähtaeg ees.", "Big tasks are split into steps of about 25 minutes, nearest deadline first."),
          tr("Kontrolltöö kordamine algab kuni 7 päeva enne.", "Test revision starts up to 7 days before."),
          tr("Järeltöö puhul jagatakse õpetaja kordamisküsimused päevade peale.", "For a retake, the teacher's revision questions are spread over the days."),
          tr("Raamatu puhul saad iga päev täpsed leheküljed.", "For a book you get the exact pages each day."),
          tr("Pooleli jäänud sammud tulevad järgmisel päeval kõige ette.", "Unfinished steps come first the next day."),
          tr("TASA kasutab ainult kooli antud ja vanema lisatud materjali. Ise ülesandeid ei koostata ega lahendata.", "TASA only uses material from the school or the parent. It does not make up or solve tasks itself."),
        ].map((t) => (
          <T key={t} style={{ fontSize: 15, lineHeight: 22 }}>• {t}</T>
        ))}
        <Muted>{tr("Kodused tööd lisab lapsevanem: kleebib e-päevikust (eKool või Stuudium) või kirjutab käsitsi.", "The parent adds homework: pastes it from the e-diary (eKool or Stuudium) or writes it by hand.")}</Muted>
      </Card>
    </View>
  );
}
