// Two app languages: Estonian (default) and English.
// Usage: tr("Täna", "Today"). The store calls setLang() whenever the setting changes,
// and the app re-renders from the top, so every tr() call picks the new language.
// Keep tr() calls inside functions/components (not in module-level constants),
// otherwise the text is fixed at start-up.

export type Lang = "et" | "en";

let current: Lang = "et";

export function setLang(l: Lang) {
  current = l;
}

export function getLang(): Lang {
  return current;
}

export function tr(et: string, en: string): string {
  return current === "en" ? en : et;
}

/** The phone's language: Estonian phones get Estonian, everything else English. */
export function phoneLang(): Lang {
  try {
    const loc = Intl.DateTimeFormat().resolvedOptions().locale ?? "";
    return /^et\b/i.test(loc) ? "et" : "en";
  } catch {
    return "et";
  }
}

/** The language to use: the parent's choice, otherwise the phone's language. */
export function pickLang(setting: Lang | undefined): Lang {
  return setting ?? phoneLang();
}
