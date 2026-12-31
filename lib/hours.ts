// Says "closed" only when the city's listed hours leave no doubt. Anything it can't read for certain stays unsaid.
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const TIME = String.raw`\d{1,2}(?::\d\d)?\s*[ap]\.?m\.?`;
const RANGE = `(${TIME})\\s*(?:-|to)\\s*(${TIME})`;

const minutes = (t: string) => {
  const [, h, m, ap] = /(\d+)(?::(\d\d))?\s*([ap])/i.exec(t)!;
  return (Number(h) % 12) * 60 + Number(m || 0) + (ap.toLowerCase() === "p" ? 720 : 0);
};

// [opens, closes] in minutes. Closing past midnight runs over 1440. Null when it looks like a typo ("10 pm - 7 pm").
function span(a: string, b: string): [number, number] | null {
  const start = minutes(a), end = minutes(b);
  if (end > start) return [start, end];
  return end <= 360 ? [start, end + 1440] : null;
}

export function closedNow(listed: string, at = new Date()): boolean {
  const text = listed.replace(/[–—]/g, "-").replace(/\bnoon\b/gi, "12 pm").replace(/\s+/g, " ").trim();
  const part = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "long", month: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" })
      .formatToParts(at)
      .map((p) => [p.type, p.value])
  );
  const now = Number(part.hour) * 60 + Number(part.minute);
  const outside = (today: [number, number] | null, before: [number, number] | null) =>
    !(today && now >= today[0] && now < today[1]) && !(before && now + 1440 < before[1]);

  // The parks' line. Hours run later in the warm months, by how much isn't said, so evenings only count in winter.
  const park = new RegExp(`^${RANGE}, open later seasonally$`, "i").exec(text);
  if (park) {
    const s = span(park[1], park[2]);
    if (!s) return false;
    return now < s[0] || (now >= s[1] && [11, 12, 1, 2].includes(Number(part.month)));
  }

  // The same hours every day.
  const daily = new RegExp(`^(?:(?:every ?day|daily|open all days,?|monday to sunday,?) ?)?${RANGE}(?: (?:daily|et))?\\.?$`, "i").exec(text);
  if (daily) {
    const s = span(daily[1], daily[2]);
    return !!s && outside(s, s);
  }

  // All seven days written out.
  const entry = `(${DAYS.join("|")})\\s*:?\\s*(?:(closed)|${RANGE})`;
  if (!new RegExp(`^(?:${entry}\\s*){7}$`, "i").test(text)) return false;
  const week = new Map<string, [number, number] | "closed" | null>();
  for (const m of text.matchAll(new RegExp(entry, "gi"))) week.set(m[1].toLowerCase(), m[2] ? "closed" : span(m[3], m[4]));
  if (week.size !== 7) return false;
  const day = DAYS.indexOf(part.weekday);
  const today = week.get(DAYS[day].toLowerCase());
  const before = week.get(DAYS[(day + 6) % 7].toLowerCase());
  if (!today) return false;
  return outside(today === "closed" ? null : today, before && before !== "closed" ? before : null);
}
