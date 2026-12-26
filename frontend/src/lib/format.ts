import type { AgeGroup, Audience, BookingStatus, Format, Payment, SlotMode, Subject } from "./types";

const ZONE = "Europe/London";
const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, ...options });
const longDay = part({ weekday: "long", day: "numeric", month: "long" });
const shortDay = part({ weekday: "short", day: "numeric", month: "short" });
const fullDay = part({ day: "numeric", month: "long", year: "numeric" });
const clock = part({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const iso = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" });

export const dayLong = (value: string | Date) => longDay.format(new Date(value));
export const dayShort = (value: string | Date) => shortDay.format(new Date(value));
export const dayFull = (value: string | Date) => fullDay.format(new Date(value));
export const time = (value: string | Date) => clock.format(new Date(value));
export const timeRange = (start: string, end: string) => `${time(start)} to ${time(end)}`;
/** yyyy-mm-dd in London, whatever time zone the visitor is in. */
export const isoDay = (value: string | Date = new Date()) => iso.format(new Date(value));
export const addDays = (day: string, count: number) => {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
};

export const hijri = (day: string, offset = 0) =>
  new Intl.DateTimeFormat("en-GB-u-ca-islamic-umalqura", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" })
    .format(new Date(`${addDays(day, offset)}T12:00:00Z`))
    .replace(/\s?A?H?$/, "")
    .trim();

export const ageLabel: Record<AgeGroup, string> = { primary: "Primary", secondary: "Secondary", adults: "Adults" };
export const ageRange: Record<AgeGroup, string> = { primary: "Ages 5 to 11", secondary: "Ages 11 to 17", adults: "Ages 18 and over" };
export const audienceLabel: Record<Audience, string> = { brothers: "Brothers", sisters: "Sisters" };
export const formatLabel: Record<Format, string> = { individual: "Individual", group: "Group" };
export const formatsText = (formats: Format[]) => formats.map((f, i) => (i ? formatLabel[f].toLowerCase() : formatLabel[f])).join(" or ");
export const modeLabel: Record<SlotMode, string> = { online: "Online", in_person: "In person", both: "Online or in person" };
export const subjectLabel: Record<Subject, string> = {
  quran: "Quran reading", tajweed: "Tajweed", hifz: "Memorisation (hifz)", "islamic-studies": "Islamic studies", arabic: "Arabic", "duas-salah": "Duas and salah",
};
export const levelLabel = { beginner: "Beginner", improver: "Improver", confident: "Confident" } as const;
export const statusLabel: Record<BookingStatus, string> = { confirmed: "Booked", attended: "Attended", missed: "Missed", cancelled: "Cancelled" };
export const paymentLabel: Record<Payment, string> = { free: "Free first class", due: "Fee to arrange", paid: "Paid", waived: "No fee" };
export const placesLeft = (slot: { capacity: number; booked_count: number; format: Format }) => {
  const left = slot.capacity - slot.booked_count;
  return slot.format === "individual" ? "One to one" : left === 1 ? "1 place left" : `${left} places left`;
};
export const options = <K extends string>(labels: Record<K, string>) => (Object.keys(labels) as K[]).map((value) => ({ value, label: labels[value] }));
