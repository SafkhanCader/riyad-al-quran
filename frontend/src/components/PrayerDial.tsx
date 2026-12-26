import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";
import { useNow } from "../lib/hooks";
import type { PrayerName, PrayerToday } from "../lib/types";

export const prayerLabel: Record<PrayerName, string> = { fajr: "Fajr", sunrise: "Sunrise", dhuhr: "Dhuhr", asr: "Asr", maghrib: "Maghrib", isha: "Isha" };
const OBLIGATORY: PrayerName[] = ["fajr", "dhuhr", "asr", "maghrib", "isha"];

export function usePrayerToday() {
  return useQuery({ queryKey: ["prayer", "today"], queryFn: () => api.get<PrayerToday>("/prayer/today"), staleTime: 60_000, refetchInterval: 600_000 }).data;
}
export function nextPrayer(data: PrayerToday, now: number) {
  for (const [day, tomorrow] of [[data.today, false], [data.tomorrow, true]] as const)
    for (const name of OBLIGATORY) {
      const at = Date.parse(day.starts_at[name]);
      if (at > now) return { name, at, time: day.begins[name], tomorrow };
    }
  return null;
}
export const until = (ms: number) => {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return h ? `${h} hr ${m} min` : `${m} min`;
};

const minutesOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
/** Midday at the top, midnight at the bottom, turning the way the sun moves across the sky. */
const point = (minutes: number, radius: number) => {
  const angle = ((minutes - 720) / 1440) * Math.PI * 2 - Math.PI / 2;
  return [250 + Math.cos(angle) * radius, 250 + Math.sin(angle) * radius] as const;
};
const arc = (from: number, to: number, radius: number) => {
  const span = (to - from + 1440) % 1440;
  const [x1, y1] = point(from, radius), [x2, y2] = point(to, radius);
  return `M${x1} ${y1}A${radius} ${radius} 0 ${span > 720 ? 1 : 0} 1 ${x2} ${y2}`;
};

/** The courtyard seen from above: the day runs around its edge, and the next prayer sits at the fountain. */
export function PrayerDial({ data }: { data: PrayerToday }) {
  const now = useNow();
  const next = nextPrayer(data, now);
  const t = Object.fromEntries(Object.entries(data.today.begins).map(([k, v]) => [k, minutesOf(v)])) as Record<PrayerName, number>;
  const local = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
  const [sx, sy] = point(minutesOf(local), 206);
  const sky = [
    { from: t.isha, to: t.fajr, colour: "#1d4f63" },
    { from: t.fajr, to: t.sunrise, colour: "#7f9fb0" },
    { from: t.sunrise, to: t.maghrib, colour: "#d8ad4e" },
    { from: t.maghrib, to: t.isha, colour: "#b5566b" },
  ];
  const summary = `Prayer times today in Finchley: ${OBLIGATORY.map((n) => `${prayerLabel[n]} ${data.today.begins[n]}`).join(", ")}.${next ? ` Next is ${prayerLabel[next.name]} at ${next.time}.` : ""}`;
  return (
    <svg viewBox="-45 -16 590 494" role="img" aria-label={summary} className="block w-full select-none">
      <g fill="none" stroke="#ffffff" strokeOpacity=".17" strokeWidth="1.25">
        {Array.from({ length: 8 }, (_, i) => (
          <g key={i} transform={`rotate(${i * 45} 250 250)`}>
            <path d="M250 128L275 189L336 164L311 225L372 250" />
            <path d="M250 128L214 164M250 128L286 164" />
            <circle cx="250" cy="146" r="7" />
          </g>
        ))}
        <circle cx="250" cy="250" r="190" /><circle cx="250" cy="250" r="125" />
      </g>
      <g fill="#07302a" stroke="#d8ad4e" strokeWidth="2" strokeLinejoin="round">
        <rect x="178" y="178" width="144" height="144" /><rect x="178" y="178" width="144" height="144" transform="rotate(45 250 250)" />
        <rect x="179" y="179" width="142" height="142" stroke="none" />
      </g>
      <g fill="none" strokeWidth="13">
        {sky.map((s) => <path key={s.from} d={arc(s.from, s.to, 206)} stroke={s.colour} />)}
      </g>
      {OBLIGATORY.map((name) => {
        const [x, y] = point(t[name], 206);
        const [lx, ly] = point(t[name], 228);
        const side = lx > 285 ? "start" : lx < 215 ? "end" : "middle";
        const top = ly < 120, active = next?.name === name && !next.tomorrow;
        const base = side === "middle" ? (top ? ly - 17 : ly + 14) : top ? ly - 8 : ly - 3;
        return (
          <g key={name}>
            <circle cx={x} cy={y} r="8.5" fill={active ? "#d8ad4e" : "#0a3b31"} stroke="#fff" strokeWidth="2.5" />
            <text textAnchor={side} fill={active ? "#f0cc7c" : "#fff"} fontSize="16.5" fontWeight="600">
              <tspan x={lx} y={base}>{prayerLabel[name]}</tspan>
              <tspan x={lx} y={base + 17} fontWeight="500" fillOpacity=".88">{data.today.begins[name]}</tspan>
            </text>
          </g>
        );
      })}
      <circle cx={sx} cy={sy} r="13" fill="#fff" fillOpacity=".28" /><circle cx={sx} cy={sy} r="6.5" fill="#fff" />
      {next && (
        <g textAnchor="middle" fill="#fff">
          <text x="250" y="217" fontSize="15" fillOpacity=".8">{next.tomorrow ? "Tomorrow" : "Next prayer"}</text>
          <text x="250" y="254" fontSize="34" fontWeight="600" fontFamily="El Messiri Variable" fill="#f0cc7c">{prayerLabel[next.name]}</text>
          <text x="250" y="282" fontSize="19" fontWeight="600">{next.time}</text>
          <text x="250" y="304" fontSize="14" fillOpacity=".8">in {until(next.at - now)}</text>
        </g>
      )}
    </svg>
  );
}
