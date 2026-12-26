import { useQueryClient } from "@tanstack/react-query";
import { prayerLabel } from "../../components/PrayerDial";
import { Async, Button, Choice, FormError, Input, Notice, Textarea, useToast } from "../../components/ui";
import { api } from "../../lib/api";
import { isoDay } from "../../lib/format";
import { useForm, useMeta } from "../../lib/hooks";
import type { AllSettings, BookingSettings, Contact, PrayerSettings } from "../../lib/types";
import { PasswordForm } from "../account/Account";
import { Head, useAdmin } from "./shared";

function useSaver() {
  const client = useQueryClient();
  const toast = useToast();
  return async (key: string, body: object) => { await api.put(`/admin/settings/${key}`, body); toast("Settings saved"); await client.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "me" }); };
}
export function AdminSettings() {
  useMeta("Settings");
  const query = useAdmin<AllSettings>("settings", "/settings");
  return <><Head title="Settings" /><Async query={query}>{(s) => <div className="max-w-2xl space-y-14"><ContactForm data={s.contact} /><BookingForm data={s.booking} /><section className="border-t border-line pt-10"><h2 className="mb-5 text-2xl">Your password</h2><PasswordForm /></section></div>}</Async></>;
}
function ContactForm({ data }: { data: Contact }) {
  const save = useSaver();
  const form = useForm(data);
  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); form.submit(() => save("contact", form.values)); }}>
      <h2 className="text-2xl">Contact details</h2><p className="text-muted">Shown in the footer and on the contact page. Leave anything empty to hide it.</p>
      <div className="grid gap-5 sm:grid-cols-2"><Input label="Email" type="email" {...form.text("email")} /><Input label="Phone" type="tel" {...form.text("phone")} /></div>
      <Textarea label="Address for in-person classes" rows={3} maxLength={300} {...form.text("address")} />
      <Input label="Area" hint="Shown when there is no address." maxLength={120} {...form.text("area")} />
      <Textarea label="When you reply" rows={2} maxLength={300} {...form.text("hours")} />
      <Input label="Announcement" optional maxLength={200} hint="A banner across the top of every page. For example, classes pause for Eid." {...form.text("announcement")} />
      <FormError>{form.error}</FormError><Button type="submit" busy={form.busy}>Save contact details</Button>
    </form>
  );
}
function BookingForm({ data }: { data: BookingSettings }) {
  const save = useSaver();
  const form = useForm(data);
  const v = form.values;
  return (
    <form className="space-y-5 border-t border-line pt-10" onSubmit={(e) => { e.preventDefault(); form.submit(() => save("booking", { ...v, notice_hours: Number(v.notice_hours), cancel_hours: Number(v.cancel_hours), prayer_gap_minutes: Number(v.prayer_gap_minutes) })); }}>
      <h2 className="text-2xl">Booking rules</h2>
      <div className="grid gap-5 sm:grid-cols-2">
        <Input label="Bookings close (hours before)" type="number" min={0} max={168} required {...form.text("notice_hours")} />
        <Input label="Online cancelling closes (hours before)" type="number" min={0} max={168} required {...form.text("cancel_hours")} />
        <Input label="Minutes kept clear after a prayer begins" type="number" min={0} max={90} required {...form.text("prayer_gap_minutes")} />
        <div className="grid grid-cols-2 gap-4"><Input label="Jumu'ah from" type="time" required {...form.text("jumuah_from")} /><Input label="Until" type="time" required {...form.text("jumuah_to")} /></div>
      </div>
      <FormError>{form.error}</FormError><Button type="submit" busy={form.busy}>Save booking rules</Button>
    </form>
  );
}

const five = ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const;
export function AdminPrayer() {
  useMeta("Prayer times");
  const query = useAdmin<AllSettings>("settings", "/settings");
  return <><Head title="Prayer times">The daily times come from the Finchley Mosque calendar. Jamaat times change every few weeks, so update them here.</Head><Async query={query}>{(s) => <PrayerForm data={s.prayer} />}</Async></>;
}
function PrayerForm({ data }: { data: PrayerSettings }) {
  const save = useSaver();
  const form = useForm({ ...data, jumuahText: data.jumuah.join(", ") });
  const v = form.values;
  const submit = () => form.submit(async () => {
    const { jumuahText, ...rest } = v;
    const body = { ...rest, hijri_offset: Number(v.hijri_offset), jumuah: jumuahText.split(",").map((x) => x.trim()).filter(Boolean), jamaat_checked_on: isoDay() };
    await save("prayer", body);
    form.set("jamaat_checked_on", body.jamaat_checked_on);
  });
  return (
    <form className="max-w-3xl space-y-10" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <section className="space-y-5">
        <h2 className="text-2xl">Jamaat and Jumu'ah</h2>
        <Notice tone="brass">Check these against <a className="textlink" href={v.mosque_url} target="_blank" rel="noreferrer">the mosque's page</a> before saving. Saving marks them as checked today, and they are hidden from visitors after 31 days.</Notice>
        <div className="grid gap-5 sm:grid-cols-3">{five.map((n) => <Input key={n} label={prayerLabel[n]} placeholder="13:30 or +5" value={v.jamaat[n]} error={form.fields[`jamaat.${n}`]} onChange={(e) => form.set("jamaat", { ...v.jamaat, [n]: e.target.value })} />)}<Input label="Jumu'ah" hint="Separate with commas." {...form.text("jumuahText")} /></div>
        <p className="text-muted">Use a clock time such as 13:30, or +5 for five minutes after the prayer begins.</p>
      </section>
      <section className="space-y-5 border-t border-line pt-8">
        <h2 className="text-2xl">Corrections</h2>
        <p className="text-muted">Move a prayer by a few minutes on every day, if the mosque publishes a new calendar.</p>
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3">{(["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"] as const).map((n) => <Input key={n} label={`${prayerLabel[n]} (minutes)`} type="number" min={-60} max={60} value={v.adjust[n]} onChange={(e) => form.set("adjust", { ...v.adjust, [n]: Number(e.target.value) })} />)}</div>
        <Choice label="Asr" value={v.asr} onChange={(x) => form.set("asr", x)} options={[{ value: "mithl_1", label: "Mithl 1" }, { value: "mithl_2", label: "Mithl 2 (Hanafi)" }]} />
        <Choice label="Hijri date" value={String(v.hijri_offset)} onChange={(x) => form.set("hijri_offset", Number(x))} options={["-2", "-1", "0", "1", "2"].map((x) => ({ value: x, label: x === "0" ? "Umm al-Qura" : `${Number(x) > 0 ? "+" : ""}${x} ${Math.abs(Number(x)) === 1 ? "day" : "days"}` }))} />
      </section>
      <section className="space-y-5 border-t border-line pt-8">
        <h2 className="text-2xl">Mosque shown to visitors</h2>
        <div className="grid gap-5 sm:grid-cols-2"><Input label="Name" required {...form.text("mosque_name")} /><Input label="Timetable link" type="url" {...form.text("mosque_url")} /></div>
        <Input label="Address" {...form.text("mosque_address")} /><Input label="Source note" {...form.text("source_note")} />
      </section>
      <FormError>{form.error}</FormError><Button type="submit" busy={form.busy}>Save prayer times</Button>
    </form>
  );
}
