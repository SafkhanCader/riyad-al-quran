import { MapPin, Video } from "lucide-react";
import { audienceLabel, ageLabel, dayLong, formatLabel, isoDay, modeLabel, placesLeft, time } from "../lib/format";
import type { Audience, Slot } from "../lib/types";
import { ButtonLink, Tag } from "./ui";

export const AudienceTag = ({ audience }: { audience: Audience }) => <Tag tone={audience === "brothers" ? "tile" : "rose"}>{audienceLabel[audience]}</Tag>;

export const byDay = <T extends { starts_at: string }>(slots: T[]) => {
  const days = new Map<string, T[]>();
  for (const slot of slots) {
    const key = isoDay(slot.starts_at);
    days.set(key, [...(days.get(key) ?? []), slot]);
  }
  return [...days.entries()];
};

export function SlotRow({ slot, hideCourse }: { slot: Slot; hideCourse?: boolean }) {
  return (
    <li className="grid gap-x-5 gap-y-3 px-4 py-4 sm:grid-cols-[6.5rem_1fr_auto] sm:items-center sm:px-6">
      <p className="font-semibold tabular-nums"><span className="font-display text-2xl leading-none">{time(slot.starts_at)}</span><span className="ml-1.5 text-muted sm:ml-0 sm:block">to {time(slot.ends_at)}</span></p>
      <div className="min-w-0">
        <p className="text-lg font-semibold leading-snug">{hideCourse ? `With ${slot.teacher.name}` : slot.course.title}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <AudienceTag audience={slot.audience} />
          {!hideCourse && <Tag>{ageLabel[slot.course.age_group]}</Tag>}
          <Tag tone="leaf">{formatLabel[slot.format]}</Tag>
          <span className="inline-flex items-center gap-1.5 text-[0.9375rem] text-muted">
            {slot.mode === "in_person" ? <MapPin className="size-4" aria-hidden /> : <Video className="size-4" aria-hidden />}{modeLabel[slot.mode]}
          </span>
        </div>
      </div>
      <div className="flex items-center justify-between gap-4 sm:justify-end">
        <span className="text-[0.9375rem] text-muted">{placesLeft(slot)}</span>
        <ButtonLink to={`/book/${slot.id}`} size="sm" aria-label={`Book ${slot.course.title}, ${dayLong(slot.starts_at)} at ${time(slot.starts_at)}, ${audienceLabel[slot.audience]}`}>Book</ButtonLink>
      </div>
    </li>
  );
}

export function SlotDays({ slots, hideCourse }: { slots: Slot[]; hideCourse?: boolean }) {
  return (
    <div className="space-y-8">
      {byDay(slots).map(([day, items]) => (
        <section key={day} aria-label={dayLong(items[0].starts_at)}>
          <h3 className="mb-3">{dayLong(items[0].starts_at)}</h3>
          <ul className="panel divide-y divide-line">{items.map((s) => <SlotRow key={s.id} slot={s} hideCourse={hideCourse} />)}</ul>
        </section>
      ))}
    </div>
  );
}
