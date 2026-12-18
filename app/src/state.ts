import type { Day } from "./dates";
import type { AppState } from "./types";
import { tr } from "./i18n";

export function emptyState(t: Day): AppState {
  return {
    version: 1,
    setupDone: false,
    child: { name: "", grade: "" },
    pinHash: "",
    pinSalt: "",
    budget: 100,
    assignments: [],
    events: [],
    done: {},
    excused: {},
    days: {},
    reward: { on: true, name: tr("Ekraaniaeg", "Screen time"), unit: tr("minutit", "minutes"), per: "step", amount: 10, goal: 0, bonus: 0, since: t },
    payouts: [],
    seq: 0,
  };
}
