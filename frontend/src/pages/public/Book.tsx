import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarCheck2 } from "lucide-react";
import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { PageHead } from "../../components/Layout";
import { AudienceTag } from "../../components/Slots";
import { StudentForm } from "../../components/StudentForm";
import { Async, Button, ButtonLink, Check, Choice, cx, Empty, FormError, Loading, Select, Tag, Textarea } from "../../components/ui";
import { api } from "../../lib/api";
import { ageLabel, audienceLabel, dayLong, formatLabel, modeLabel, options, placesLeft, subjectLabel, time, timeRange } from "../../lib/format";
import { useForm, useMeta, useUser } from "../../lib/hooks";
import type { Booking, ClassRequest, Format, Mode, Slot, Student, Subject } from "../../lib/types";
import { RegisterForm, SignInForm } from "./Auth";

export const useStudents = (enabled = true) => useQuery({ queryKey: ["account", "students"], queryFn: () => api.get<Student[]>("/account/students"), enabled });

/** Signing in happens on the same page, so nobody loses the class they picked. */
function SignInStep() {
  const [mode, setMode] = useState<"new" | "existing">("new");
  return (
    <div className="space-y-6">
      <Choice label="Do you have an account?" value={mode} onChange={setMode} options={[{ value: "new", label: "I am new" }, { value: "existing", label: "I have an account" }]} />
      {mode === "new" ? <RegisterForm onDone={() => {}} /> : <SignInForm onDone={() => {}} />}
    </div>
  );
}

function StudentPicker({ students, value, onChange, reason }: { students: Student[]; value: number | null; onChange: (id: number) => void; reason?: (s: Student) => string }) {
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">Who is this for?</legend>
      <div className="space-y-2">
        {students.map((s) => {
          const why = reason?.(s) ?? "";
          return (
            <label key={s.id} className={cx("flex items-center gap-3 rounded-lg border px-4 py-3", why ? "border-line opacity-70" : "cursor-pointer hover:border-leaf", value === s.id ? "border-leaf bg-leaf-soft" : "border-line bg-surface")}>
              <input type="radio" name="student" className="size-5 accent-leaf" disabled={!!why} checked={value === s.id} onChange={() => onChange(s.id)} />
              <span><strong>{s.first_name} {s.last_name}</strong><span className="block text-[0.9375rem] text-muted">{why || `${ageLabel[s.age_group]}, ${audienceLabel[s.audience].toLowerCase()}`}</span></span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function BookPage() {
  const id = useParams().id ?? "";
  useMeta("Book a class");
  const client = useQueryClient();
  const { user, loading } = useUser();
  const query = useQuery({ queryKey: ["slot", id], queryFn: () => api.get<Slot>(`/slots/${id}`), retry: false });
  const students = useStudents(!!user && user.role === "member");
  const [adding, setAdding] = useState(false);
  const [done, setDone] = useState<{ bookings: Booking[]; skipped: number } | null>(null);
  const form = useForm({ student_id: null as number | null, attend_mode: "online" as Mode, note: "", whole_series: false });

  if (done) {
    const [first] = done.bookings;
    return (
      <div className="shell max-w-3xl py-16">
        <CalendarCheck2 className="size-12 text-brass" aria-hidden />
        <div role="status"><h1 className="mt-4">{first.student.first_name} is booked in</h1></div>
        <p className="mt-3 text-lg text-muted">We have emailed the details to {user?.email}.</p>
        <div className="panel mt-8 divide-y divide-line">
          {done.bookings.map((b) => <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><p><strong>{dayLong(b.slot.starts_at)}</strong><span className="block text-muted">{timeRange(b.slot.starts_at, b.slot.ends_at)}, reference {b.reference}</span></p><Tag tone={b.payment === "free" ? "leaf" : "brass"}>{b.payment === "free" ? "Free first class" : "Fee to arrange"}</Tag></div>)}
        </div>
        {done.skipped > 0 && <p className="mt-4">{done.skipped} later {done.skipped === 1 ? "date was" : "dates were"} left out because the class was full or {first.student.first_name} already had a class.</p>}
        <p className="mt-5">{first.attend_mode === "online" ? "Your class link is under My bookings. Open it a few minutes before the class starts." : first.slot.location ? `Please come to: ${first.slot.location}` : "We will confirm the address with you before the class."}</p>
        <div className="mt-8 flex flex-wrap gap-3"><ButtonLink to="/account/bookings">View my bookings</ButtonLink><ButtonLink to="/timetable" variant="outline">Book another class</ButtonLink></div>
      </div>
    );
  }

  const submit = (slot: Slot) => form.submit(async () => {
    if (!form.values.student_id) throw new Error("Choose who the class is for.");
    try {
      const result = await api.post<{ bookings: Booking[]; skipped: number }>("/account/bookings", { ...form.values, slot_id: slot.id, attend_mode: slot.mode === "both" ? form.values.attend_mode : slot.mode });
      window.scrollTo(0, 0);
      setDone(result);
    } finally {
      client.invalidateQueries({ queryKey: ["slots"] });
      client.invalidateQueries({ queryKey: ["slot", id] });
      client.invalidateQueries({ queryKey: ["account", "bookings"] });
    }
  });

  return (
    <>
      <PageHead title="Book a class" />
      <div className="shell py-12">
        {query.error ? <Empty title="This class is no longer available" action={<ButtonLink to="/timetable">See open classes</ButtonLink>}>It may be full, cancelled or already finished.</Empty> : (
          <Async query={query}>
            {(slot) => {
              const reason = (s: Student) => s.age_group !== slot.course.age_group ? `This class is for ${ageLabel[slot.course.age_group].toLowerCase()} students` : s.audience !== slot.audience ? `This class is for ${slot.audience}` : "";
              const full = slot.booked_count >= slot.capacity;
              const list = students.data ?? [];
              const none = students.isSuccess && !list.some((s) => !reason(s));
              return (
                <div className="grid gap-10 lg:grid-cols-[22rem_1fr] lg:gap-16">
                  <aside className="h-fit rounded-xl bg-night p-6 text-white lg:sticky lg:top-28">
                    <h2 className="text-2xl">{slot.course.title}</h2>
                    <p className="mt-4 font-display text-xl text-gold">{dayLong(slot.starts_at)}</p>
                    <p className="font-semibold">{timeRange(slot.starts_at, slot.ends_at)} UK time</p>
                    <div className="mt-4 flex flex-wrap gap-2"><AudienceTag audience={slot.audience} /><Tag>{ageLabel[slot.course.age_group]}</Tag><Tag tone="leaf">{formatLabel[slot.format]}</Tag></div>
                    <dl className="mt-5 space-y-2 border-t border-white/20 pt-5 text-white/85"><div>{modeLabel[slot.mode]}{slot.location && slot.mode !== "online" && `, ${slot.location}`}</div><div>With {slot.teacher.name}</div><div>{full ? "Fully booked" : placesLeft(slot)}</div></dl>
                    <Link to="/timetable" className="mt-5 inline-block font-semibold text-gold underline underline-offset-4">Choose a different time</Link>
                  </aside>
                  <div className="max-w-2xl">
                    {full ? <Empty title="This class is now full" action={<><ButtonLink to={`/class/${slot.course.slug}`}>Other times for this class</ButtonLink><ButtonLink to="/request" variant="outline">Request a time</ButtonLink></>} />
                      : loading ? <Loading />
                      : !user ? <SignInStep />
                      : user.role === "admin" ? <Empty title="You are signed in as the administrator" action={<ButtonLink to="/admin/timetable">Open the timetable</ButtonLink>}>Add a student to a class from the admin timetable instead.</Empty>
                      : (
                        <Async query={students}>{() => (adding || none ? (
                          <div>
                            <h2 className="mb-5 text-2xl">{list.length ? "Add a student for this class" : "Add your first student"}</h2>
                            <StudentForm defaults={{ age_group: slot.course.age_group, audience: slot.audience }} onDone={(s) => { setAdding(false); if (!reason(s)) form.set("student_id", s.id); }} onCancel={none ? undefined : () => setAdding(false)} />
                          </div>
                        ) : (
                          <form className="space-y-7" onSubmit={(e) => { e.preventDefault(); submit(slot); }}>
                            <div><StudentPicker students={list} value={form.values.student_id} onChange={(x) => form.set("student_id", x)} reason={reason} /><Button variant="quiet" size="sm" className="mt-3" onClick={() => setAdding(true)}>Add another student</Button></div>
                            {slot.mode === "both" && <Choice label="How will you join?" value={form.values.attend_mode} onChange={(x) => form.set("attend_mode", x)} options={[{ value: "online", label: "Online" }, { value: "in_person", label: "In person" }]} />}
                            {slot.series_id && <Check checked={form.values.whole_series} onChange={(e) => form.set("whole_series", e.target.checked)}><strong>Book the later dates too</strong><span className="block text-muted">Reserves every remaining {new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "Europe/London" }).format(new Date(slot.starts_at))} at {time(slot.starts_at)} in this run. You can cancel any of them.</span></Check>}
                            <Textarea label="Note for the teacher" optional rows={3} maxLength={600} {...form.text("note")} />
                            <p className="border-l-2 border-gold pl-4">Each student's first class is free. Fees for later classes are arranged directly with the teacher, and nothing is charged here.</p>
                            <FormError>{form.error}</FormError>
                            <Button type="submit" busy={form.busy}>Confirm booking</Button>
                          </form>
                        ))}</Async>
                      )}
                  </div>
                </div>
              );
            }}
          </Async>
        )}
      </div>
    </>
  );
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TIMES = [{ value: "morning", label: "Morning" }, { value: "afternoon", label: "Afternoon" }, { value: "evening", label: "Evening" }];

export function RequestPage() {
  useMeta("Request a class", "Tell us what you would like to learn and when you are free, and we will try to offer a time.");
  const [params] = useSearchParams();
  const client = useQueryClient();
  const { user, loading } = useUser();
  const students = useStudents(!!user && user.role === "member");
  const [adding, setAdding] = useState(false);
  const [done, setDone] = useState<ClassRequest | null>(null);
  const wanted = params.get("subject") as Subject | null;
  const form = useForm({ student_id: null as number | null, subject: (wanted && wanted in subjectLabel ? wanted : "quran") as Subject, format: "individual" as Format, mode: "online" as Mode, preferred_days: [] as string[], preferred_times: [] as string[], message: "" });
  const v = form.values;
  const flip = (key: "preferred_days" | "preferred_times", item: string) => form.set(key, v[key].includes(item) ? v[key].filter((x) => x !== item) : [...v[key], item]);
  const submit = () => form.submit(async () => {
    if (!v.student_id) throw new Error("Choose who the class is for.");
    if (!v.preferred_days.length || !v.preferred_times.length) throw new Error("Choose at least one day and one time of day.");
    const saved = await api.post<ClassRequest>("/account/requests", v);
    client.invalidateQueries({ queryKey: ["account", "requests"] });
    setDone(saved);
  });
  return (
    <>
      <PageHead title="Request a class"><p>Tell us what you would like to learn and when you are free. We will reply by email with a time you can accept.</p></PageHead>
      <div className="shell max-w-3xl py-12">
        {done ? <Empty title="Request sent" action={<><ButtonLink to="/account/requests">View my requests</ButtonLink><ButtonLink to="/" variant="outline">Go home</ButtonLink></>}>Your reference is {done.reference}. We will email {user?.email} when there is an answer.</Empty>
          : loading ? <Loading /> : !user ? <SignInStep />
          : user.role === "admin" ? <Empty title="You are signed in as the administrator" action={<ButtonLink to="/admin/requests">See class requests</ButtonLink>} />
          : (
            <Async query={students}>{(list) => adding || !list.length ? (
              <div><h2 className="mb-5 text-2xl">{list.length ? "Add a student" : "Add your first student"}</h2><StudentForm onDone={(s) => { setAdding(false); form.set("student_id", s.id); }} onCancel={list.length ? () => setAdding(false) : undefined} /></div>
            ) : (
              <form className="space-y-7" onSubmit={(e) => { e.preventDefault(); submit(); }}>
                <div><StudentPicker students={list} value={v.student_id} onChange={(x) => form.set("student_id", x)} /><Button variant="quiet" size="sm" className="mt-3" onClick={() => setAdding(true)}>Add another student</Button></div>
                <Select label="What would you like to learn?" options={options(subjectLabel)} {...form.text("subject")} />
                <Choice label="Type of class" value={v.format} onChange={(x) => form.set("format", x)} options={[{ value: "individual", label: "Individual" }, { value: "group", label: "Group" }]} />
                <Choice label="Where" value={v.mode} onChange={(x) => form.set("mode", x)} options={[{ value: "online", label: "Online" }, { value: "in_person", label: "In person" }]} />
                <Toggles label="Days that suit you" items={DAYS.map((d) => ({ value: d, label: d }))} chosen={v.preferred_days} onFlip={(x) => flip("preferred_days", x)} />
                <Toggles label="Times that suit you" items={TIMES} chosen={v.preferred_times} onFlip={(x) => flip("preferred_times", x)} />
                <Textarea label="Anything else" optional maxLength={1000} {...form.text("message")} />
                <FormError>{form.error}</FormError>
                <Button type="submit" busy={form.busy}>Send request</Button>
              </form>
            )}</Async>
          )}
      </div>
    </>
  );
}

export function Toggles({ label, items, chosen, onFlip }: { label: string; items: { value: string; label: string }[]; chosen: string[]; onFlip: (value: string) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {items.map((i) => <button key={i.value} type="button" aria-pressed={chosen.includes(i.value)} onClick={() => onFlip(i.value)} className={cx("min-h-11 min-w-14 rounded-lg border px-4 font-medium transition-colors", chosen.includes(i.value) ? "border-leaf bg-leaf text-on-leaf" : "border-line bg-surface hover:border-leaf")}>{i.label}</button>)}
      </div>
    </fieldset>
  );
}
