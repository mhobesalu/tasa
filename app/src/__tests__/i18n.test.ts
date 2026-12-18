import { longDate, relDate, shortDate } from "../dates";
import { getLang, pickLang, setLang, tr } from "../i18n";
import { numList } from "../planner";
import { TAGS } from "../theme";

afterEach(() => setLang("et"));

test("Estonian is the default", () => {
  expect(getLang()).toBe("et");
  expect(tr("Täna", "Today")).toBe("Täna");
  expect(longDate("2026-12-18")).toBe("Reede, 18. detsember");
});

test("English dates, words and labels", () => {
  setLang("en");
  expect(tr("Täna", "Today")).toBe("Today");
  expect(longDate("2026-12-18")).toBe("Friday, 18 December");
  expect(shortDate("2026-12-17")).toBe("Th 17.12");
  expect(relDate("2026-12-19", "2026-12-18")).toBe("tomorrow");
  expect(numList([3, 1, 5])).toBe("problems 1, 3 and 5");
  expect(TAGS.test.label).toBe("Test");
});

test("a parent's choice wins over the phone language", () => {
  expect(pickLang("en")).toBe("en");
  expect(pickLang("et")).toBe("et");
});
