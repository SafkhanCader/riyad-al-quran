import { BookOpen, CalendarDays, Clapperboard, GraduationCap, Inbox, LayoutDashboard, LogOut, MessageSquare, MoonStar, Newspaper, Settings, UserRound, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Brand, ThemeToggle } from "../../components/Layout";
import { AudienceTag } from "../../components/Slots";
import { Async, Button, ButtonLink, Confirm, cx, Dialog, Empty, FormError, Input, Loading, Notice, Select, Tag, Textarea } from "../../components/ui";
import { api } from "../../lib/api";
import { addDays, ageLabel, dayFull, dayLong, dayShort, formatLabel, isoDay, levelLabel, modeLabel, options, paymentLabel, statusLabel, subjectLabel, time, timeRange } from "../../lib/format";
import { useForm, useMeta, useSession, useUser } from "../../lib/hooks";
import type { AdminBooking, AdminRequest, AdminStudent, Course, Message, Overview as OverviewData, Payment, Teacher } from "../../lib/types";
import { paymentTone, statusTone } from "../account/Account";
import { Head, useAction, useAdmin, useRefresh } from "./shared";

const nav = [
  ["/admin", "Overview", LayoutDashboard], ["/admin/timetable", "Timetable", CalendarDays], ["/admin/bookings", "Bookings", BookOpen], ["/admin/requests", "Requests", Inbox],
  ["/admin/students", "Students", Users], ["/admin/messages", "Messages", MessageSquare], ["/admin/classes", "Classes", GraduationCap], ["/admin/teachers", "Teachers", UserRound],
  ["/admin/videos", "Videos", Clapperboard], ["/admin/articles", "Articles", Newspaper], ["/admin/prayer", "Prayer times", MoonStar], ["/admin/settings", "Settings", Settings],
] as const;

export function AdminLayout() {
  const { user, loading } = useUser();
  const { signOut } = useSession();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); }, [pathname]);
  if (loading) return <Loading />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(pathname)}`} replace />;
  if (user.role !== "admin") return <Navigate to="/account" replace />;
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15.5rem_1fr]">
      <div className="no-print bg-night-deep text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 lg:py-6"><Brand light /><Button variant="ghostlight" size="sm" className="lg:hidden" aria-expanded={open} aria-controls="admin-nav" onClick={() => setOpen(!open)}>Menu</Button></div>
        <nav id="admin-nav" aria-label="Admin" className={cx("px-3 pb-4 lg:block lg:flex-1", !open && "hidden")}>
          {nav.map(([to, label, Icon]) => <NavLink key={to} to={to} end={to === "/admin"} className={({ isActive }) => cx("flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium", isActive ? "bg-gold text-night-deep" : "text-white/85 hover:bg-white/10")}><Icon className="size-4.5" aria-hidden />{label}</NavLink>)}
          <button type="button" onClick={async () => { await signOut(); navigate("/"); }} className="mt-3 flex min-h-11 w-full items-center gap-3 rounded-lg border-t border-white/15 px-3 font-medium text-white/85 hover:bg-white/10"><LogOut className="size-4.5" aria-hidden />Sign out</button>
        </nav>
      </div>
      <div className="min-w-0">
        <div className="no-print flex items-center justify-end gap-2 border-b border-line px-5 py-2"><Link to="/" className="textlink mr-2">View website</Link><ThemeToggle /></div>
        <main className="mx-auto max-w-6xl px-5 py-9 sm:px-8"><Outlet /></main>
      </div>
    </div>
  );
}

export function Overview() {
  useMeta("Admin overview");
  const { user } = useUser();
  const query = useAdmin<OverviewData>("overview", "/overview");
  return (
    <>
      <Head title={`Assalamu alaikum, ${user?.name.split(" ")[0]}`} action={<ButtonLink to="/admin/timetable">Add class times</ButtonLink>}>{dayLong(new Date())}</Head>
      <Async query={query}>
        {(d) => {
          const tasks = [
            d.requests && { to: "/admin/requests", text: `${d.requests} class ${d.requests === 1 ? "request needs" : "requests need"} an answer` },
            d.messages && { to: "/admin/messages", text: `${d.messages} new ${d.messages === 1 ? "message" : "messages"}` },
            d.missing_links && { to: "/admin/timetable", text: `${d.missing_links} booked online ${d.missing_links === 1 ? "class has" : "classes have"} no class link yet` },
            d.fees_due && { to: "/admin/bookings?view=fees", text: `${d.fees_due} past ${d.fees_due === 1 ? "class has a fee" : "classes have fees"} to collect` },
            d.jamaat_out_of_date && { to: "/admin/prayer", text: "Jamaat times are out of date, so they are hidden from visitors" },
            !d.email_ready && { to: "/admin/settings", text: "Emails are not being sent yet. Ask your developer to add the email key." },
          ].filter((t) => !!t);
          return (
            <div className="space-y-10">
              <p className="text-lg"><strong className="font-display text-2xl text-brass">{d.today}</strong> booked {d.today === 1 ? "class" : "classes"} today, <strong className="font-display text-2xl text-brass">{d.week}</strong> student {d.week === 1 ? "booking" : "bookings"} in the next seven days, and <strong className="font-display text-2xl text-brass">{d.open_places}</strong> open {d.open_places === 1 ? "place" : "places"} on the timetable.</p>
              <section><h2 className="mb-4 text-2xl">To do</h2>{tasks.length ? <ul className="panel divide-y divide-line">{tasks.map((t) => <li key={t.text}><Link to={t.to} className="block px-5 py-4 font-medium hover:bg-sunken hover:underline">{t.text}</Link></li>)}</ul> : <p className="text-muted">Nothing is waiting for you.</p>}</section>
              <section><h2 className="mb-4 text-2xl">Next booked classes</h2>{d.upcoming.length ? <ul className="panel divide-y divide-line">{d.upcoming.map((s) => <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><div><p className="font-semibold">{s.course.title}</p><p className="text-muted">{dayLong(s.starts_at)}, {timeRange(s.starts_at, s.ends_at)}</p></div><div className="flex items-center gap-2"><AudienceTag audience={s.audience} /><Tag>{s.booked_count} of {s.capacity} booked</Tag></div></li>)}</ul> : <Empty title="No booked classes yet" action={<ButtonLink to="/admin/timetable">Open the timetable</ButtonLink>}>Classes appear here as soon as a family books.</Empty>}</section>
            </div>
          );
        }}
      </Async>
    </>
  );
}

export function BookingItem({ booking: b }: { booking: AdminBooking }) {
  const { run, busy } = useAction();
  const [ask, setAsk] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const started = Date.parse(b.slot.starts_at) <= Date.now();
  const patch = (data: object, done: string, then?: () => void) => run(() => api.patch(`/admin/bookings/${b.id}`, data), done, then);
  return (
    <li className="px-5 py-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <p className="text-lg font-semibold">{b.student.first_name} {b.student.last_name}</p>
          <p>{b.slot.course.title}, {dayShort(b.slot.starts_at)}, {timeRange(b.slot.starts_at, b.slot.ends_at)}</p>
          <p className="break-words text-[0.9375rem] text-muted">{b.user.name}, <a className="textlink" href={`mailto:${b.user.email}`}>{b.user.email}</a>{b.user.phone && `, ${b.user.phone}`}</p>
          {b.note && <p className="mt-2 border-l-2 border-gold pl-3">{b.note}</p>}
          {b.admin_note && <p className="mt-2 text-[0.9375rem]"><strong>Your note:</strong> {b.admin_note}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2"><AudienceTag audience={b.student.audience} /><Tag>{modeLabel[b.attend_mode]}</Tag><Tag tone={statusTone[b.status]}>{statusLabel[b.status]}</Tag><Tag tone={paymentTone[b.payment]}>{paymentLabel[b.payment]}</Tag><span className="text-sm text-muted">{b.reference}</span></div>
      </div>
      {b.status !== "cancelled" && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <select aria-label="Payment" className="control min-h-10! w-auto! py-1.5!" value={b.payment} disabled={busy} onChange={(e) => patch({ payment: e.target.value as Payment }, "Payment updated")}>{options(paymentLabel).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
          {started && b.status !== "attended" && <Button size="sm" variant="outline" disabled={busy} onClick={() => patch({ status: "attended" }, "Marked as attended")}>Attended</Button>}
          {started && b.status !== "missed" && <Button size="sm" variant="quiet" disabled={busy} onClick={() => patch({ status: "missed" }, "Marked as missed")}>Missed</Button>}
          {b.status === "confirmed" && <Button size="sm" variant="quiet" onClick={() => setAsk(true)}>Cancel booking</Button>}
          <Button size="sm" variant="quiet" onClick={() => setNote(b.admin_note)}>{b.admin_note ? "Edit note" : "Add note"}</Button>
        </div>
      )}
      {ask && <Confirm title="Cancel this booking?" action="Cancel booking" busy={busy} onClose={() => setAsk(false)} onConfirm={() => patch({ status: "cancelled" }, "Booking cancelled", () => setAsk(false))}><p>{b.student.first_name}'s place will be freed and {b.user.name} will get an email.</p></Confirm>}
      {note !== null && <Dialog title="Private note" onClose={() => setNote(null)}><form className="space-y-5" onSubmit={(e) => { e.preventDefault(); patch({ admin_note: note }, "Note saved", () => setNote(null)); }}><Textarea label="Note" hint="Only you can see this." maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} /><Button type="submit" busy={busy}>Save note</Button></form></Dialog>}
    </li>
  );
}

const views = [["upcoming", "Upcoming"], ["past", "Past"], ["fees", "Fees to collect"], ["cancelled", "Cancelled"]] as const;
export function AdminBookings() {
  useMeta("Bookings");
  const [view, setView] = useState(() => (new URLSearchParams(location.search).get("view") === "fees" ? "fees" : "upcoming") as (typeof views)[number][0]);
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => { const t = setTimeout(() => setSearch(typed), 300); return () => clearTimeout(t); }, [typed]);
  const query = useAdmin<AdminBooking[]>("bookings", "/bookings", { view, search });
  return (
    <>
      <Head title="Bookings">Mark attendance and record fees you have collected.</Head>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1">{views.map(([v, l]) => <Button key={v} size="sm" variant={v === view ? "primary" : "quiet"} aria-pressed={v === view} onClick={() => setView(v)}>{l}</Button>)}</div>
        <input type="search" aria-label="Search by student or reference" placeholder="Student or reference" className="control w-full! sm:w-64!" value={typed} onChange={(e) => setTyped(e.target.value)} />
      </div>
      <Async query={query}>{(items) => items.length ? <ul className="panel divide-y divide-line">{items.map((b) => <BookingItem key={b.id} booking={b} />)}</ul> : <Empty title={search ? "No bookings match" : "Nothing here"}>{search ? "Try another name or reference." : "Bookings will appear here."}</Empty>}</Async>
    </>
  );
}

export function AdminStudents() {
  useMeta("Students");
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<AdminStudent | null>(null);
  useEffect(() => { const t = setTimeout(() => setSearch(typed), 300); return () => clearTimeout(t); }, [typed]);
  const query = useAdmin<AdminStudent[]>("students", "/students", { search });
  const history = useAdmin<AdminBooking[]>("history", "/bookings", { student_id: open?.id ?? -1 });
  return (
    <>
      <Head title="Students" action={<input type="search" aria-label="Search students" placeholder="Search by name" className="control w-full! sm:w-64!" value={typed} onChange={(e) => setTyped(e.target.value)} />} />
      <Async query={query}>{(list) => list.length ? <ul className="panel divide-y divide-line">{list.map((s) => (
        <li key={s.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="min-w-0"><p className="text-lg font-semibold">{s.first_name} {s.last_name}</p><p className="break-words text-muted">{s.relation === "self" ? "Account holder" : `Child of ${s.user.name}`}, {s.user.email}</p></div>
          <div className="flex flex-wrap items-center gap-2"><AudienceTag audience={s.audience} /><Tag>{ageLabel[s.age_group]}</Tag><Tag>{levelLabel[s.level]}</Tag><Button size="sm" variant="quiet" onClick={() => setOpen(s)}>{s.bookings} {s.bookings === 1 ? "class" : "classes"}</Button></div>
        </li>
      ))}</ul> : <Empty title={search ? "No students match" : "No students yet"}>{search ? "Try another name." : "Students appear when families add them."}</Empty>}</Async>
      {open && <Dialog wide title={`${open.first_name} ${open.last_name}`} onClose={() => setOpen(null)}>
        <p>{open.user.name}, {open.user.email}{open.user.phone && `, ${open.user.phone}`}</p>
        {open.notes && <Notice tone="brass" className="mt-4" title="Family's note">{open.notes}</Notice>}
        <div className="-mx-5 mt-5 border-t border-line sm:-mx-7"><Async query={history}>{(items) => items.length ? <ul className="divide-y divide-line">{items.map((b) => <BookingItem key={b.id} booking={b} />)}</ul> : <p className="p-6 text-muted">No classes booked yet.</p>}</Async></div>
      </Dialog>}
    </>
  );
}

const requestStatus = { new: "New", offered: "Waiting for family", accepted: "Accepted", declined: "Declined", withdrawn: "Withdrawn" } as const;
export function AdminRequests() {
  useMeta("Class requests");
  const query = useAdmin<AdminRequest[]>("requests", "/requests");
  const [offer, setOffer] = useState<AdminRequest | null>(null);
  const [decline, setDecline] = useState<AdminRequest | null>(null);
  return (
    <>
      <Head title="Class requests">Offer a time and the family confirms it from their account. Nothing is booked until they accept.</Head>
      <Async query={query}>{(items) => items.length ? <ul className="space-y-4">{items.map((r) => (
        <li key={r.id} className="panel p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3"><h2 className="text-2xl">{subjectLabel[r.subject]} for {r.student.first_name} {r.student.last_name}</h2><Tag tone={r.status === "new" ? "brass" : r.status === "accepted" ? "leaf" : "plain"}>{requestStatus[r.status]}</Tag></div>
          <div className="mt-2 flex flex-wrap items-center gap-2"><AudienceTag audience={r.student.audience} /><Tag>{ageLabel[r.student.age_group]}</Tag><Tag>{levelLabel[r.student.level]}</Tag><Tag tone="leaf">{formatLabel[r.format]}</Tag><Tag>{modeLabel[r.mode]}</Tag></div>
          <p className="mt-3"><strong>{r.preferred_days.join(", ")}</strong> in the {r.preferred_times.join(" or ")}</p>
          <p className="break-words text-muted">{r.user.name}, <a className="textlink" href={`mailto:${r.user.email}`}>{r.user.email}</a>{r.user.phone && `, ${r.user.phone}`}. Sent {dayFull(r.created_at)}.</p>
          {r.message && <p className="mt-3 whitespace-pre-line border-l-2 border-gold pl-4">{r.message}</p>}
          {r.offer && <p className="mt-3"><strong>Offered:</strong> {r.offer.course_title}, {dayLong(r.offer.starts_at)}, {timeRange(r.offer.starts_at, r.offer.ends_at)}</p>}
          {r.reply && <p className="mt-2 text-muted"><strong>Your reply:</strong> {r.reply}</p>}
          {(r.status === "new" || r.status === "offered") && <div className="mt-5 flex flex-wrap gap-3"><Button size="sm" onClick={() => setOffer(r)}>{r.status === "new" ? "Offer a time" : "Change offer"}</Button><Button size="sm" variant="quiet" onClick={() => setDecline(r)}>Decline</Button></div>}
        </li>
      ))}</ul> : <Empty title="No requests">When a family cannot find a suitable time, their request will appear here.</Empty>}</Async>
      {offer && <OfferDialog request={offer} onClose={() => setOffer(null)} />}
      {decline && <DeclineDialog request={decline} onClose={() => setDecline(null)} />}
    </>
  );
}
function OfferDialog({ request: r, onClose }: { request: AdminRequest; onClose: () => void }) {
  const courses = useAdmin<Course[]>("courses", "/courses").data?.filter((c) => c.age_group === r.student.age_group) ?? [];
  const teachers = useAdmin<Teacher[]>("teachers", "/teachers").data?.filter((t) => t.active) ?? [];
  const refresh = useRefresh();
  const form = useForm({ course_id: "", teacher_id: "", start_date: addDays(isoDay(), 1), start_time: "18:00", duration_minutes: 45, meeting_link: "", location: "", reply: r.reply });
  const course = form.values.course_id || String((courses.find((c) => c.subject === r.subject) ?? courses[0])?.id ?? "");
  const teacher = form.values.teacher_id || String(teachers[0]?.id ?? "");
  return (
    <Dialog title={`Offer a time to ${r.student.first_name}`} onClose={onClose}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); form.submit(async () => { await api.post(`/admin/requests/${r.id}/offer`, { ...form.values, course_id: Number(course), teacher_id: Number(teacher), duration_minutes: Number(form.values.duration_minutes) }); refresh(); onClose(); }); }}>
        <Select label="Class" required options={courses.map((c) => ({ value: c.id, label: c.title }))} {...form.text("course_id")} value={course} />
        <Select label="Teacher" required options={teachers.map((t) => ({ value: t.id, label: t.name }))} {...form.text("teacher_id")} value={teacher} />
        <div className="grid gap-5 sm:grid-cols-3"><Input label="Date" type="date" required min={isoDay()} {...form.text("start_date")} /><Input label="Start" type="time" required {...form.text("start_time")} /><Input label="Minutes" type="number" min={15} max={240} step={5} required {...form.text("duration_minutes")} /></div>
        {r.mode === "online" ? <Input label="Class link" type="url" optional placeholder="https://" {...form.text("meeting_link")} /> : <Input label="Address" optional {...form.text("location")} />}
        <Textarea label="Message to the family" optional rows={3} maxLength={1000} {...form.text("reply")} />
        <FormError>{form.error}</FormError>
        <Button type="submit" busy={form.busy}>Send offer</Button>
      </form>
    </Dialog>
  );
}
function DeclineDialog({ request: r, onClose }: { request: AdminRequest; onClose: () => void }) {
  const refresh = useRefresh();
  const form = useForm({ reply: "" });
  return (
    <Dialog title="Decline this request?" onClose={onClose}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); form.submit(async () => { await api.post(`/admin/requests/${r.id}/decline`, form.values); refresh(); onClose(); }); }}>
        <Textarea label={`Message to ${r.user.name}`} required minLength={5} maxLength={1000} hint="A short reason, and another option if there is one, helps." {...form.text("reply")} />
        <FormError>{form.error}</FormError>
        <Button type="submit" variant="danger" busy={form.busy}>Decline request</Button>
      </form>
    </Dialog>
  );
}

export function AdminMessages() {
  useMeta("Messages");
  const query = useAdmin<Message[]>("messages", "/messages");
  const { run, busy } = useAction();
  const [openId, setOpenId] = useState<number | null>(null);
  const [removing, setRemoving] = useState<Message | null>(null);
  const reply = useForm({ message: "" });
  const refresh = useRefresh();
  return (
    <>
      <Head title="Messages">From the contact form. Your replies go to the person's email.</Head>
      <Async query={query}>{(items) => items.length ? <ul className="panel divide-y divide-line">{items.map((m) => {
        const open = openId === m.id;
        return (
          <li key={m.id}>
            <button type="button" aria-expanded={open} onClick={() => { setOpenId(open ? null : m.id); reply.setValues({ message: "" }); reply.setError(""); }} className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-4 text-left hover:bg-sunken">
              <span className="min-w-0"><strong className="block">{m.name}: {m.topic}</strong><span className="text-muted">{dayFull(m.created_at)}, {time(m.created_at)}</span></span>
              <Tag tone={m.status === "new" ? "brass" : m.status === "replied" ? "leaf" : "plain"}>{{ new: "New", replied: "Replied", closed: "Closed" }[m.status]}</Tag>
            </button>
            {open && <div className="space-y-5 border-t border-line px-5 py-5">
              <p className="text-muted"><a className="textlink" href={`mailto:${m.email}`}>{m.email}</a>{m.phone && `, ${m.phone}`}</p>
              <p className="max-w-[70ch] whitespace-pre-line break-words">{m.message}</p>
              {m.replies.map((r) => <Notice key={r.sent_at} title={`Your reply, ${dayFull(r.sent_at)}`}><p className="whitespace-pre-line">{r.message}</p></Notice>)}
              <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); reply.submit(async () => { await api.post(`/admin/messages/${m.id}/reply`, reply.values); reply.setValues({ message: "" }); refresh(); }); }}>
                <Textarea label="Reply by email" required maxLength={4000} hint={`Starts with “Assalamu alaikum ${m.name},”`} {...reply.text("message")} />
                <FormError>{reply.error}</FormError>
                <div className="flex flex-wrap gap-2"><Button type="submit" size="sm" busy={reply.busy}>Send reply</Button><Button size="sm" variant="quiet" disabled={busy} onClick={() => run(() => api.patch(`/admin/messages/${m.id}`, { status: m.status === "closed" ? "new" : "closed" }), m.status === "closed" ? "Message reopened" : "Message closed")}>{m.status === "closed" ? "Reopen" : "Close"}</Button><Button size="sm" variant="quiet" onClick={() => setRemoving(m)}>Delete</Button></div>
              </form>
            </div>}
          </li>
        );
      })}</ul> : <Empty title="No messages">Messages from the contact page will appear here.</Empty>}</Async>
      {removing && <Confirm title="Delete this message?" action="Delete message" busy={busy} onClose={() => setRemoving(null)} onConfirm={() => run(() => api.del(`/admin/messages/${removing.id}`), "Message deleted", () => setRemoving(null))}><p>The message from {removing.name} and your replies will be permanently deleted.</p></Confirm>}
    </>
  );
}
