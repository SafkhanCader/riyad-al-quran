import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { AudienceTag, byDay } from "../../components/Slots";
import { Async, Button, Check, Choice, cx, Dialog, Empty, FormError, Input, Notice, Select, Tag, useToast } from "../../components/ui";
import { api } from "../../lib/api";
import { addDays, ageLabel, dayLong, dayShort, formatLabel, isoDay, modeLabel, time, timeRange } from "../../lib/format";
import { useForm, useMeta } from "../../lib/hooks";
import type { AdminBooking, AdminSlot, AdminStudent, Audience, Course, Format, Mode, SlotMode, Teacher } from "../../lib/types";
import { Toggles } from "../public/Book";
import { BookingItem } from "./Admin";
import { Head, useAction, useAdmin, useRefresh } from "./shared";

const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monday = (day: string) => addDays(day, -((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7));

export function AdminTimetable() {
  useMeta("Timetable");
  const [start, setStart] = useState(() => monday(isoDay()));
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<AdminSlot | null>(null);
  const query = useAdmin<AdminSlot[]>("slots", "/slots", { start, days: 7 });
  const middle = (d: string) => `${d}T12:00:00Z`;
  return (
    <>
      <Head title="Timetable" action={<Button onClick={() => setAdding(true)}>Add class times</Button>}>Choose a class to see who is coming, add a class link or cancel it.</Head>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" aria-label="Previous week" onClick={() => setStart(addDays(start, -7))}><ChevronLeft className="size-5" aria-hidden /></Button>
        <Button size="sm" variant="outline" aria-label="Next week" onClick={() => setStart(addDays(start, 7))}><ChevronRight className="size-5" aria-hidden /></Button>
        <h2 className="px-2 text-2xl" aria-live="polite">{dayShort(middle(start))} to {dayShort(middle(addDays(start, 6)))}</h2>
        {start !== monday(isoDay()) && <Button size="sm" variant="quiet" onClick={() => setStart(monday(isoDay()))}>This week</Button>}
      </div>
      <Async query={query}>{(slots) => slots.length ? (
        <div className="space-y-7">{byDay(slots).map(([day, items]) => (
          <section key={day}><h3 className="mb-2.5">{dayLong(items[0].starts_at)}</h3>
            <ul className="panel divide-y divide-line overflow-hidden">{items.map((s) => (
              <li key={s.id}><button type="button" onClick={() => setOpen(s)} className="grid w-full gap-x-5 gap-y-2 px-5 py-3.5 text-left hover:bg-sunken sm:grid-cols-[8rem_1fr_auto] sm:items-center">
                <span className="font-semibold tabular-nums">{timeRange(s.starts_at, s.ends_at)}</span>
                <span><strong>{s.course.title}</strong><span className="block text-[0.9375rem] text-muted">{ageLabel[s.course.age_group]}, {modeLabel[s.mode].toLowerCase()}, {s.teacher.name}</span></span>
                <span className="flex flex-wrap items-center gap-2">{s.clash && <Tag tone="rose">Overlaps {s.clash}</Tag>}{s.private && <Tag>By request</Tag>}{s.booked_count > 0 && s.mode !== "in_person" && !s.meeting_link && <Tag tone="brass">Needs link</Tag>}<AudienceTag audience={s.audience} /><Tag tone="leaf">{formatLabel[s.format]}</Tag><Tag tone={s.booked_count ? "brass" : "plain"}>{s.booked_count} of {s.capacity}</Tag></span>
              </button></li>
            ))}</ul>
          </section>
        ))}</div>
      ) : <Empty title="No classes this week" action={<Button onClick={() => setAdding(true)}>Add class times</Button>}>Add a single class, or repeat one every week.</Empty>}</Async>
      {adding && <AddDialog from={start < isoDay() ? isoDay() : start} onClose={() => setAdding(false)} />}
      {open && <SlotDialog slot={open} onClose={() => setOpen(null)} />}
    </>
  );
}

interface Plan { starts_at: string; ends_at: string; reason: string; skip: boolean }
function AddDialog({ from, onClose }: { from: string; onClose: () => void }) {
  const courses = useAdmin<Course[]>("courses", "/courses").data ?? [];
  const teachers = (useAdmin<Teacher[]>("teachers", "/teachers").data ?? []).filter((t) => t.active);
  const refresh = useRefresh();
  const toast = useToast();
  const [plan, setPlan] = useState<Plan[] | null>(null);
  const form = useForm({ course_id: "", teacher_id: "", repeat: "weekly" as "once" | "weekly", start_date: from, end_date: addDays(from, 41), weekdays: [] as string[], start_time: "18:30", duration_minutes: "", format: "group" as Format, mode: "online" as SlotMode, audience: "brothers" as Audience, capacity: 8, meeting_link: "", location: "", skip_prayer_clashes: true });
  const v = form.values;
  const course = courses.find((c) => String(c.id) === v.course_id) ?? courses[0];
  const teacher = v.teacher_id || String(teachers[0]?.id ?? "");
  const format = course && !course.formats.includes(v.format) ? course.formats[0] : v.format;
  const body = () => ({ ...v, course_id: course?.id, teacher_id: Number(teacher), format, duration_minutes: Number(v.duration_minutes || course?.duration_minutes), capacity: format === "individual" ? 1 : Number(v.capacity), weekdays: v.weekdays.map((d) => WEEK.indexOf(d)) });
  const finish = (text: string) => { toast(text); refresh(); onClose(); };
  const next = () => form.submit(async () => {
    if (v.repeat === "once") {
      const slot = await api.post<AdminSlot>("/admin/slots", body());
      return finish(slot.clash ? `Class added. It overlaps ${slot.clash}.` : "Class added");
    }
    if (!v.weekdays.length) throw new Error("Choose at least one day of the week.");
    setPlan(await api.post<Plan[]>("/admin/slots/series/preview", body()));
  });
  const create = () => form.submit(async () => { const r = await api.post<{ created: number }>("/admin/slots/series", body()); finish(`${r.created} ${r.created === 1 ? "class" : "classes"} added`); });

  if (plan) {
    const ready = plan.filter((p) => !p.skip).length;
    return (
      <Dialog title="Check the dates" onClose={onClose}>
        <p className="text-lg">{ready} of {plan.length} dates will be added for <strong>{course?.title}</strong>.</p>
        <ul className="panel mt-5 max-h-[45vh] divide-y divide-line overflow-y-auto">{plan.map((p) => <li key={p.starts_at} className={cx("flex flex-wrap items-center justify-between gap-2 px-4 py-2.5", p.skip && "text-muted")}><span className={cx(p.skip && "line-through")}>{dayShort(p.starts_at)}, {timeRange(p.starts_at, p.ends_at)}</span>{p.reason && <Tag tone={p.skip ? "plain" : "rose"}>{p.reason}{p.skip && ", left out"}</Tag>}</li>)}</ul>
        <div className="mt-5"><FormError>{form.error}</FormError></div>
        <div className="mt-5 flex flex-wrap gap-3"><Button busy={form.busy} disabled={!ready} onClick={create}>Add {ready} {ready === 1 ? "class" : "classes"}</Button><Button variant="quiet" onClick={() => setPlan(null)}>Change details</Button></div>
      </Dialog>
    );
  }
  return (
    <Dialog title="Add class times" onClose={onClose}>
      <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); next(); }}>
        <Select label="Class" options={courses.map((c) => ({ value: c.id, label: `${c.title} (${ageLabel[c.age_group]})` }))} {...form.text("course_id")} value={course?.id ?? ""} />
        {teachers.length > 1 && <Select label="Teacher" options={teachers.map((t) => ({ value: t.id, label: t.name }))} {...form.text("teacher_id")} value={teacher} />}
        <Choice label="For" value={v.audience} onChange={(x) => form.set("audience", x)} options={[{ value: "brothers", label: "Brothers" }, { value: "sisters", label: "Sisters" }]} />
        <Choice label="Type" value={format} onChange={(x) => form.set("format", x)} options={[{ value: "individual" as Format, label: "Individual" }, { value: "group" as Format, label: "Group" }].filter((o) => !course || course.formats.includes(o.value))} />
        {format === "group" && <Input label="Places" type="number" min={1} max={100} required {...form.text("capacity")} />}
        <Choice label="Where" value={v.mode} onChange={(x) => form.set("mode", x)} options={[{ value: "online", label: "Online" }, { value: "in_person", label: "In person" }, { value: "both", label: "Both" }]} />
        <Choice label="How often" value={v.repeat} onChange={(x) => form.set("repeat", x)} options={[{ value: "weekly", label: "Every week" }, { value: "once", label: "Once" }]} />
        {v.repeat === "weekly" && <Toggles label="Days" items={WEEK.map((d) => ({ value: d, label: d }))} chosen={v.weekdays} onFlip={(d) => form.set("weekdays", v.weekdays.includes(d) ? v.weekdays.filter((x) => x !== d) : [...v.weekdays, d])} />}
        <div className="grid gap-5 sm:grid-cols-2">
          <Input label={v.repeat === "once" ? "Date" : "From"} type="date" min={isoDay()} required {...form.text("start_date")} />
          {v.repeat === "weekly" && <Input label="Until" type="date" min={v.start_date} required {...form.text("end_date")} />}
          <Input label="Start time" type="time" required hint="UK time" {...form.text("start_time")} />
          <Input label="Length in minutes" type="number" min={15} max={240} step={5} required {...form.text("duration_minutes")} value={v.duration_minutes || course?.duration_minutes || 45} />
        </div>
        {v.repeat === "weekly" && <Check checked={v.skip_prayer_clashes} onChange={(e) => form.set("skip_prayer_clashes", e.target.checked)}>Leave out dates that overlap a prayer or Jumu'ah</Check>}
        {v.mode !== "in_person" && <Input label="Class link" type="url" optional placeholder="https://" hint="From Zoom, Google Meet or similar. Only families who book can see it." {...form.text("meeting_link")} />}
        {v.mode !== "online" && <Input label="Address" optional hint="Shown publicly on the timetable. Leave it empty to confirm it privately." {...form.text("location")} />}
        <FormError>{form.error}</FormError>
        <Button type="submit" busy={form.busy}>{v.repeat === "once" ? "Add class" : "Check the dates"}</Button>
      </form>
    </Dialog>
  );
}

function SlotDialog({ slot, onClose }: { slot: AdminSlot; onClose: () => void }) {
  const bookings = useAdmin<AdminBooking[]>("slot-bookings", `/slots/${slot.id}/bookings`);
  const teachers = (useAdmin<Teacher[]>("teachers", "/teachers").data ?? []).filter((t) => t.active || t.id === slot.teacher.id);
  const students = useAdmin<AdminStudent[]>("students", "/students", { search: "" }).data ?? [];
  const refresh = useRefresh();
  const toast = useToast();
  const { run, busy } = useAction();
  const form = useForm({ meeting_link: slot.meeting_link, location: slot.location, capacity: slot.capacity, teacher_id: String(slot.teacher.id), whole_series: false });
  const [pick, setPick] = useState("");
  const [mode, setMode] = useState<Mode>("online");
  const [cancelling, setCancelling] = useState(false);
  const [series, setSeries] = useState(false);
  const [reason, setReason] = useState("");
  const past = Date.parse(slot.ends_at) < Date.now();
  const booked = bookings.data ?? [];
  const fits = students.filter((s) => s.age_group === slot.course.age_group && s.audience === slot.audience && !booked.some((b) => b.student.id === s.id));
  if (cancelling) return (
    <Dialog title="Cancel this class?" onClose={onClose}>
      <div className="space-y-5">
        <p>{slot.course.title}, {dayLong(slot.starts_at)} at {time(slot.starts_at)}. Every booked family will get an email.</p>
        {slot.series_id && <Check checked={series} onChange={(e) => setSeries(e.target.checked)}>Also cancel every later date in this run</Check>}
        <Input label="Reason to include in the email" optional maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        <div className="flex flex-wrap gap-3"><Button variant="danger" busy={busy} onClick={() => run(() => api.del(`/admin/slots/${slot.id}`, { whole_series: series, reason }), "Class cancelled", onClose)}>Cancel class</Button><Button variant="quiet" onClick={() => setCancelling(false)}>Go back</Button></div>
      </div>
    </Dialog>
  );
  return (
    <Dialog wide title={slot.course.title} onClose={onClose}>
      <p className="text-lg">{dayLong(slot.starts_at)}, {timeRange(slot.starts_at, slot.ends_at)}</p>
      <div className="mt-2 flex flex-wrap gap-2"><AudienceTag audience={slot.audience} /><Tag>{ageLabel[slot.course.age_group]}</Tag><Tag tone="leaf">{formatLabel[slot.format]}</Tag><Tag>{modeLabel[slot.mode]}</Tag></div>
      {slot.clash && <Notice tone="rose" className="mt-4">This class overlaps {slot.clash}.</Notice>}
      <h3 className="mt-7">Students</h3>
      <Async query={bookings}>{(items) => items.length ? <ul className="panel mt-3 divide-y divide-line">{items.map((b) => <BookingItem key={b.id} booking={b} />)}</ul> : <p className="mt-2 text-muted">No one has booked yet.</p>}</Async>
      {!past && booked.length < slot.capacity && fits.length > 0 && (
        <div className="mt-5 flex flex-wrap items-end gap-3">
          <div className="min-w-52 flex-1"><Select label="Add a student" placeholder="Choose a student" options={fits.map((s) => ({ value: s.id, label: `${s.first_name} ${s.last_name} (${s.user.name})` }))} value={pick} onChange={(e) => setPick(e.target.value)} /></div>
          {slot.mode === "both" && <Select label="Joining" options={[{ value: "online", label: "Online" }, { value: "in_person", label: "In person" }]} value={mode} onChange={(e) => setMode(e.target.value as Mode)} />}
          <Button variant="outline" busy={busy} disabled={!pick} onClick={() => run(() => api.post("/admin/bookings", { slot_id: slot.id, student_id: Number(pick), attend_mode: slot.mode === "both" ? mode : slot.mode }), "Student added", () => setPick(""))}>Add</Button>
        </div>
      )}
      {!past && (
        <form className="mt-8 space-y-5 border-t border-line pt-7" onSubmit={(e) => { e.preventDefault(); form.submit(async () => { const { capacity, teacher_id, ...rest } = form.values; await api.patch(`/admin/slots/${slot.id}`, { ...rest, teacher_id: Number(teacher_id), ...(slot.format === "group" ? { capacity: Number(capacity) } : {}) }); toast("Class saved"); refresh(); onClose(); }); }}>
          <h3>Class details</h3>
          {slot.mode !== "in_person" && <Input label="Class link" type="url" optional placeholder="https://" {...form.text("meeting_link")} />}
          {slot.mode !== "online" && <Input label="Address" optional {...form.text("location")} />}
          <div className="grid gap-5 sm:grid-cols-2">{slot.format === "group" && <Input label="Places" type="number" min={Math.max(1, slot.booked_count)} max={100} {...form.text("capacity")} />}{teachers.length > 1 && <Select label="Teacher" options={teachers.map((t) => ({ value: t.id, label: t.name }))} {...form.text("teacher_id")} />}</div>
          {slot.series_id && <Check checked={form.values.whole_series} onChange={(e) => form.set("whole_series", e.target.checked)}>Use these details for every later date in this run</Check>}
          <FormError>{form.error}</FormError>
          <div className="flex flex-wrap gap-3"><Button type="submit" busy={form.busy}>Save class</Button><Button variant="danger" onClick={() => setCancelling(true)}>Cancel class</Button></div>
        </form>
      )}
    </Dialog>
  );
}
