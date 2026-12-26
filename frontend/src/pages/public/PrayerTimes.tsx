import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Printer } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { PageHead } from "../../components/Layout";
import { nextPrayer, prayerLabel, until, usePrayerToday } from "../../components/PrayerDial";
import { Async, Button, cx } from "../../components/ui";
import { api } from "../../lib/api";
import { dayFull, dayLong, hijri, isoDay } from "../../lib/format";
import { useMeta, useNow } from "../../lib/hooks";
import type { PrayerMonth, PrayerName } from "../../lib/types";

const NAMES: PrayerName[] = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"];

export default function PrayerTimes() {
  useMeta("Prayer times", "Monthly prayer calendar for Finchley, London, with Hijri dates and Jumu'ah times, based on the Finchley Mosque timetable.");
  const today = isoDay();
  const now = useNow();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [year, m] = month.split("-").map(Number);
  const query = useQuery({ queryKey: ["prayer", month], queryFn: () => api.get<PrayerMonth>("/prayer", { year, month: m }), placeholderData: (old) => old });
  const live = usePrayerToday();
  const next = live && nextPrayer(live, now);
  const row = useRef<HTMLTableRowElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => { if (row.current && scroller.current) scroller.current.scrollTop = Math.max(0, row.current.offsetTop - 140); }, [query.data]);
  const move = (by: number) => setMonth(new Date(Date.UTC(year, m - 1 + by, 1)).toISOString().slice(0, 7));
  const label = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T12:00:00Z`));
  return (
    <>
      <div className="no-print"><PageHead title="Prayer times"><p>For Finchley and North London, in UK time, following the timetable of {live?.mosque_name ?? "Finchley Mosque"}.</p></PageHead></div>
      {live && (
        <section className="no-print bg-night text-white" aria-label="Today">
          <div className="shell py-10">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2>{dayLong(`${live.today.date}T12:00:00Z`)}</h2>
              <p className="text-lg text-gold">{hijri(live.today.date, live.hijri_offset)}</p>
            </div>
            <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-white/20 sm:grid-cols-3 lg:grid-cols-6">
              {NAMES.map((n) => {
                const active = next?.name === n && !next.tomorrow;
                return (
                  <div key={n} className={cx("px-5 py-4", active ? "bg-gold text-night-deep" : "bg-night-deep")}>
                    <dt className="font-semibold">{prayerLabel[n]}</dt>
                    <dd className="font-display text-3xl font-semibold tabular-nums">{live.today.begins[n]}</dd>
                    <dd className={cx("min-h-6 text-[0.9375rem]", active ? "font-semibold" : "text-white/80")}>{active && next ? `in ${until(next.at - now)}` : live.today.jamaat[n] ? `Jamaat ${live.today.jamaat[n]}` : ""}</dd>
                  </div>
                );
              })}
            </dl>
            {live.today.jumuah.length > 0 && <p className="mt-4">Jumu'ah today: <strong>{live.today.jumuah.join(", ")}</strong></p>}
          </div>
        </section>
      )}
      <div className="shell py-10">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <h2 aria-live="polite">{label}</h2>
          <div className="no-print flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => move(-1)} aria-label="Previous month"><ChevronLeft className="size-5" aria-hidden /></Button>
            <Button variant="outline" size="sm" onClick={() => setMonth(today.slice(0, 7))}>This month</Button>
            <Button variant="outline" size="sm" onClick={() => move(1)} aria-label="Next month"><ChevronRight className="size-5" aria-hidden /></Button>
            <Button size="sm" onClick={() => window.print()}><Printer className="size-4" aria-hidden />Print</Button>
          </div>
        </div>
        <Async query={query}>
          {(data) => (
            <>
              <div ref={scroller} tabIndex={0} role="region" aria-label={`Prayer times for ${label}`} className="panel relative max-h-[75vh] overflow-auto print:max-h-none print:overflow-visible print:border-0">
                <table className="print-tight w-full min-w-[44rem] border-separate border-spacing-0 text-left tabular-nums">
                  <thead className="sticky top-0 z-10 bg-sunken">
                    <tr>{["Date", "Hijri", ...NAMES.map((n) => prayerLabel[n])].map((h, i) => <th key={h} scope="col" className={cx("border-b border-line px-3 py-3 font-semibold sm:px-4", i === 0 && "sticky left-0 bg-sunken")}>{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {data.days.map((d) => {
                      const date = new Date(`${d.date}T12:00:00Z`), friday = date.getUTCDay() === 5, isToday = d.date === today;
                      const back = isToday ? "bg-brass-soft" : friday ? "bg-leaf-soft" : "bg-surface";
                      return (
                        <tr key={d.date} ref={isToday ? row : undefined} className={back} aria-current={isToday ? "date" : undefined}>
                          <th scope="row" className={cx("sticky left-0 whitespace-nowrap border-b border-line px-3 py-2.5 font-semibold sm:px-4", back)}>{new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", timeZone: "UTC" }).format(date)}{isToday && <span className="ml-2 text-brass">Today</span>}</th>
                          <td className="whitespace-nowrap border-b border-line px-3 py-2.5 text-muted sm:px-4">{hijri(d.date, data.mosque.hijri_offset).replace(/ \d{4}$/, "")}</td>
                          {NAMES.map((n) => <td key={n} className={cx("border-b border-line px-3 py-2.5 sm:px-4", n === "sunrise" && "text-muted")}>{d.begins[n]}</td>)}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="mt-6 grid gap-6 text-muted md:grid-cols-2">
                <p>These are beginning times. Green rows are Fridays. Asr is shown at {data.mosque.asr === "mithl_1" ? "mithl 1; the Hanafi (mithl 2) time is later" : "mithl 2, the Hanafi time"}.</p>
                <p>Source: {data.mosque.source_note}. Times move by up to a minute or so from year to year. Congregation times were last checked on {dayFull(`${data.mosque.jamaat_checked_on}T12:00:00Z`)}. {data.mosque.mosque_url && <a href={data.mosque.mosque_url} target="_blank" rel="noreferrer" className="textlink no-print">Check with the mosque</a>}</p>
                <p>Hijri dates follow the Umm al-Qura calendar and can differ by a day from local moon sighting.</p>
                <p>{data.mosque.mosque_name}, {data.mosque.mosque_address}</p>
              </div>
            </>
          )}
        </Async>
      </div>
    </>
  );
}
