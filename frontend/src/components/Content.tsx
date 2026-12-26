import { Play } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { ageLabel, dayFull, formatsText, subjectLabel } from "../lib/format";
import type { AgeGroup, Course, PostBrief, Teacher, Video } from "../lib/types";
import { Pattern, Star } from "./Pattern";
import { cx } from "./ui";

export const tile: Record<AgeGroup, { back: string; density: number; line: string }> = {
  primary: { back: "bg-[#1b6380]", density: 116, line: "text-[#a8dcee]" },
  secondary: { back: "bg-[#0f5747]", density: 82, line: "text-[#9fdcc6]" },
  adults: { back: "bg-[#7a2438]", density: 58, line: "text-[#f0b9c4]" },
};

export function CourseList({ courses }: { courses: Course[] }) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {courses.map((c) => (
        <li key={c.id}>
          <Link to={`/class/${c.slug}`} className="group grid gap-x-8 gap-y-2 px-1 py-6 transition-colors hover:bg-surface sm:grid-cols-[1fr_1.4fr_11rem] sm:px-4">
            <div>
              <h3 className="group-hover:text-leaf group-hover:underline group-hover:decoration-gold group-hover:decoration-2 group-hover:underline-offset-4">{c.title}</h3>
              <p className="text-muted">{subjectLabel[c.subject]}</p>
            </div>
            <p className="text-muted">{c.summary}</p>
            <p className="text-[0.9375rem] leading-relaxed sm:text-right">{c.duration_minutes} minutes<span className="block text-muted">{formatsText(c.formats)}</span><span className="block text-muted">{c.level}</span></p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function TeacherPhoto({ teacher, className }: { teacher?: Teacher; className?: string }) {
  return (
    <div className={cx("@container", className)}>
      <div className="arch relative aspect-[4/5] overflow-hidden bg-night text-gold">
        {teacher?.photo_url ? (
          <img src={teacher.photo_url} alt={teacher.name} className="size-full object-cover" />
        ) : (
          <><Pattern className="opacity-35" density={96} /><Star className="absolute left-1/2 top-1/2 size-2/5 -translate-x-1/2 -translate-y-1/2" /></>
        )}
      </div>
    </div>
  );
}

export function PostCard({ post }: { post: PostBrief }) {
  return (
    <article className="group relative">
      {post.cover_url && <img src={post.cover_url} alt="" loading="lazy" className="mb-4 aspect-[16/10] w-full rounded-lg object-cover" />}
      <p className="text-[0.9375rem] text-muted">{post.category}{post.published_at && `, ${dayFull(post.published_at)}`}</p>
      <h3 className="mt-1.5 group-hover:text-leaf"><Link to={`/blog/${post.slug}`} className="after:absolute after:inset-0">{post.title}</Link></h3>
      <p className="mt-2 text-muted">{post.excerpt}</p>
    </article>
  );
}

export function VideoCard({ video }: { video: Video }) {
  return (
    <article className="group relative">
      <div className="relative grid aspect-video place-items-center overflow-hidden rounded-lg bg-night text-gold">
        {video.thumbnail_url ? <img src={video.thumbnail_url} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" /> : <Pattern className="opacity-30" density={80} />}
        <span className="relative grid size-14 place-items-center rounded-full bg-gold text-night-deep"><Play className="ml-0.5 size-6 fill-current" aria-hidden /></span>
      </div>
      <h3 className="mt-4 group-hover:text-leaf"><Link to={`/videos/${video.slug}`} className="after:absolute after:inset-0">{video.title}</Link></h3>
      <p className="mt-1 text-muted">{subjectLabel[video.subject]}, {video.age_group === "all" ? "all ages" : ageLabel[video.age_group].toLowerCase()}</p>
    </article>
  );
}

export function embedUrl(source: string) {
  if (source.startsWith("/uploads/")) return null;
  try {
    const url = new URL(source);
    const last = url.pathname.split("/").filter(Boolean).pop() ?? "";
    if (url.hostname.includes("vimeo")) return /^\d+$/.test(last) ? `https://player.vimeo.com/video/${last}?dnt=1&autoplay=1` : null;
    const id = url.searchParams.get("v") ?? last;
    return /^[\w-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0` : null;
  } catch {
    return null;
  }
}

/** YouTube and Vimeo only load after the visitor presses play, so no one is tracked just for opening the page. */
export function Player({ video }: { video: Pick<Video, "title" | "source_url" | "thumbnail_url"> }) {
  const [playing, setPlaying] = useState(false);
  const src = embedUrl(video.source_url);
  const box = "aspect-video w-full overflow-hidden rounded-xl bg-night-deep";
  if (video.source_url.startsWith("/uploads/")) return <video controls preload="metadata" poster={video.thumbnail_url || undefined} src={video.source_url} className={box}>Your browser cannot play this video.</video>;
  if (!src) return <p className="rounded-xl bg-sunken p-6">This video cannot be shown here. <a className="textlink" href={video.source_url} target="_blank" rel="noreferrer">Open it on its own page</a></p>;
  if (playing) return <iframe src={src} title={video.title} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className={box} />;
  return (
    <button type="button" onClick={() => setPlaying(true)} aria-label={`Play ${video.title}`} className={cx(box, "relative grid place-items-center text-gold")}>
      {video.thumbnail_url ? <img src={video.thumbnail_url} alt="" className="absolute inset-0 size-full object-cover" /> : <Pattern className="opacity-30" density={110} />}
      <span className="relative grid size-20 place-items-center rounded-full bg-gold text-night-deep"><Play className="ml-1 size-8 fill-current" aria-hidden /></span>
    </button>
  );
}
