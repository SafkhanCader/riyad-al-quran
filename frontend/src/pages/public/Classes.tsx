import { useQuery } from "@tanstack/react-query";
import { Check, Clock, Users } from "lucide-react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { CourseList, tile } from "../../components/Content";
import { PageHead } from "../../components/Layout";
import { Pattern } from "../../components/Pattern";
import { SlotDays } from "../../components/Slots";
import { Async, ButtonLink, Choice, cx, Empty } from "../../components/ui";
import { api } from "../../lib/api";
import { ageLabel, ageRange, formatsText, subjectLabel } from "../../lib/format";
import { useMeta } from "../../lib/hooks";
import type { AgeGroup, Course, Slot } from "../../lib/types";

const intro: Record<AgeGroup, { lead: string; points: string[] }> = {
  primary: { lead: "Short, warm lessons that help children love the Quran before they are asked to master it.", points: ["A parent books and stays in charge of the account", "30 and 45 minute lessons", "Separate classes for boys and girls"] },
  secondary: { lead: "Proper recitation, steady memorisation and space for the questions teenagers really ask.", points: ["Lessons that fit around school", "Goals the student helps to set", "Separate classes for brothers and sisters"] },
  adults: { lead: "It is not too late. Begin with the alphabet, repair old habits, or work towards a surah you have always wanted to know.", points: ["No previous Arabic needed", "Private lessons if you prefer to start quietly", "Separate classes for brothers and sisters"] },
};
const AGES = Object.keys(intro) as AgeGroup[];

export function AllClasses() {
  useMeta("Classes", "Every Quran, tajweed, hifz, Arabic and Islamic studies class for primary, secondary and adult students.");
  const query = useQuery({ queryKey: ["courses"], queryFn: () => api.get<Course[]>("/courses") });
  return (
    <>
      <PageHead title="Classes" aside={<ButtonLink to="/timetable">See class times</ButtonLink>}><p>Every class can be taken one to one or in a group, and each student's first class is free.</p></PageHead>
      <div className="shell space-y-16 py-14">
        <Async query={query}>{(courses) => <>{AGES.map((age) => (
          <section key={age} aria-labelledby={age}>
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
              <h2 id={age}>{ageLabel[age]} <span className="font-sans text-lg font-normal text-muted">{ageRange[age]}</span></h2>
              <Link to={`/classes/${age}`} className="textlink">About {ageLabel[age].toLowerCase()} classes</Link>
            </div>
            <CourseList courses={courses.filter((c) => c.age_group === age)} />
          </section>
        ))}</>}</Async>
      </div>
    </>
  );
}

export function AgePage() {
  const age = useParams().age as AgeGroup;
  const valid = AGES.includes(age);
  useMeta(valid ? `${ageLabel[age]} classes` : "Classes", valid ? intro[age].lead : undefined);
  const query = useQuery({ queryKey: ["courses", age], queryFn: () => api.get<Course[]>("/courses", { age_group: age }), enabled: valid });
  if (!valid) return <Navigate to="/classes" replace />;
  return (
    <>
      <div className={cx("relative overflow-hidden text-white", tile[age].back)}>
        <Pattern density={tile[age].density} className={cx("opacity-30 [mask-image:linear-gradient(90deg,transparent_30%,#000)]", tile[age].line)} />
        <div className="shell relative py-14 sm:py-20">
          <h1>{ageLabel[age]} classes</h1>
          <p className="mt-2 text-lg font-semibold">{ageRange[age]}</p>
          <p className="mt-4 max-w-[52ch] text-xl leading-relaxed text-white/90">{intro[age].lead}</p>
          <ul className="mt-6 space-y-2">{intro[age].points.map((p) => <li key={p} className="flex gap-2.5"><Check className="mt-1 size-5 shrink-0 text-gold" aria-hidden />{p}</li>)}</ul>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink to={`/timetable?age=${age}`} variant="gold">See {ageLabel[age].toLowerCase()} times</ButtonLink>
            <ButtonLink to="/request" variant="ghostlight">Request a time</ButtonLink>
          </div>
        </div>
      </div>
      <div className="shell py-14"><h2 className="mb-6">What you can learn</h2><Async query={query}>{(courses) => <CourseList courses={courses} />}</Async></div>
    </>
  );
}

export function CoursePage() {
  const { slug = "" } = useParams();
  const query = useQuery({ queryKey: ["course", slug], queryFn: () => api.get<Course>(`/courses/${slug}`), retry: false });
  const slots = useQuery({ queryKey: ["slots", "course", slug], queryFn: () => api.get<Slot[]>("/slots", { course: slug, limit: 40 }) });
  useMeta(query.data?.title ?? "Class", query.data?.summary);
  return (
    <Async query={query}>
      {(c) => (
        <>
          <PageHead title={c.title}><p>{c.summary}</p></PageHead>
          <div className="shell grid gap-12 py-14 lg:grid-cols-[1fr_20rem]">
            <div>
              <p className="max-w-[65ch] whitespace-pre-line text-lg">{c.description}</p>
              {c.outcomes.length > 0 && (
                <>
                  <h2 className="mt-10 text-[1.75rem]">What you will be able to do</h2>
                  <ul className="mt-4 space-y-3">{c.outcomes.map((o) => <li key={o} className="flex gap-3"><Check className="mt-1 size-5 shrink-0 text-brass" aria-hidden />{o}</li>)}</ul>
                </>
              )}
            </div>
            <aside className="panel h-fit space-y-4 p-6">
              <p className="flex gap-3"><Clock className="mt-1 size-5 shrink-0 text-brass" aria-hidden /><span><strong>{c.duration_minutes} minutes</strong><span className="block text-muted">{c.level}</span></span></p>
              <p className="flex gap-3"><Users className="mt-1 size-5 shrink-0 text-brass" aria-hidden /><span><strong>{formatsText(c.formats)}</strong><span className="block text-muted">{ageLabel[c.age_group]}, {subjectLabel[c.subject].toLowerCase()}</span></span></p>
              <p className="border-t border-line pt-4">The first class is free for every student. Later fees are arranged directly with the teacher.</p>
              <ButtonLink to={`/request?subject=${c.subject}`} variant="outline" className="w-full">Request another time</ButtonLink>
            </aside>
          </div>
          <div className="shell pb-20">
            <h2 className="mb-6">Open times</h2>
            <Async query={slots}>{(items) => items.length ? <SlotDays slots={items} hideCourse /> : <Empty title="No open times right now" action={<ButtonLink to={`/request?subject=${c.subject}`}>Request a time</ButtonLink>}>Tell us which days suit you and we will try to offer one.</Empty>}</Async>
          </div>
        </>
      )}
    </Async>
  );
}

const any = { value: "", label: "Any" } as const;
export function Timetable() {
  useMeta("Timetable", "Open times for Quran and Islamic classes. Filter by age group, brothers or sisters, individual or group, online or in person.");
  const [params, setParams] = useSearchParams();
  const read = (key: string) => params.get(key) ?? "";
  const change = (key: string) => (value: string) => setParams((p) => { value ? p.set(key, value) : p.delete(key); return p; }, { replace: true, preventScrollReset: true });
  const filter = { age_group: read("age"), audience: read("for"), format: read("format"), mode: read("mode") };
  const query = useQuery({ queryKey: ["slots", filter], queryFn: () => api.get<Slot[]>("/slots", filter), placeholderData: (old) => old });
  return (
    <>
      <PageHead title="Timetable"><p>All times are UK time. Choose a class to book it. The first one is free for each student.</p></PageHead>
      <div className="shell py-10">
        <div className="panel grid gap-6 p-5 sm:p-7 md:grid-cols-2">
          <Choice label="Age group" value={filter.age_group} onChange={change("age")} options={[any, { value: "primary", label: "Primary" }, { value: "secondary", label: "Secondary" }, { value: "adults", label: "Adults" }]} />
          <Choice label="Who is it for?" value={filter.audience} onChange={change("for")} options={[any, { value: "brothers", label: "Brothers" }, { value: "sisters", label: "Sisters" }]} />
          <Choice label="Type of class" value={filter.format} onChange={change("format")} options={[any, { value: "individual", label: "Individual" }, { value: "group", label: "Group" }]} />
          <Choice label="Where" value={filter.mode} onChange={change("mode")} options={[any, { value: "online", label: "Online" }, { value: "in_person", label: "In person" }]} />
        </div>
        <div className="mt-10">
          <Async query={query}>
            {(slots) => (
              <>
                <p role="status" className="mb-6 text-muted">{slots.length === 1 ? "1 open class" : `${slots.length} open classes`} in the next six weeks</p>
                {slots.length ? <SlotDays slots={slots} /> : <Empty title="No open classes match" action={<><ButtonLink to="/request">Request a time</ButtonLink><ButtonLink to="/timetable" variant="outline">Clear filters</ButtonLink></>}>Try fewer filters, or tell us when you are free and we will try to arrange it.</Empty>}
              </>
            )}
          </Async>
        </div>
        <div className="mt-14 rounded-xl bg-leaf-soft px-6 py-8 sm:flex sm:items-center sm:justify-between sm:gap-8">
          <div><h2 className="text-2xl">Can't find a time that works?</h2><p className="mt-1.5">Send us your days and we will suggest one.</p></div>
          <ButtonLink to="/request" className="mt-5 shrink-0 sm:mt-0">Request a class</ButtonLink>
        </div>
      </div>
    </>
  );
}
