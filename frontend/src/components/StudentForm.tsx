import { useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import { levelLabel, options } from "../lib/format";
import { useForm } from "../lib/hooks";
import type { AgeGroup, Audience, Level, Student } from "../lib/types";
import { Button, Choice, FormError, Input, Select, Textarea, useToast } from "./ui";

export function StudentForm({ student, defaults, onDone, onCancel }: { student?: Student; defaults?: { age_group?: AgeGroup; audience?: Audience }; onDone: (student: Student) => void; onCancel?: () => void }) {
  const client = useQueryClient();
  const toast = useToast();
  const form = useForm({
    first_name: student?.first_name ?? "", last_name: student?.last_name ?? "",
    relation: student?.relation ?? (defaults?.age_group === "adults" ? "self" : "child") as Student["relation"],
    age_group: student?.age_group ?? defaults?.age_group ?? ("primary" as AgeGroup), audience: student?.audience ?? defaults?.audience ?? ("brothers" as Audience),
    level: student?.level ?? ("beginner" as Level), notes: student?.notes ?? "",
  });
  const v = form.values;
  const save = () => form.submit(async () => {
    const saved = student ? await api.put<Student>(`/account/students/${student.id}`, v) : await api.post<Student>("/account/students", v);
    await client.invalidateQueries({ queryKey: ["account", "students"] });
    toast(student ? "Student saved" : `${saved.first_name} added`);
    onDone(saved);
  });
  const relation = (value: Student["relation"]) => form.setValues({ ...v, relation: value, age_group: value === "self" ? "adults" : v.age_group === "adults" ? "primary" : v.age_group });
  return (
    <form onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); save(); }} className="space-y-5">
      <Choice label="Who is the student?" value={v.relation} onChange={relation} options={[{ value: "child", label: "My child" }, { value: "self", label: "Myself" }]} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Input label="First name" required maxLength={60} {...form.text("first_name")} />
        <Input label="Last name" required maxLength={60} {...form.text("last_name")} />
      </div>
      {v.relation === "child" && <Choice label="Age group" value={v.age_group} onChange={(x) => form.set("age_group", x)} options={[{ value: "primary", label: "Primary, 5 to 11" }, { value: "secondary", label: "Secondary, 11 to 17" }]} />}
      <Choice label="Joins classes for" value={v.audience} onChange={(x) => form.set("audience", x)} options={[{ value: "brothers", label: "Brothers" }, { value: "sisters", label: "Sisters" }]} />
      <Select label="Quran reading level" options={options(levelLabel)} {...form.text("level")} />
      <Textarea label="Anything the teacher should know" optional rows={3} maxLength={600} hint="For example, what they have learned so far or how they learn best." {...form.text("notes")} />
      <FormError>{form.error}</FormError>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" busy={form.busy}>{student ? "Save student" : "Add student"}</Button>
        {onCancel && <Button variant="quiet" onClick={onCancel}>Cancel</Button>}
      </div>
    </form>
  );
}
