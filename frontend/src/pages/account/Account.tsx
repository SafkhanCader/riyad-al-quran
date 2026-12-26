import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, LogOut, MapPin } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { AudienceTag } from "../../components/Slots";
import { StudentForm } from "../../components/StudentForm";
import { Async, Button, ButtonLink, Confirm, cx, Dialog, Empty, FormError, Input, Loading, Notice, Tag, useToast } from "../../components/ui";
import type { Tone } from "../../components/ui";
import { api, messageOf } from "../../lib/api";
import { ageLabel, dayLong, formatLabel, levelLabel, modeLabel, paymentLabel, statusLabel, subjectLabel, timeRange } from "../../lib/format";
import { useForm, useMeta, useSession, useSite, useUser } from "../../lib/hooks";
import type { Booking, BookingStatus, ClassRequest, Payment, Student, User } from "../../lib/types";
import { useStudents } from "../public/Book";

export const statusTone: Record<BookingStatus, Tone> = { confirmed: "leaf", attended: "leaf", missed: "rose", cancelled: "plain" };
export const paymentTone: Record<Payment, Tone> = { free: "leaf", due: "brass", paid: "leaf", waived: "plain" };

export function AccountLayout() {
  const { user, loading } = useUser();
  const { pathname } = useLocation();
  const { signOut } = useSession();
  const navigate = useNavigate();
  if (loading) return <Loading />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(pathname)}`} replace />;
  if (user.role === "admin") return <Navigate to="/admin" replace />;
  const link = ({ isActive }: { isActive: boolean }) => cx("flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-lg px-4 font-semibold", isActive ? "bg-leaf text-on-leaf" : "hover:bg-sunken");
  return (
    <div className="shell grid gap-8 py-10 lg:grid-cols-[13rem_1fr] lg:gap-14 lg:py-14">
      <nav aria-label="Account" className="-mx-5 flex gap-1 overflow-x-auto px-5 pb-1 lg:mx-0 lg:flex-col lg:px-0">
        <NavLink to="/account/bookings" className={link}>My bookings</NavLink>
        <NavLink to="/account/requests" className={link}>My requests</NavLink>
        <NavLink to="/account/students" className={link}>Students</NavLink>
        <NavLink to="/account/details" className={link}>My details</NavLink>
        <button type="button" className={cx(link({ isActive: false }), "gap-2")} onClick={async () => { await signOut(); navigate("/"); }}><LogOut className="size-4" aria-hidden />Sign out</button>
      </nav>
      <div className="min-w-0"><Outlet /></div>
    </div>
  );
}
const Head = ({ title, action }: { title: string; action?: ReactNode }) => <div className="mb-8 flex flex-wrap items-center justify-between gap-4"><h1 className="text-4xl">{title}</h1>{action}</div>;

export function Bookings() {
  useMeta("My bookings");
  const client = useQueryClient();
  const toast = useToast();
  const hours = useSite()?.booking.cancel_hours ?? 12;
  const query = useQuery({ queryKey: ["account", "bookings"], queryFn: () => api.get<Booking[]>("/account/bookings") });
  const [target, setTarget] = useState<Booking | null>(null);
  const [busy, setBusy] = useState(false);
  const cancel = async () => {
    if (!target) return;
    setBusy(true);
    try {
      await api.post(`/account/bookings/${target.id}/cancel`);
      toast("Class cancelled");
      setTarget(null);
    } catch (e) { toast(messageOf(e), true); } finally {
      setBusy(false);
      client.invalidateQueries({ queryKey: ["account", "bookings"] });
      client.invalidateQueries({ queryKey: ["slots"] });
    }
  };
  return (
    <>
      <Head title="My bookings" action={<ButtonLink to="/timetable">Book a class</ButtonLink>} />
      <Async query={query}>
        {(all) => {
          const now = Date.now();
          const upcoming = all.filter((b) => b.status === "confirmed" && Date.parse(b.slot.ends_at) > now);
          const past = all.filter((b) => !upcoming.includes(b)).reverse();
          return (
            <>
              {upcoming.length ? <ul className="space-y-4">{upcoming.map((b) => (
                <li key={b.id} className="panel p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div><p className="font-display text-xl font-semibold text-brass">{dayLong(b.slot.starts_at)}</p><p className="font-semibold">{timeRange(b.slot.starts_at, b.slot.ends_at)}</p></div>
                    <Tag tone={paymentTone[b.payment]}>{paymentLabel[b.payment]}</Tag>
                  </div>
                  <h2 className="mt-3 text-2xl">{b.slot.course.title}</h2>
                  <p className="text-muted">{b.student.first_name}, {formatLabel[b.slot.format].toLowerCase()} class with {b.slot.teacher.name}. Reference {b.reference}.</p>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    {b.attend_mode === "online" ? (b.meeting_link ? <a href={b.meeting_link} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-leaf px-4 font-semibold text-on-leaf hover:bg-leaf-hover">Join online<ExternalLink className="size-4" aria-hidden /></a> : <span>Online. Your class link will appear here before the class.</span>)
                      : <span className="flex items-center gap-2"><MapPin className="size-4 text-brass" aria-hidden />{b.slot.location || "In person. We will confirm the address with you."}</span>}
                    {b.can_cancel ? <Button variant="danger" size="sm" onClick={() => setTarget(b)}>Cancel class</Button> : <span className="text-[0.9375rem] text-muted">To cancel within {hours} hours, please contact us.</span>}
                  </div>
                </li>
              ))}</ul> : <Empty title="No upcoming classes" action={<><ButtonLink to="/timetable">See class times</ButtonLink><ButtonLink to="/request" variant="outline">Request a time</ButtonLink></>}>Each student's first class is free.</Empty>}
              {past.length > 0 && <section className="mt-12"><h2 className="mb-4 text-2xl">Past and cancelled</h2><ul className="panel divide-y divide-line">{past.map((b) => <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><p><strong>{b.slot.course.title}</strong><span className="block text-muted">{b.student.first_name}, {dayLong(b.slot.starts_at)}</span></p><Tag tone={statusTone[b.status]}>{b.status === "confirmed" ? "Finished" : statusLabel[b.status]}</Tag></li>)}</ul></section>}
            </>
          );
        }}
      </Async>
      {target && <Confirm title="Cancel this class?" action="Cancel class" busy={busy} onConfirm={cancel} onClose={() => setTarget(null)}><p>{target.student.first_name}'s {target.slot.course.title} on {dayLong(target.slot.starts_at)} will be cancelled and the place offered to someone else.</p>{target.payment === "free" && <p>Your free first class will move to the next one you book.</p>}</Confirm>}
    </>
  );
}

const requestLabel = { new: "Waiting for a reply", offered: "Time offered", accepted: "Accepted", declined: "Not available", withdrawn: "Withdrawn" } as const;
export function Requests() {
  useMeta("My requests");
  const client = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(0);
  const query = useQuery({ queryKey: ["account", "requests"], queryFn: () => api.get<ClassRequest[]>("/account/requests") });
  const act = async (id: number, action: "accept" | "withdraw") => {
    setBusy(id);
    try { await api.post(`/account/requests/${id}/${action}`); toast(action === "accept" ? "Class booked" : "Request withdrawn"); } catch (e) { toast(messageOf(e), true); } finally { setBusy(0); client.invalidateQueries({ queryKey: ["account"] }); }
  };
  return (
    <>
      <Head title="My requests" action={<ButtonLink to="/request">New request</ButtonLink>} />
      <Async query={query}>{(items) => items.length ? <ul className="space-y-4">{items.map((r) => (
        <li key={r.id} className="panel p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3"><h2 className="text-2xl">{subjectLabel[r.subject]} for {r.student.first_name}</h2><Tag tone={r.status === "offered" ? "brass" : r.status === "declined" || r.status === "withdrawn" ? "plain" : "leaf"}>{requestLabel[r.status]}</Tag></div>
          <p className="mt-1 text-muted">{formatLabel[r.format]}, {modeLabel[r.mode].toLowerCase()}. {r.preferred_days.join(", ")} in the {r.preferred_times.join(" or ")}. Reference {r.reference}.</p>
          {r.offer && r.status !== "withdrawn" && <Notice tone="brass" className="mt-4" title={`${r.offer.course_title} with ${r.offer.teacher_name}`}>{dayLong(r.offer.starts_at)}, {timeRange(r.offer.starts_at, r.offer.ends_at)}</Notice>}
          {r.reply && <p className="mt-4 whitespace-pre-line border-l-2 border-gold pl-4">{r.reply}</p>}
          {(r.status === "new" || r.status === "offered") && <div className="mt-5 flex flex-wrap gap-3">{r.status === "offered" && <Button size="sm" busy={busy === r.id} onClick={() => act(r.id, "accept")}>Accept this time</Button>}<Button size="sm" variant="quiet" disabled={busy === r.id} onClick={() => act(r.id, "withdraw")}>{r.status === "offered" ? "No, thank you" : "Withdraw request"}</Button></div>}
        </li>
      ))}</ul> : <Empty title="No requests yet" action={<ButtonLink to="/request">Request a class</ButtonLink>}>If the timetable does not suit you, tell us when you are free.</Empty>}</Async>
    </>
  );
}

export function Students() {
  useMeta("Students");
  const client = useQueryClient();
  const toast = useToast();
  const query = useStudents();
  const [editing, setEditing] = useState<Student | "new" | null>(null);
  const [removing, setRemoving] = useState<Student | null>(null);
  const [busy, setBusy] = useState(false);
  const remove = async () => {
    setBusy(true);
    try { await api.del(`/account/students/${removing!.id}`); toast("Student removed"); setRemoving(null); } catch (e) { toast(messageOf(e), true); } finally { setBusy(false); client.invalidateQueries({ queryKey: ["account"] }); }
  };
  return (
    <>
      <Head title="Students" action={<Button onClick={() => setEditing("new")}>Add a student</Button>} />
      <Async query={query}>{(list) => list.length ? <ul className="panel divide-y divide-line">{list.map((s) => (
        <li key={s.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-5">
          <div><h2 className="text-xl">{s.first_name} {s.last_name}</h2><div className="mt-1.5 flex flex-wrap items-center gap-2"><AudienceTag audience={s.audience} /><Tag>{ageLabel[s.age_group]}</Tag><span className="text-muted">{levelLabel[s.level]}</span></div></div>
          <div className="flex gap-1"><Button variant="quiet" size="sm" onClick={() => setEditing(s)}>Edit</Button><Button variant="quiet" size="sm" onClick={() => setRemoving(s)}>Remove</Button></div>
        </li>
      ))}</ul> : <Empty title="Add your first student" action={<Button onClick={() => setEditing("new")}>Add a student</Button>}>Add yourself, your children, or both. You only do this once.</Empty>}</Async>
      {editing && <Dialog title={editing === "new" ? "Add a student" : `Edit ${editing.first_name}`} onClose={() => setEditing(null)}><StudentForm student={editing === "new" ? undefined : editing} onDone={() => setEditing(null)} onCancel={() => setEditing(null)} /></Dialog>}
      {removing && <Confirm title={`Remove ${removing.first_name}?`} action="Remove student" busy={busy} onConfirm={remove} onClose={() => setRemoving(null)}><p>{removing.first_name} will no longer appear when you book. Open requests for them will be withdrawn, and past bookings stay in your history.</p></Confirm>}
    </>
  );
}

export function PasswordForm() {
  const toast = useToast();
  const form = useForm({ current_password: "", new_password: "" });
  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); form.submit(async () => { await api.put("/auth/password", form.values); form.setValues({ current_password: "", new_password: "" }); toast("Password changed"); }); }}>
      <Input label="Current password" type="password" autoComplete="current-password" required {...form.text("current_password")} />
      <Input label="New password" type="password" autoComplete="new-password" required minLength={10} hint="At least 10 characters. Other devices will be signed out." {...form.text("new_password")} />
      <FormError>{form.error}</FormError>
      <Button type="submit" variant="outline" busy={form.busy}>Change password</Button>
    </form>
  );
}
export function Details() {
  useMeta("My details");
  const { user } = useUser();
  const { signedIn } = useSession();
  const client = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  const form = useForm({ name: user?.name ?? "", phone: user?.phone ?? "" });
  const erase = useForm({ password: "" });
  const [open, setOpen] = useState(false);
  return (
    <div className="max-w-xl">
      <Head title="My details" />
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); form.submit(async () => { signedIn(await api.put<User>("/auth/profile", form.values)); toast("Details saved"); }); }}>
        <Input label="Full name" autoComplete="name" required minLength={2} {...form.text("name")} />
        <Input label="Phone" type="tel" autoComplete="tel" optional {...form.text("phone")} />
        <Input label="Email" value={user?.email ?? ""} readOnly className="bg-sunken!" hint="To change your email, please contact us." />
        <FormError>{form.error}</FormError>
        <Button type="submit" busy={form.busy}>Save details</Button>
      </form>
      <section className="mt-12 border-t border-line pt-9"><h2 className="mb-5 text-2xl">Password</h2><PasswordForm /></section>
      <section className="mt-12 border-t border-line pt-9"><h2 className="text-2xl">Delete account</h2><p className="mb-5 mt-2 text-muted">Cancels your upcoming classes and permanently deletes your students, bookings and requests.</p><Button variant="danger" onClick={() => setOpen(true)}>Delete my account</Button></section>
      {open && <Dialog title="Delete your account?" onClose={() => setOpen(false)}>
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); erase.submit(async () => { await api.post("/auth/delete-account", erase.values); client.clear(); client.setQueryData(["me"], null); toast("Account deleted"); navigate("/"); }); }}>
          <p>This cannot be undone. Enter your password to confirm.</p>
          <Input label="Password" type="password" autoComplete="current-password" required {...erase.text("password")} />
          <FormError>{erase.error}</FormError>
          <div className="flex flex-wrap gap-3"><Button type="submit" variant="danger" busy={erase.busy}>Delete my account</Button><Button variant="quiet" onClick={() => setOpen(false)}>Keep my account</Button></div>
        </form>
      </Dialog>}
    </div>
  );
}
