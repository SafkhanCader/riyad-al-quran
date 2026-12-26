import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api, ApiError, messageOf } from "./api";
import type { Site, User } from "./types";

export function useUser() {
  const query = useQuery({ queryKey: ["me"], queryFn: () => api.get<User | null>("/auth/me"), staleTime: 60_000 });
  return { user: query.data ?? null, loading: query.isPending };
}

/** Clears everything private when the person signs in, signs out or changes account. */
export function useSession() {
  const client = useQueryClient();
  return {
    signedIn: (user: User) => {
      client.removeQueries({ predicate: (q) => q.queryKey[0] === "account" || q.queryKey[0] === "admin" });
      client.setQueryData(["me"], user);
    },
    signOut: async () => {
      await api.post("/auth/logout");
      client.setQueryData(["me"], null);
      client.removeQueries({ predicate: (q) => q.queryKey[0] === "account" || q.queryKey[0] === "admin" });
    },
  };
}

export const useSite = () => useQuery({ queryKey: ["site"], queryFn: () => api.get<Site>("/site"), staleTime: 300_000 }).data;

export function useForm<T extends object>(initial: T) {
  const [values, setValues] = useState(initial);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof T>(key: K, value: T[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setFields(({ [key as string]: _gone, ...rest }) => rest);
  };
  const text = (key: keyof T & string) => ({
    value: String(values[key] ?? ""),
    error: fields[key],
    onChange: (event: { target: { value: string } }) => set(key, event.target.value as T[typeof key]),
  });
  const submit = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setFields({});
    try {
      await action();
    } catch (problem) {
      setError(messageOf(problem));
      if (problem instanceof ApiError) setFields(problem.fields);
    } finally {
      setBusy(false);
    }
  };
  return { values, setValues, set, text, error, setError, fields, busy, submit };
}

export function useMeta(title: string, description?: string) {
  useEffect(() => {
    document.title = title === "Home" ? "Riyad al-Quran | Quran and Islamic classes for all ages" : `${title} | Riyad al-Quran`;
    if (description) document.querySelector('meta[name="description"]')?.setAttribute("content", description);
  }, [title, description]);
}

export function useNow(every = 20_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [every]);
  return now;
}

/** Only ever returns to a page on this site after signing in. */
export const safeNext = (value: string | null, fallback = "/account") => (value && /^\/(?![/\\])/.test(value) ? value : fallback);
