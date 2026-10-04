const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

interface Parts {
  day: number;
  month: number;
  year: number;
  hour: string;
  minute: string;
}

// The calendar fields of a moment in `timeZone` (the browser's zone when undefined).
function partsOf(at: Date, timeZone: string | undefined): Parts {
  const format = new Intl.DateTimeFormat("en-GB", {
    ...(timeZone === undefined ? {} : { timeZone }),
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const by = Object.fromEntries(format.formatToParts(at).map((p) => [p.type, p.value]));
  return {
    day: Number(by.day),
    month: Number(by.month),
    year: Number(by.year),
    hour: by.hour ?? "00",
    minute: by.minute ?? "00",
  };
}

const dayNumber = (p: Parts) => Date.UTC(p.year, p.month - 1, p.day) / 86_400_000;

// "27 Oct"
export function formatDay(iso: string, timeZone?: string): string {
  const p = partsOf(new Date(iso), timeZone);
  return `${p.day} ${MONTHS[p.month - 1] ?? ""}`;
}

// "Today, 12:41", "Yesterday, 21:07", "27 Oct, 19:30", by the calendar days of `timeZone`.
export function formatWhen(iso: string, now: number, timeZone?: string): string {
  const then = partsOf(new Date(iso), timeZone);
  const apart = dayNumber(partsOf(new Date(now), timeZone)) - dayNumber(then);
  const time = `${then.hour}:${then.minute}`;
  if (apart === 0) return `Today, ${time}`;
  if (apart === 1) return `Yesterday, ${time}`;
  return `${then.day} ${MONTHS[then.month - 1] ?? ""}, ${time}`;
}
