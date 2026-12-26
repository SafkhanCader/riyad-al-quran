import { useState } from "react";
import type { ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Pattern } from "../../components/Pattern";
import { Button, ButtonLink, Check, FormError, Input, Loading, Notice } from "../../components/ui";
import { api } from "../../lib/api";
import { safeNext, useForm, useMeta, useSession, useUser } from "../../lib/hooks";
import type { User } from "../../lib/types";

function Frame({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-[calc(100dvh-4.75rem)] lg:grid-cols-[1fr_1fr]">
      <div className="mx-auto flex w-full max-w-lg flex-col justify-center px-5 py-14">
        <h1 className="text-[2.5rem]">{title}</h1>
        {intro && <div className="mt-2 text-lg text-muted">{intro}</div>}
        <div className="mt-8">{children}</div>
      </div>
      <div className="relative hidden overflow-hidden bg-night lg:block" aria-hidden><Pattern density={150} stroke={0.9} className="text-gold opacity-45" /></div>
    </div>
  );
}
const passwordHint = "At least 10 characters. Three random words work well.";

export function SignInForm({ onDone }: { onDone: (user: User) => void }) {
  const { signedIn } = useSession();
  const form = useForm({ email: "", password: "" });
  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); form.submit(async () => { const user = await api.post<User>("/auth/login", form.values); signedIn(user); onDone(user); }); }}>
      <Input label="Email" type="email" autoComplete="email" required {...form.text("email")} />
      <Input label="Password" type="password" autoComplete="current-password" required {...form.text("password")} />
      <FormError>{form.error}</FormError>
      <Button type="submit" busy={form.busy} className="w-full">Sign in</Button>
      <p><Link to="/forgot-password" className="textlink">Forgotten your password?</Link></p>
    </form>
  );
}
export function RegisterForm({ onDone }: { onDone: (user: User) => void }) {
  const { signedIn } = useSession();
  const form = useForm({ name: "", email: "", phone: "", password: "", is_adult: false, accept_terms: false });
  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); form.submit(async () => { const user = await api.post<User>("/auth/register", form.values); signedIn(user); onDone(user); }); }}>
      <Input label="Your full name" autoComplete="name" required minLength={2} hint="The parent or adult who holds the account." {...form.text("name")} />
      <Input label="Email" type="email" autoComplete="email" required {...form.text("email")} />
      <Input label="Phone" type="tel" autoComplete="tel" optional {...form.text("phone")} />
      <Input label="Password" type="password" autoComplete="new-password" required minLength={10} hint={passwordHint} {...form.text("password")} />
      <Check required checked={form.values.is_adult} onChange={(e) => form.set("is_adult", e.target.checked)}>I am 18 or over, and the parent or guardian of any child I book for.</Check>
      <Check required checked={form.values.accept_terms} onChange={(e) => form.set("accept_terms", e.target.checked)}>I accept the <Link to="/terms" target="_blank" className="textlink">terms</Link>, and agree to my information, including what it may show about my faith, being used as the <Link to="/privacy" target="_blank" className="textlink">privacy notice</Link> describes.</Check>
      <FormError>{form.error}</FormError>
      <Button type="submit" busy={form.busy} className="w-full">Create account</Button>
    </form>
  );
}

function useAfter() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const raw = params.get("next");
  const home = (u: User) => (u.role === "admin" ? "/admin" : "/account");
  return { query: raw ? `?next=${encodeURIComponent(raw)}` : "", target: (u: User) => safeNext(raw, home(u)), go: (u: User) => navigate(safeNext(raw, home(u)), { replace: true }) };
}
export function Login() {
  useMeta("Sign in");
  const { user, loading } = useUser();
  const after = useAfter();
  if (loading) return <Loading />;
  if (user) return <Navigate to={after.target(user)} replace />;
  return <Frame title="Sign in" intro={<>New here? <Link to={`/register${after.query}`} className="textlink">Create an account</Link></>}><SignInForm onDone={after.go} /></Frame>;
}
export function Register() {
  useMeta("Create an account");
  const { user, loading } = useUser();
  const after = useAfter();
  if (loading) return <Loading />;
  if (user) return <Navigate to={after.target(user)} replace />;
  return <Frame title="Create an account" intro={<>One account for the whole family. Already have one? <Link to={`/login${after.query}`} className="textlink">Sign in</Link></>}><RegisterForm onDone={after.go} /></Frame>;
}
export function Forgot() {
  useMeta("Reset your password");
  const form = useForm({ email: "" });
  const [sent, setSent] = useState(false);
  return (
    <Frame title="Reset your password" intro="We will email you a link to choose a new one.">
      {sent ? <Notice title="Check your email">If {form.values.email} has an account, the link is on its way. It works for one hour.</Notice> : (
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); form.submit(async () => { await api.post("/auth/forgot", form.values); setSent(true); }); }}>
          <Input label="Email" type="email" autoComplete="email" required {...form.text("email")} />
          <FormError>{form.error}</FormError>
          <Button type="submit" busy={form.busy} className="w-full">Email me a link</Button>
        </form>
      )}
    </Frame>
  );
}
export function Reset() {
  useMeta("Choose a new password");
  // The token sits after the # so it is never sent to a server log.
  const token = useLocation().hash.slice(1);
  const form = useForm({ password: "" });
  const [done, setDone] = useState(false);
  const { signOut } = useSession();
  if (!token) return <Frame title="This link is incomplete"><ButtonLink to="/forgot-password">Ask for a new link</ButtonLink></Frame>;
  return (
    <Frame title="Choose a new password">
      {done ? <div className="space-y-5"><Notice title="Password changed">Sign in with your new password.</Notice><ButtonLink to="/login">Sign in</ButtonLink></div> : (
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); form.submit(async () => { await api.post("/auth/reset", { token, ...form.values }); await signOut(); setDone(true); }); }}>
          <Input label="New password" type="password" autoComplete="new-password" required minLength={10} hint={passwordHint} {...form.text("password")} />
          <FormError>{form.error}</FormError>
          <Button type="submit" busy={form.busy} className="w-full">Save new password</Button>
        </form>
      )}
    </Frame>
  );
}
