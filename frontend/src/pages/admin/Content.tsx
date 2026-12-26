import { useState } from "react";
import type { ReactNode } from "react";
import Markdown from "react-markdown";
import { Async, Button, Check, Choice, Confirm, Dialog, Empty, FormError, Input, Select, Tag, Textarea, useToast } from "../../components/ui";
import { Player } from "../../components/Content";
import { api, messageOf } from "../../lib/api";
import { ageLabel, dayFull, formatLabel, options, subjectLabel } from "../../lib/format";
import { useForm, useMeta } from "../../lib/hooks";
import type { AgeGroup, Course, Format, Post, Subject, Teacher, Video } from "../../lib/types";
import { Head, ImageField, useAction, useAdmin, useRefresh } from "./shared";

/** One list-and-edit screen, shared by classes, teachers, videos and articles. */
function Manager<T extends { id: number }>({ path, title, intro, noun, name, meta, live, editor, wide }: {
  path: string; title: string; intro: string; noun: string; name: (item: T) => string; meta: (item: T) => ReactNode; live: (item: T) => boolean;
  editor: (item: T | null, close: () => void) => ReactNode; wide?: boolean;
}) {
  useMeta(title);
  const query = useAdmin<T[]>(path, `/${path}`);
  const { run, busy } = useAction();
  const [editing, setEditing] = useState<T | "new" | null>(null);
  const [removing, setRemoving] = useState<T | null>(null);
  return (
    <>
      <Head title={title} action={<Button onClick={() => setEditing("new")}>Add {noun}</Button>}>{intro}</Head>
      <Async query={query}>{(items) => items.length ? <ul className="panel divide-y divide-line">{items.map((item) => (
        <li key={item.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="min-w-0"><p className="text-lg font-semibold">{name(item)}</p><p className="text-muted">{meta(item)}</p></div>
          <div className="flex items-center gap-1"><Tag tone={live(item) ? "leaf" : "plain"}>{live(item) ? "On the website" : "Hidden"}</Tag><Button size="sm" variant="quiet" onClick={() => setEditing(item)}>Edit</Button><Button size="sm" variant="quiet" onClick={() => setRemoving(item)}>Delete</Button></div>
        </li>
      ))}</ul> : <Empty title="Nothing here yet" action={<Button onClick={() => setEditing("new")}>Add {noun}</Button>} />}</Async>
      {editing && <Dialog wide={wide} title={editing === "new" ? `Add ${noun}` : `Edit ${noun.replace(/^an? /, "")}`} onClose={() => setEditing(null)}>{editor(editing === "new" ? null : editing, () => setEditing(null))}</Dialog>}
      {removing && <Confirm title={`Delete ${noun.replace(/^an? /, "this ")}?`} action="Delete" busy={busy} onClose={() => setRemoving(null)} onConfirm={() => run(() => api.del(`/admin/${path}/${removing.id}`), "Deleted", () => setRemoving(null))}><p>“{name(removing)}” will be permanently deleted.</p></Confirm>}
    </>
  );
}
function useSave(path: string, id: number | undefined, close: () => void) {
  const refresh = useRefresh();
  const toast = useToast();
  return async (body: object) => { id ? await api.put(`/admin/${path}/${id}`, body) : await api.post(`/admin/${path}`, body); toast("Saved"); refresh(); close(); };
}
const ages = options(ageLabel), subjects = options(subjectLabel);

function CourseEditor({ item, close }: { item: Course | null; close: () => void }) {
  const save = useSave("courses", item?.id, close);
  const form = useForm({ title: item?.title ?? "", subject: item?.subject ?? ("quran" as Subject), age_group: item?.age_group ?? ("primary" as AgeGroup), level: item?.level ?? "All levels", summary: item?.summary ?? "", description: item?.description ?? "", outcomes: item?.outcomes.join("\n") ?? "", formats: item?.formats ?? (["individual", "group"] as Format[]), duration_minutes: item?.duration_minutes ?? 45, published: item?.published ?? true, sort: item?.sort ?? 100 });
  const v = form.values;
  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); form.submit(() => save({ ...v, outcomes: v.outcomes.split("\n").map((x) => x.trim()).filter(Boolean), duration_minutes: Number(v.duration_minutes), sort: Number(v.sort) })); }}>
      <Input label="Class name" required minLength={3} maxLength={160} {...form.text("title")} />
      <div className="grid gap-5 sm:grid-cols-2"><Select label="Subject" options={subjects} {...form.text("subject")} /><Select label="Age group" options={ages} {...form.text("age_group")} /><Input label="Level" required maxLength={80} {...form.text("level")} /><Input label="Length in minutes" type="number" min={15} max={240} step={5} required {...form.text("duration_minutes")} /></div>
      <Textarea label="Short summary" required rows={2} minLength={10} maxLength={300} {...form.text("summary")} />
      <Textarea label="Full description" rows={5} maxLength={5000} {...form.text("description")} />
      <Textarea label="What students will be able to do" rows={4} hint="One on each line." {...form.text("outcomes")} />
      <fieldset><legend className="mb-1.5 font-semibold">Taught as</legend><div className="flex flex-wrap gap-6">{(["individual", "group"] as Format[]).map((f) => <Check key={f} checked={v.formats.includes(f)} onChange={(e) => form.set("formats", e.target.checked ? [...v.formats, f] : v.formats.filter((x) => x !== f))}>{formatLabel[f]}</Check>)}</div></fieldset>
      <Input label="Position in lists" type="number" hint="Lower numbers come first." {...form.text("sort")} />
      <Check checked={v.published} onChange={(e) => form.set("published", e.target.checked)}>Show on the website</Check>
      <FormError>{form.error}</FormError><Button type="submit" busy={form.busy}>Save class</Button>
    </form>
  );
}
export const AdminCourses = () => <Manager<Course> path="courses" title="Classes" intro="The programmes families can choose from. Add their dates and times in the timetable." noun="a class" name={(c) => c.title} meta={(c) => `${ageLabel[c.age_group]}, ${subjectLabel[c.subject].toLowerCase()}, ${c.duration_minutes} minutes`} live={(c) => c.published} editor={(item, close) => <CourseEditor item={item} close={close} />} />;

function TeacherEditor({ item, close }: { item: Teacher | null; close: () => void }) {
  const save = useSave("teachers", item?.id, close);
  const form = useForm({ name: item?.name ?? "", title: item?.title ?? "", bio: item?.bio ?? "", photo_url: item?.photo_url ?? "", is_lead: item?.is_lead ?? false, active: item?.active ?? true, sort: item?.sort ?? 0 });
  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); form.submit(() => save({ ...form.values, sort: Number(form.values.sort) })); }}>
      <ImageField label="Photo" value={form.values.photo_url} onChange={(u) => form.set("photo_url", u)} hint="A portrait photo works best. It is shown in an arched frame." />
      <Input label="Name" required minLength={2} maxLength={120} {...form.text("name")} />
      <Input label="Title" optional maxLength={120} hint="For example, Quran teacher." {...form.text("title")} />
      <Textarea label="About" rows={7} maxLength={4000} hint="Experience, training and teaching style." {...form.text("bio")} />
      <Check checked={form.values.is_lead} onChange={(e) => form.set("is_lead", e.target.checked)}>Lead teacher, shown on the home page</Check>
      <Check checked={form.values.active} onChange={(e) => form.set("active", e.target.checked)}>Show on the website</Check>
      <FormError>{form.error}</FormError><Button type="submit" busy={form.busy}>Save teacher</Button>
    </form>
  );
}
export const AdminTeachers = () => <Manager<Teacher> path="teachers" title="Teachers" intro="Add photos and profiles here. New teachers can then be chosen in the timetable." noun="a teacher" name={(t) => t.name} meta={(t) => (t.is_lead ? `${t.title || "Teacher"}, lead teacher` : t.title)} live={(t) => t.active} editor={(item, close) => <TeacherEditor item={item} close={close} />} />;

function VideoEditor({ item, close }: { item: Video | null; close: () => void }) {
  const save = useSave("videos", item?.id, close);
  const toast = useToast();
  const [source, setSource] = useState<"link" | "file">(item?.source_url.startsWith("/uploads/") ? "file" : "link");
  const [uploading, setUploading] = useState(false);
  const form = useForm({ title: item?.title ?? "", description: item?.description ?? "", subject: item?.subject ?? ("quran" as Subject), age_group: item?.age_group ?? ("all" as Video["age_group"]), source_url: item?.source_url ?? "", thumbnail_url: item?.thumbnail_url ?? "", published: item?.published ?? true });
  const v = form.values;
  const upload = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    try { form.set("source_url", (await api.upload("video", file)).url); toast("Video uploaded"); } catch (e) { toast(messageOf(e), true); } finally { setUploading(false); }
  };
  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); form.submit(() => { if (!v.source_url) throw new Error("Add a video link or upload a file first."); return save(v); }); }}>
      <Choice label="Where is the video?" value={source} onChange={(x) => { setSource(x); form.set("source_url", ""); }} options={[{ value: "link", label: "YouTube or Vimeo" }, { value: "file", label: "On this device" }]} />
      {source === "link" ? <Input label="Video link" type="url" required placeholder="https://" hint="On YouTube, set the video to Public or Unlisted." {...form.text("source_url")} /> : <Input label="Video file" type="file" accept="video/mp4,video/webm" disabled={uploading} hint={uploading ? "Uploading. Keep this page open." : v.source_url ? "Uploaded. Choose another file to replace it." : "MP4 or WebM. Long lessons are better on YouTube."} onChange={(e) => upload(e.target.files?.[0])} />}
      {v.source_url.length > 12 && <Player key={v.source_url} video={v} />}
      <Input label="Title" required minLength={3} maxLength={160} {...form.text("title")} />
      <Textarea label="Description" optional maxLength={3000} {...form.text("description")} />
      <div className="grid gap-5 sm:grid-cols-2"><Select label="Subject" options={subjects} {...form.text("subject")} /><Select label="Age group" options={[{ value: "all", label: "All ages" }, ...ages]} {...form.text("age_group")} /></div>
      <ImageField label="Cover picture" value={v.thumbnail_url} onChange={(u) => form.set("thumbnail_url", u)} />
      <Check checked={v.published} onChange={(e) => form.set("published", e.target.checked)}>Publish on the website</Check>
      <FormError>{form.error}</FormError><Button type="submit" busy={form.busy} disabled={uploading}>Save video</Button>
    </form>
  );
}
export const AdminVideos = () => <Manager<Video> path="videos" title="Videos" intro="Paste a YouTube or Vimeo link, or upload a short file." noun="a video" name={(v) => v.title} meta={(v) => `${subjectLabel[v.subject]}, ${v.age_group === "all" ? "all ages" : ageLabel[v.age_group].toLowerCase()}`} live={(v) => v.published} editor={(item, close) => <VideoEditor item={item} close={close} />} />;

function PostEditor({ item, close }: { item: Post | null; close: () => void }) {
  const save = useSave("posts", item?.id, close);
  const [tab, setTab] = useState<"write" | "preview">("write");
  const form = useForm({ title: item?.title ?? "", excerpt: item?.excerpt ?? "", body: item?.body ?? "", cover_url: item?.cover_url ?? "", category: item?.category ?? "Learning", author: item?.author ?? "Badiudeen Abdul Samed", published: item?.published ?? false });
  const v = form.values;
  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); form.submit(() => save(v)); }}>
      <Input label="Title" required minLength={3} maxLength={160} {...form.text("title")} />
      <Textarea label="Short introduction" optional rows={2} maxLength={300} hint="Shown in the list of articles." {...form.text("excerpt")} />
      <div className="grid gap-5 sm:grid-cols-2"><Input label="Category" required minLength={2} maxLength={60} {...form.text("category")} /><Input label="Author" required minLength={2} maxLength={120} {...form.text("author")} /></div>
      <ImageField label="Cover picture" value={v.cover_url} onChange={(u) => form.set("cover_url", u)} />
      <Choice label="Article" value={tab} onChange={setTab} options={[{ value: "write", label: "Write" }, { value: "preview", label: "Preview" }]} />
      {tab === "write" ? <Textarea label="Text" required rows={16} minLength={20} hint={<>Start a line with ## for a heading or - for a list. Put ** on both sides of words to make them bold.</>} {...form.text("body")} /> : <div className="article min-h-60 rounded-lg border border-line p-5"><Markdown>{v.body || "Nothing written yet."}</Markdown></div>}
      <Check checked={v.published} onChange={(e) => form.set("published", e.target.checked)}>Publish on the website</Check>
      <FormError>{form.error}</FormError><Button type="submit" busy={form.busy}>{v.published ? "Save and publish" : "Save draft"}</Button>
    </form>
  );
}
export const AdminPosts = () => <Manager<Post> wide path="posts" title="Articles" intro="Write in plain text, preview it, then publish when you are ready." noun="an article" name={(p) => p.title} meta={(p) => `${p.category}${p.published_at ? `, ${dayFull(p.published_at)}` : ", draft"}`} live={(p) => p.published} editor={(item, close) => <PostEditor item={item} close={close} />} />;
