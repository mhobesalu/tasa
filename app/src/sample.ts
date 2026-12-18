import { addDays, type Day } from "./dates";
import type { Assignment, FixedEvent } from "./types";
import { tr } from "./i18n";

/**
 * Made-up homework so a family can try TASA before the e-diary connection exists.
 * Everything here is invented; it's the same kind of week as the website demo.
 */
export function sampleData(t: Day): { assignments: Assignment[]; events: FixedEvent[] } {
  const a = (
    id: string,
    kind: Assignment["kind"],
    subject: string,
    title: string,
    dueIn: number,
    minutes: number,
    extra: Partial<Assignment> = {},
  ): Assignment => ({
    id: `s-${id}`,
    kind,
    subject,
    title,
    due: addDays(t, dueIn),
    minutes,
    createdOn: t,
    source: "sample",
    ...extra,
  });
  return {
    assignments: [
      a("mat", "homework", tr("Matemaatika", "Maths"), tr("töölehe ülesanded 1–8", "worksheet problems 1–8"), 1, 50, {
        note: tr("Tööleht on vihikus. Tee ülesanded järjest ja kontrolli vastused.", "The worksheet is in your notebook. Do the problems in order and check the answers."),
      }),
      a("ing", "homework", tr("Inglise keel", "English"), tr("sõnad lk 34", "words p. 34"), 2, 15, {
        note: tr("Õpi sõnad kaartidega. Ütle iga sõna kõva häälega.", "Learn the words with cards. Say each word out loud."),
      }),
      a("kee", "retake", tr("Keemia", "Chemistry"), tr("järeltöö", "retake"), 3, 0, { review: [tr("Aatomi ehitus", "Atomic structure"), tr("Perioodilisustabel", "Periodic table"), tr("Keemiline side", "Chemical bonds"), tr("Oksüdatsiooniaste", "Oxidation state"), tr("Moolarvutused", "Mole calculations"), tr("Lahused", "Solutions")] }),
      a("fys", "test", tr("Füüsika", "Physics"), tr("kontrolltöö: rõhk", "test: pressure"), 6, 100, {
        note: tr("Loe üle konspekt „Rõhk“ ja tee õpikust tunnis antud näidisülesanded.", "Read your notes on “Pressure” and do the textbook examples given in class."),
      }),
      a("aja", "project", tr("Ajalugu", "History"), tr("referaat", "essay"), 9, 125, {
        note: tr("Õpetaja andis teemad tunnis. Iga samm on üks väike osa: teema, allikad, mustand, parandamine.", "The teacher gave the topics in class. Each step is one small part: topic, sources, draft, corrections."),
      }),
      a("eek", "book", tr("Eesti keel", "Estonian"), tr("„Kevade“", "“Spring” (Kevade)"), 10, 0, { pageFrom: 41, pageTo: 180 }),
    ],
    events: [{ id: "s-kons", title: tr("Matemaatika konsultatsioon", "Maths help session"), day: t, time: "15:00–15:45", weekly: true }],
  };
}
