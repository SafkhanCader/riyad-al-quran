import { useQuery } from "@tanstack/react-query";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { TeacherPhoto } from "../../components/Content";
import { PageHead } from "../../components/Layout";
import { Button, ButtonLink, Empty, FormError, Input, Notice, Select, Textarea } from "../../components/ui";
import { api } from "../../lib/api";
import { useForm, useMeta, useSite, useUser } from "../../lib/hooks";
import type { Teacher } from "../../lib/types";

export function About() {
  useMeta("About", "Riyad al-Quran teaches Quran and Islamic studies to every age group, led by Badiudeen Abdul Samed.");
  const teachers = useQuery({ queryKey: ["teachers"], queryFn: () => api.get<Teacher[]>("/teachers") }).data ?? [];
  const [lead, ...others] = teachers;
  return (
    <>
      <PageHead title="A garden for learning the Quran"><p>Riyad means gardens. It is a place you return to, tend with patience, and enjoy more each season. That is how we hope every student comes to know the Quran.</p></PageHead>
      <section className="shell grid items-start gap-10 py-16 md:grid-cols-[minmax(0,20rem)_1fr] lg:gap-20">
        <TeacherPhoto teacher={lead} className="mx-auto w-full max-w-xs" />
        <div>
          <h2>{lead?.name ?? "Badiudeen Abdul Samed"}</h2>
          {lead?.title && <p className="mt-1 text-lg font-semibold text-brass">{lead.title}</p>}
          <p className="mt-5 max-w-[62ch] whitespace-pre-line text-lg">{lead?.bio}</p>
        </div>
      </section>
      {others.length > 0 && (
        <section className="shell pb-16">
          <h2>Our teachers</h2>
          <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">{others.map((t) => <div key={t.id}><TeacherPhoto teacher={t} /><h3 className="mt-4">{t.name}</h3><p className="font-semibold text-brass">{t.title}</p><p className="mt-2 whitespace-pre-line text-muted">{t.bio}</p></div>)}</div>
        </section>
      )}
      <section className="border-y border-line bg-surface">
        <div className="shell grid gap-10 py-16 lg:grid-cols-[1fr_1.3fr] lg:gap-20">
          <div>
            <h2>The meaning behind the name</h2>
            <p lang="ar" dir="rtl" className="mt-6 text-right font-quran text-4xl leading-[2] text-leaf lg:text-5xl">رِيَاضُ ٱلْقُرْآن</p>
          </div>
          <div className="space-y-4 text-lg">
            <p>In a hadith recorded by at-Tirmidhi (3510), the Prophet, peace be upon him, spoke of the gardens of Paradise, riyad al-jannah. When his companions asked what they were, he said they are the circles of remembrance.</p>
            <p>A class where people gather to recite, listen and learn is such a circle. Our name is a reminder of what we want each lesson to feel like.</p>
          </div>
        </div>
      </section>
      <section className="shell py-16">
        <h2>How we teach</h2>
        <div className="mt-8 grid gap-x-12 gap-y-8 md:grid-cols-2">
          {[["We listen first", "Each student recites in every Quran lesson. Correction comes one point at a time, so it can be remembered."],
            ["We begin where you are", "Age is a guide, but level matters more. The first class shows us the right starting point."],
            ["We plan around prayer", "Class times are checked against the prayer timetable, and Jumu'ah is kept clear on Fridays."],
            ["We keep families informed", "Parents hold the account, see every booking, and are welcome to sit in on a child's lesson."]].map(([t, d]) => <div key={t} className="border-l-2 border-gold pl-5"><h3>{t}</h3><p className="mt-1.5 text-muted">{d}</p></div>)}
        </div>
        <ButtonLink to="/timetable" className="mt-10">Book a free first class</ButtonLink>
      </section>
    </>
  );
}

const TOPICS = ["Classes and booking", "Fees and payment", "Safeguarding", "Teaching with us", "Something else"].map((v) => ({ value: v, label: v }));

export function ContactPage() {
  useMeta("Contact", "Ask Riyad al-Quran about classes, booking or fees.");
  const c = useSite()?.contact;
  const { user } = useUser();
  const [sent, setSent] = useState("");
  const form = useForm({ name: "", email: "", phone: "", topic: "Classes and booking", message: "", website: "" });
  const name = form.values.name || user?.name || "", email = form.values.email || user?.email || "";
  const submit = () => form.submit(async () => { await api.post("/contact", { ...form.values, name, email }); setSent(email); });
  return (
    <>
      <PageHead title="Contact us"><p>Ask about classes, times or fees. We reply by email.</p></PageHead>
      <div className="shell grid gap-12 py-14 lg:grid-cols-[1.5fr_1fr] lg:gap-20">
        {sent ? (
          <Empty title="Message sent" action={<ButtonLink to="/timetable" variant="outline">See class times</ButtonLink>}>JazakAllahu khayran. We will reply to {sent}.</Empty>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <Input label="Your name" autoComplete="name" required minLength={2} {...form.text("name")} value={name} />
              <Input label="Email" type="email" autoComplete="email" required {...form.text("email")} value={email} />
              <Input label="Phone" type="tel" autoComplete="tel" optional {...form.text("phone")} />
              <Select label="What is it about?" options={TOPICS} {...form.text("topic")} />
            </div>
            <Textarea label="Message" rows={6} required minLength={10} maxLength={3000} {...form.text("message")} />
            <div className="absolute -left-[9999px]" aria-hidden><label>Leave this empty<input tabIndex={-1} autoComplete="off" value={form.values.website} onChange={(e) => form.set("website", e.target.value)} /></label></div>
            <FormError>{form.error}</FormError>
            <Button type="submit" busy={form.busy}>Send message</Button>
            <p className="text-[0.9375rem] text-muted">We use these details only to reply to you. See our <Link className="textlink" to="/privacy">privacy notice</Link>.</p>
          </form>
        )}
        <aside className="space-y-6">
          {c?.email && <Way icon={<Mail />} title="Email"><a className="textlink break-words" href={`mailto:${c.email}`}>{c.email}</a></Way>}
          {c?.phone && <Way icon={<Phone />} title="Phone"><a className="textlink" href={`tel:${c.phone.replace(/[^+\d]/g, "")}`}>{c.phone}</a></Way>}
          {(c?.address || c?.area) && <Way icon={<MapPin />} title="In-person classes"><span className="whitespace-pre-line">{c.address || c.area}</span></Way>}
          {c?.hours && <Way icon={<Clock />} title="When we reply"><span className="whitespace-pre-line">{c.hours}</span></Way>}
          <Notice title="Looking for a class?">You can <Link to="/timetable" className="textlink">book online</Link> or <Link to="/request" className="textlink">request a time</Link> without waiting for a reply.</Notice>
        </aside>
      </div>
    </>
  );
}
const Way = ({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) => (
  <div className="flex gap-4 [&_svg]:mt-1 [&_svg]:size-5 [&_svg]:shrink-0 [&_svg]:text-brass">{icon}<div className="min-w-0"><h2 className="text-xl">{title}</h2><p>{children}</p></div></div>
);

export function Questions() {
  useMeta("Questions", "Answers about free first classes, fees, online lessons, separate classes and cancelling.");
  const hours = useSite()?.booking.cancel_hours ?? 12;
  const groups: [string, [string, ReactNode][]][] = [
    ["Starting", [
      ["Is the first class really free?", "Yes. Every student's first class is free, so each child in a family gets their own. You do not enter any payment details on this website."],
      ["Which level should I choose?", "Choose the closest one. The first class is partly a chance to listen, and we will move you if another class would suit you better."],
      ["Can adults with no Arabic join?", "Yes. Quran Reading for Adults starts with the first letter of the alphabet."],
    ]],
    ["Classes", [
      ["Are classes for brothers and sisters separate?", "Yes. Every class on the timetable is marked for brothers or for sisters, and a booking can only be made for the matching student."],
      ["What is the difference between individual and group classes?", "An individual class is one student with the teacher. A group class has a small number of places, shown on the timetable."],
      ["How do online classes work?", "Your class link appears under My bookings. Open it a few minutes early on a computer, tablet or phone with a camera and microphone."],
      ["Where are in-person classes held?", "The address is shown with your booking. Contact us first if you need step-free access or any other arrangement."],
      ["Can I stay with my child?", "Yes, parents are welcome to sit in. We ask that an adult is at home and within earshot during a child's online class."],
    ]],
    ["Fees and changes", [
      ["How much are classes after the first one?", <>Fees are agreed directly with the teacher and paid to him. <Link className="textlink" to="/contact">Ask us about fees</Link> before you book more classes.</>],
      ["How do I cancel?", `Open My bookings and choose Cancel, up to ${hours} hours before the class. After that, please contact us.`],
      ["What if no time suits me?", <><Link className="textlink" to="/request">Send a request</Link> with your days and times. If we can offer something, you will receive an email and can accept it from your account.</>],
    ]],
  ];
  return (
    <>
      <PageHead title="Questions"><p>If your answer is not here, <Link className="textlink" to="/contact">send us a message</Link>.</p></PageHead>
      <div className="shell space-y-12 py-14">
        {groups.map(([title, items]) => (
          <section key={title} className="grid gap-5 lg:grid-cols-[1fr_2.4fr]">
            <h2>{title}</h2>
            <div className="divide-y divide-line border-y border-line">
              {items.map(([q, a]) => <details key={q} className="group py-1"><summary className="flex list-none items-center justify-between gap-4 py-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">{q}<span aria-hidden className="text-2xl font-normal text-brass transition-transform group-open:rotate-45">+</span></summary><p className="max-w-[65ch] pb-5">{a}</p></details>)}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}

function Legal({ title, intro, sections }: { title: string; intro: string; sections: [string, ReactNode][] }) {
  useMeta(title);
  return (
    <>
      <PageHead title={title}><p>{intro}</p></PageHead>
      <div className="shell article py-12"><div className="max-w-[68ch]">{sections.map(([h, b]) => <section key={h}><h2>{h}</h2>{typeof b === "string" ? <p>{b}</p> : b}</section>)}</div></div>
    </>
  );
}
const ContactLine = () => <p>Use the <Link to="/contact">contact form</Link> to reach us.</p>;

export const Safeguarding = () => (
  <Legal title="Safeguarding" intro="Every child has the right to learn in safety. This is what families can expect from us, and what we ask in return." sections={[
    ["If a child is in danger", <p>If a child is in immediate danger, call 999. If you are worried about a child in the UK, you can call the NSPCC Helpline on 0808 800 5000. Children can call Childline free on 0800 1111.</p>],
    ["What we do", <ul><li>Only an adult can open an account and book for a child.</li><li>Messages about a child go to the parent or guardian, never to the child.</li><li>There is no private chat between teachers and children on this website.</li><li>Parents are welcome to sit in on any lesson.</li><li>Classes are not recorded without the parent's written agreement.</li></ul>],
    ["What we ask of parents", <ul><li>Stay at home and within earshot during a child's online lesson.</li><li>Use a shared room, with suitable clothing and background.</li><li>Do not share class links or record lessons.</li></ul>],
    ["Raising a concern", <p>Choose “Safeguarding” on the <Link to="/contact">contact form</Link> and tell us what happened. If your concern is about a teacher, you can also contact your local council's children's services directly.</p>],
  ]} />
);
export const Privacy = () => (
  <Legal title="Privacy notice" intro="We collect as little as we can, use it only to run your classes, and never sell it." sections={[
    ["Who we are", <><p>Riyad al-Quran is run by Badiudeen Abdul Samed, who is responsible for the information you give us.</p><ContactLine /></>],
    ["What we collect", <ul><li>Your name, email address and, if you add it, phone number.</li><li>For each student: name, age group, whether they join brothers' or sisters' classes, level and any note you add. We do not ask for a date of birth.</li><li>Bookings, attendance, class requests and messages.</li></ul>],
    ["Why we use it", "To arrange and teach the classes you book, send you emails about them, answer your messages and keep students safe. Booking a religious class can indicate a person's faith, so we treat all of this information as sensitive. We rely on our agreement with you, on your consent for information about faith, and on our legitimate interest in keeping records of classes."],
    ["Who can see it", "The teachers who run your classes, and the companies that host this website and send its emails on our behalf. Online lessons and videos hosted by YouTube or Vimeo have their own privacy terms; a video only loads from them when you press play."],
    ["How long we keep it", "While your account is open. If you delete your account, your students, bookings and requests are deleted with it. Contact messages are deleted when they are no longer needed."],
    ["Cookies", "We use one essential cookie to keep you signed in, and your browser remembers whether you prefer light or dark mode. There are no advertising or tracking cookies."],
    ["Your rights", <p>You can see and change your details, or delete your account, from the account page. You can also ask us for a copy of your information, withdraw your consent, or object to how we use it. If you are unhappy with our answer, you can complain to the <a href="https://ico.org.uk/make-a-complaint/" target="_blank" rel="noreferrer">Information Commissioner's Office</a>.</p>],
  ]} />
);
export function Terms() {
  const hours = useSite()?.booking.cancel_hours ?? 12;
  return <Legal title="Terms" intro="A short agreement so that classes run well for everyone." sections={[
    ["Accounts", "You must be 18 or over to open an account. If you book for a child, you confirm that you are their parent or guardian, or have that person's permission."],
    ["The free first class", "Each student may take one free class. If it is cancelled in time by either side, the free class moves to the next booking."],
    ["Fees", "Later classes are charged by the teacher. Fees and how to pay are agreed with you directly before they are due. No payment is taken on this website."],
    ["Cancelling", `You can cancel online up to ${hours} hours before a class. If you need to cancel later than that, please contact us. If we have to cancel, we will email you and offer another time.`],
    ["Being part of a class", "Please arrive on time, be respectful to the teacher and other students, and keep class links private. We may end a booking if behaviour puts others at risk."],
    ["Learning materials", "Videos, articles and class materials are for your own learning. Please ask before copying or sharing them."],
    ["Questions", <ContactLine />],
  ]} />;
}

export function NotFound() {
  useMeta("Page not found");
  return <div className="shell py-24"><Empty page title="We could not find that page" action={<><ButtonLink to="/">Go home</ButtonLink><ButtonLink to="/timetable" variant="outline">See class times</ButtonLink></>}>The link may be old, or the page may have moved.</Empty></div>;
}
