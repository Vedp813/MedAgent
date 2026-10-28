// "Open now?" from an OpenStreetMap opening_hours string, e.g. "Mo-Fr 08:00-21:00; Sa 09:00-18:00; Su off".
// ponytail: covers the common shapes (24/7, day lists/ranges incl. wrap-around, several time spans, off/closed,
// later rules override earlier ones). Anything else (months, "sunrise", week numbers…) returns null = unknown,
// never a guess. Swap in the `opening_hours` package if unknowns get common.

const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

function parseDays(spec: string): number[] | null {
  const days = new Set<number>();
  for (const part of spec.split(",").map((p) => p.trim())) {
    if (part === "PH" || part === "SH") continue; // public/school holidays: can't know, ignore
    const [a, b] = part.split("-");
    const from = DAYS.indexOf(a);
    const to = b === undefined ? from : DAYS.indexOf(b);
    if (from < 0 || to < 0) return null;
    for (let d = from; ; d = (d + 1) % 7) {
      days.add(d);
      if (d === to) break;
    }
  }
  return [...days];
}

const RULE = /^(?:([A-Za-z]{2}(?:\s*[-,]\s*[A-Za-z]{2})*)\s+)?(off|closed|\d{1,2}:\d{2}-\d{1,2}:\d{2}(?:\s*,\s*\d{1,2}:\d{2}-\d{1,2}:\d{2})*)$/;

export function isOpenNow(hours: string, now = new Date()): boolean | null {
  const text = hours.trim();
  if (text === "24/7") return true;
  const today = (now.getDay() + 6) % 7; // Mo = 0
  const minute = now.getHours() * 60 + now.getMinutes();

  let spans: [number, number][] = []; // no rule for today = closed (OSM semantics)
  for (const rule of text.split(";").map((r) => r.trim()).filter(Boolean)) {
    const m = rule.replace(/\s+/g, " ").match(RULE);
    if (!m) {
      if (/^(PH|SH)\b/.test(rule)) continue;
      return null;
    }
    const days = m[1] ? parseDays(m[1].replace(/\s/g, "")) : DAYS.map((_, i) => i);
    if (!days) return null;
    if (!days.includes(today)) continue;
    spans =
      m[2] === "off" || m[2] === "closed"
        ? []
        : m[2].split(",").map((s) => s.trim().split("-").map(minutesOf) as [number, number]);
  }
  // A span past midnight (22:00-02:00) counts until midnight here; the early-morning tail isn't checked.
  return spans.some(([from, to]) => (to > from ? minute >= from && minute < to : minute >= from));
}
