import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus } from "lucide-react";
import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { Button, useToast } from "../../components/ui";
import { api, messageOf } from "../../lib/api";

export function useAdmin<T>(key: string, path: string, params?: Record<string, string | number | undefined>) {
  return useQuery({ queryKey: ["admin", key, params ?? {}], queryFn: () => api.get<T>(`/admin${path}`, params) });
}
/** Runs an admin action, shows the result, then refreshes everything it could have changed. */
export function useAction() {
  const client = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<unknown>, done?: string, then?: () => void) => {
    setBusy(true);
    try {
      await action();
      if (done) toast(done);
      then?.();
    } catch (e) {
      toast(messageOf(e), true);
    } finally {
      setBusy(false);
      client.invalidateQueries({ predicate: (q) => !["me", "prayer"].includes(String(q.queryKey[0])) });
    }
  };
  return { run, busy };
}
export const useRefresh = () => {
  const client = useQueryClient();
  return () => client.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "me" });
};
export const Head = ({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) => (
  <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-4xl">{title}</h1>{children && <p className="mt-1.5 max-w-2xl text-muted">{children}</p>}</div>{action}</div>
);

export function ImageField({ label, value, onChange, hint }: { label: string; value: string; onChange: (url: string) => void; hint?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try { onChange((await api.upload("image", file)).url); } catch (e) { toast(messageOf(e), true); } finally { setBusy(false); if (input.current) input.current.value = ""; }
  };
  return (
    <div>
      <p className="mb-1.5 font-semibold">{label} <span className="font-normal text-muted">(optional)</span></p>
      <div className="flex items-center gap-4">
        <div className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-lg bg-sunken text-muted">{value ? <img src={value} alt="Chosen picture" className="size-full object-cover" /> : <ImagePlus className="size-6" aria-hidden />}</div>
        <div className="flex flex-wrap gap-2">
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label={label} tabIndex={-1} onChange={(e) => pick(e.target.files?.[0])} />
          <Button variant="outline" size="sm" busy={busy} onClick={() => input.current?.click()}>{value ? "Change picture" : "Choose picture"}</Button>
          {value && <Button variant="quiet" size="sm" onClick={() => onChange("")}>Remove</Button>}
        </div>
      </div>
      {hint && <p className="mt-1.5 text-[0.9375rem] text-muted">{hint}</p>}
    </div>
  );
}
