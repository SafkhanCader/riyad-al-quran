import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { Link } from "react-router-dom";
import { PostCard, TeacherPhoto, tile, VideoCard } from "../../components/Content";
import { Pattern } from "../../components/Pattern";
import { PrayerDial, usePrayerToday } from "../../components/PrayerDial";
import { SlotDays } from "../../components/Slots";
import { ButtonLink, cx } from "../../components/ui";
import { api } from "../../lib/api";
import { ageLabel, ageRange } from "../../lib/format";
import { useMeta } from "../../lib/hooks";
import type { AgeGroup, PostBrief, Slot, Teacher, Video } from "../../lib/types";

const doors: { age: AgeGroup; text: string; height: string }[] = [
  { age: "primary", text: "Letters, first surahs, salah and good manners.", height: "md:min-h-[21rem]" },
  { age: "secondary", text: "Tajweed, hifz, Arabic and honest questions.", height: "md:min-h-[25rem]" },
  { age: "adults", text: "Start from the first letter, or recite with more care.", height: "md:min-h-[29rem]" },
];
const steps = [
  { title: "Choose a time", text: "Filter the timetable by age, brothers or sisters, group or individual." },
  { title: "Add the student", text: "One account can hold the whole family. Adults can add themselves." },
  { title: "Come to the first class free", text: "Join online from your account, or meet us in person." },
  { title: "Carry on", text: "If it suits you, arrange later fees directly with the teacher." },
];

export default function Home() {
  useMeta("Home", "Quran, tajweed, hifz, Arabic and Islamic studies for primary, secondary and adult students. Online or in person. The first class is free.");
  const prayer = usePrayerToday();
  const slots = useQuery({ queryKey: ["slots", "home"], queryFn: () => api.get<Slot[]>("/slots", { limit: 5 }) }).data;
  const posts = useQuery({ queryKey: ["posts"], queryFn: () => api.get<PostBrief[]>("/posts") }).data;
  const videos = useQuery({ queryKey: ["videos"], queryFn: () => api.get<Video[]>("/videos") }).data;
  const lead = useQuery({ queryKey: ["teachers"], queryFn: () => api.get<Teacher[]>("/teachers") }).data?.[0];
  return (
    <>
      <section className="overflow-hidden bg-night text-white">
        <div className="shell grid items-center gap-8 py-12 lg:grid-cols-[1.02fr_1fr] lg:gap-10 lg:py-16">
          <div>
            <h1 className="max-w-[13ch] text-[clamp(2.6rem,1.7rem+3.6vw,4.5rem)]">Learn the Quran at every age</h1>
            <p className="mt-5 max-w-[46ch] text-xl leading-relaxed text-white/85">Quran and Islamic classes for primary, secondary and adult students, online or in person, planned around the five daily prayers.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink to="/timetable" variant="gold">Book a free first class</ButtonLink>
              <ButtonLink to="/request" variant="ghostlight">Request a time</ButtonLink>
            </div>
            <p className="mt-6 text-white/80">Separate classes for brothers and sisters.</p>
          </div>
          <div className="mx-auto w-full max-w-[40rem]">
            <div className="aspect-[590/494]">{prayer && <PrayerDial data={prayer} />}</div>
            <p className="mt-1 text-center text-[0.9375rem] text-white/80">Today at {prayer?.mosque_name ?? "Finchley Mosque"}. <Link to="/prayer-times" className="font-semibold text-gold underline underline-offset-4">See the full month</Link></p>
          </div>
        </div>
      </section>

      <section className="shell py-16 sm:py-24" aria-labelledby="ages">
        <h2 id="ages">Which door is yours?</h2>
        <div className="mt-10 grid items-end gap-5 md:grid-cols-3">
          {doors.map(({ age, text, height }) => (
            <div key={age} className="@container">
              <Link to={`/classes/${age}`} className={cx("arch relative flex flex-col justify-end overflow-hidden px-7 pb-7 pt-28 text-white transition-[filter] hover:brightness-110", tile[age].back, height)}>
                <Pattern density={tile[age].density} className={cx("opacity-40 [mask-image:linear-gradient(#000_35%,transparent_78%)]", tile[age].line)} />
                <span className="relative font-display text-4xl font-semibold leading-tight">{ageLabel[age]}</span>
                <span className="relative font-semibold">{ageRange[age]}</span>
                <span className="relative mt-2 max-w-[30ch] text-white/90">{text}</span>
              </Link>
            </div>
          ))}
        </div>
      </section>

      {slots && slots.length > 0 && (
        <section className="border-y border-line bg-sunken/60 py-16 sm:py-20" aria-labelledby="next-classes">
          <div className="shell">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <h2 id="next-classes">Next open classes</h2>
              <Link to="/timetable" className="textlink">See the whole timetable</Link>
            </div>
            <SlotDays slots={slots} />
          </div>
        </section>
      )}

      <section className="shell py-16 sm:py-24" aria-labelledby="how">
        <h2 id="how">From first look to first class</h2>
        <ol className="mt-10 grid gap-x-8 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <li key={s.title} className="border-t-2 border-gold pt-4">
              <span className="font-display text-3xl font-semibold text-brass" aria-hidden>{i + 1}</span>
              <h3 className="mt-1">{s.title}</h3>
              <p className="mt-2 text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-night text-white" aria-labelledby="formats">
        <div className="shell grid gap-12 py-16 sm:py-20 lg:grid-cols-[1fr_1fr_1fr]">
          <div>
            <h2 id="formats">One to one, or together</h2>
            <p className="mt-4 text-white/85">Both follow the same programmes. Choose whichever helps you learn, and change later if you like.</p>
          </div>
          {[
            { title: "Individual", href: "/timetable?format=individual", items: ["The whole lesson is yours", "Your own starting point and pace", "Best for Qaida, correction and hifz"] },
            { title: "Group", href: "/timetable?format=group", items: ["Learn with others at your level", "Book one class or a whole run", "Best for Islamic studies and practice"] },
          ].map((f) => (
            <div key={f.title} className="lg:border-l lg:border-white/20 lg:pl-9">
              <h3 className="text-2xl text-gold">{f.title}</h3>
              <ul className="mt-4 space-y-2.5">{f.items.map((t) => <li key={t} className="flex gap-2.5"><Check className="mt-1 size-5 shrink-0 text-gold" aria-hidden />{t}</li>)}</ul>
              <Link to={f.href} className="mt-5 inline-block font-semibold underline decoration-gold underline-offset-4">See {f.title.toLowerCase()} times</Link>
            </div>
          ))}
        </div>
      </section>

      <section className="shell grid items-center gap-10 py-16 sm:py-24 md:grid-cols-[minmax(0,20rem)_1fr] lg:gap-20" aria-labelledby="teacher">
        <TeacherPhoto teacher={lead} className="mx-auto w-full max-w-xs" />
        <div>
          <h2 id="teacher">Your teacher, {lead?.name ?? "Badiudeen Abdul Samed"}</h2>
          <p className="mt-4 max-w-[60ch] whitespace-pre-line text-lg text-muted">{lead?.bio}</p>
          <ButtonLink to="/about" variant="outline" className="mt-7">More about us</ButtonLink>
        </div>
      </section>

      <section className="border-y border-line bg-surface">
        <figure className="shell py-16 text-center sm:py-20">
          <blockquote lang="ar" dir="rtl" className="font-quran text-[clamp(2rem,1.4rem+3vw,3.5rem)] leading-[2] text-leaf">وَرَتِّلِ ٱلْقُرْءَانَ تَرْتِيلًا</blockquote>
          <figcaption className="mt-3 text-lg">“And recite the Quran in a slow, measured way.” <span className="text-muted">Surah al-Muzzammil 73:4</span></figcaption>
        </figure>
      </section>

      {videos && videos.length > 0 && (
        <section className="shell pt-16 sm:pt-24" aria-labelledby="watch">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><h2 id="watch">Watch and learn</h2><Link to="/videos" className="textlink">All videos</Link></div>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">{videos.slice(0, 3).map((v) => <VideoCard key={v.id} video={v} />)}</div>
        </section>
      )}
      {posts && posts.length > 0 && (
        <section className="shell py-16 sm:py-24" aria-labelledby="read">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><h2 id="read">To read at home</h2><Link to="/blog" className="textlink">All articles</Link></div>
          <div className="grid gap-x-10 gap-y-9 md:grid-cols-3">{posts.slice(0, 3).map((p) => <PostCard key={p.id} post={p} />)}</div>
        </section>
      )}
    </>
  );
}
