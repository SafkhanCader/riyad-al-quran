import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import Markdown from "react-markdown";
import { useParams } from "react-router-dom";
import { Player, PostCard, VideoCard } from "../../components/Content";
import { PageHead } from "../../components/Layout";
import { Async, ButtonLink, Choice, Empty } from "../../components/ui";
import { api } from "../../lib/api";
import { ageLabel, dayFull, subjectLabel } from "../../lib/format";
import { useMeta } from "../../lib/hooks";
import type { AgeGroup, Post, PostBrief, Video } from "../../lib/types";

export function Videos() {
  useMeta("Videos", "Lessons and reminders from Riyad al-Quran for every age group.");
  const [age, setAge] = useState<"" | AgeGroup>("");
  const query = useQuery({ queryKey: ["videos"], queryFn: () => api.get<Video[]>("/videos") });
  return (
    <>
      <PageHead title="Videos"><p>Lessons and reminders to watch at home, between classes or before your first one.</p></PageHead>
      <div className="shell py-12">
        <Async query={query}>
          {(videos) => {
            if (!videos.length) return <Empty title="The first videos are on their way" action={<><ButtonLink to="/timetable">See class times</ButtonLink><ButtonLink to="/blog" variant="outline">Read articles</ButtonLink></>}>New lessons will appear here as soon as they are published.</Empty>;
            const shown = videos.filter((v) => !age || v.age_group === age || v.age_group === "all");
            return (
              <>
                <Choice label="Age group" value={age} onChange={setAge} options={[{ value: "", label: "Any" }, { value: "primary", label: "Primary" }, { value: "secondary", label: "Secondary" }, { value: "adults", label: "Adults" }]} />
                <div className="mt-9 grid gap-x-8 gap-y-11 sm:grid-cols-2 lg:grid-cols-3">{shown.map((v) => <VideoCard key={v.id} video={v} />)}</div>
                {!shown.length && <p className="text-muted">There are no videos for this age group yet.</p>}
              </>
            );
          }}
        </Async>
      </div>
    </>
  );
}

export function VideoPage() {
  const { slug = "" } = useParams();
  const query = useQuery({ queryKey: ["video", slug], queryFn: () => api.get<Video>(`/videos/${slug}`), retry: false });
  useMeta(query.data?.title ?? "Video", query.data?.description);
  return (
    <div className="shell max-w-5xl py-12">
      <Async query={query}>
        {(v) => (
          <>
            <Player video={v} />
            <h1 className="mt-8 text-4xl">{v.title}</h1>
            <p className="mt-2 text-muted">{subjectLabel[v.subject]}, {v.age_group === "all" ? "all ages" : ageLabel[v.age_group].toLowerCase()}{v.published_at && `, ${dayFull(v.published_at)}`}</p>
            <p className="mt-5 max-w-[65ch] whitespace-pre-line text-lg">{v.description}</p>
            <ButtonLink to="/videos" variant="outline" className="mt-8">All videos</ButtonLink>
          </>
        )}
      </Async>
    </div>
  );
}

export function Blog() {
  useMeta("Articles", "Practical articles for families and adult learners: first classes, tajweed and building a Quran routine.");
  const query = useQuery({ queryKey: ["posts"], queryFn: () => api.get<PostBrief[]>("/posts") });
  return (
    <>
      <PageHead title="Articles"><p>Short, practical reading for families and adult learners.</p></PageHead>
      <div className="shell py-12">
        <Async query={query}>{(posts) => posts.length ? <div className="grid gap-x-10 gap-y-12 md:grid-cols-2 lg:grid-cols-3">{posts.map((p) => <PostCard key={p.id} post={p} />)}</div> : <Empty title="No articles yet">New articles will appear here as soon as they are published.</Empty>}</Async>
      </div>
    </>
  );
}

export function PostPage() {
  const { slug = "" } = useParams();
  const query = useQuery({ queryKey: ["post", slug], queryFn: () => api.get<Post>(`/posts/${slug}`), retry: false });
  useMeta(query.data?.title ?? "Article", query.data?.excerpt);
  return (
    <div className="shell py-12 sm:py-16">
      <Async query={query}>
        {(p) => (
          <article className="mx-auto max-w-[44rem]">
            <h1 className="text-[clamp(2.1rem,1.6rem+2vw,3.1rem)]">{p.title}</h1>
            <p className="mt-4 text-muted">{p.author}{p.published_at && `, ${dayFull(p.published_at)}`}</p>
            {p.cover_url && <img src={p.cover_url} alt="" className="mt-8 w-full rounded-xl" />}
            <div className="article mt-8 text-[1.125rem] leading-[1.75]"><Markdown>{p.body}</Markdown></div>
            <div className="mt-12 flex flex-wrap items-center justify-between gap-5 rounded-xl bg-leaf-soft p-6">
              <p className="font-display text-xl font-semibold">Ready to start learning?</p>
              <ButtonLink to="/timetable">Book a free first class</ButtonLink>
            </div>
          </article>
        )}
      </Async>
    </div>
  );
}
