import type { Day } from "./dates";

/**
 * What a task is. Everything comes from the school (e-diary, later) or the parent.
 * TASA never makes up practice problems or solves anything.
 */
export type Kind =
  | "homework" // kodune töö with a due date
  | "project" // bigger piece of work, split into many steps
  | "test" // kontrolltöö: prep steps in the 7 days before
  | "book" // read pages from..to by a date: exact pages per day
  | "retake"; // järeltöö: practise the problems that went wrong

export type Source = "sample" | "parent" | "ediary";

export interface Assignment {
  id: string;
  kind: Kind;
  subject: string;
  title: string;
  /** For homework/project/book: hand-in day. For test/retake: the day of the test. */
  due: Day;
  /** Total work time in minutes (homework/project/test prep). */
  minutes: number;
  createdOn: Day;
  source: Source;
  note?: string;
  /** book: pages to read */
  pageFrom?: number;
  pageTo?: number;
  /** retake: problem numbers that were wrong (read from the marked test, confirmed by the parent) */
  wrong?: number[];
  /** test: kordamisküsimused / -ülesanded in order, e.g. ["1","2"] or question texts */
  review?: string[];
  /** "Lepi õpetajaga kokku järeltöö aeg": when ticked, the student is asked for the day */
  askDate?: boolean;
  /** web links the parent or student added (e-diary text links stay in the note and are tappable there) */
  links?: string[];
}

/** A fixed, required thing at a set time (e.g. a weekly maths consultation). */
export interface FixedEvent {
  id: string;
  title: string;
  /** First (or only) day */
  day: Day;
  time: string; // "15:00–15:45"
  weekly: boolean;
  /** true = the student's own thing (trenn, huviring, arstiaeg …), not a school requirement */
  activity?: boolean;
  /** days a weekly item doesn't happen (e.g. no practice this week) */
  skip?: Day[];
}

export interface RewardConfig {
  on: boolean;
  name: string; // e.g. "Ekraaniaeg", "Filmiõhtu vanemaga", "Pereretk" (never money)
  unit: string; // e.g. "minutit", "tähte"
  per: "step" | "day";
  amount: number;
  /** 0 = no goal */
  goal: number;
  /** extra for a whole week (Mon–Sun) done on the day, 0 = none */
  bonus: number;
  /** earnings count from this day (reset when the reward itself changes) */
  since: Day;
}

export interface Payout {
  day: Day;
  amount: number;
  note: string;
}

export interface AppState {
  version: 1;
  /** App language chosen by the parent; unset = follow the phone. Not put in the backup file. */
  lang?: "et" | "en";
  setupDone: boolean;
  child: { name: string; grade: string };
  /** sha-256 of salt + PIN */
  pinHash: string;
  pinSalt: string;
  /** daily study-time budget in minutes */
  budget: number;
  assignments: Assignment[];
  events: FixedEvent[];
  /** stepId -> the day it was ticked */
  done: Record<string, Day>;
  /** stepId -> true when the parent excused it (e.g. illness) */
  excused: Record<string, true>;
  /** The plan for a day, frozen when that day starts, so "done on the day" is fair. */
  days: Record<Day, string[]>;
  reward: RewardConfig;
  payouts: Payout[];
  seq: number;
  /** Daily reminder to add the next day's homework (Stuudium: teachers can't add after 17:00). */
  reminder?: { on: boolean; hour: number; asked?: boolean };
  /** Subjects that need a järeltöö whose date isn't known yet (no grade is stored). */
  /** false = only the parent adds the retake day (default: the student may add it) */
  studentRetakeDate?: boolean;
  /** true = the student may choose the daily study time themselves (in Nädal, never on the day view) */
  studentBudget?: boolean;
  /** true = the student (13+) may add and edit their own homework without the PIN; rewards and settings stay behind it */
  studentEdits?: boolean;
  pendingRetakes?: { id: string; subject: string; since: Day }[];
  /** Lesson weekdays (0 = Monday) the parent set by hand, by subject (lower case). */
  timetable?: Record<string, number[]>;
  /** The student's own "how did today feel" (1 = hästi … 4 = väga raske). Only on this phone, never shown to the parent. */
  moods?: Record<Day, Mood>;
  /** The last day the student was asked "Kas tahad, et lapsevanem teaks?" after many very hard days. */
  moodAsked?: Day;
  /**
   * Set only when the student answered yes. The parent view then shows one sentence
   * ("viimased nädalad on olnud rasked") and nothing else: no answers, no days.
   * The parent clears it with "Selge"; the student can take it back before that.
   */
  moodNote?: { day: Day };
  /** Days the student asked to be lighter after heavy days: the planner uses a smaller budget there. */
  lighter?: Day[];
  /** The app version whose "Mis on uut" the parent has already seen (see changelog.ts). */
  seenVersion?: string;
}

export type Mood = 1 | 2 | 3 | 4;

export interface Step {
  id: string;
  aid: string;
  kind: Kind;
  subject: string;
  title: string;
  minutes: number;
  note: string;
  index: number;
  total: number;
  links?: string[];
}

export interface PlannedStep extends Step {
  day: Day;
  due: Day;
}
