import type { ReactNode } from "react";
import { ChevronDown, Menu, Moon, Sun, UserRound, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useSite, useUser } from "../lib/hooks";
import { Star } from "./Pattern";
import { ButtonLink, cx } from "./ui";

export function Brand({ light }: { light?: boolean }) {
  return (
    <Link to="/" className={cx("flex shrink-0 items-center gap-2.5", light ? "text-white" : "text-ink")}>
      <Star className={cx("size-9", light ? "text-gold" : "text-brass")} />
      <span className="font-display text-[1.375rem] font-semibold leading-none">Riyad al-Quran</span>
    </Link>
  );
}

export function ThemeToggle({ className }: { className?: string }) {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const toggle = () => {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try { localStorage.setItem("riyad-theme", next ? "dark" : "light"); } catch { /* private browsing */ }
    setDark(next);
  };
  return (
    <button type="button" onClick={toggle} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} className={cx("grid size-11 shrink-0 place-items-center rounded-lg transition-colors hover:bg-sunken", className)}>
      {dark ? <Sun className="size-5" aria-hidden /> : <Moon className="size-5" aria-hidden />}
    </button>
  );
}

const links = [
  { to: "/timetable", label: "Timetable" },
  { to: "/prayer-times", label: "Prayer times" },
  { to: "/videos", label: "Videos" },
  { to: "/blog", label: "Articles" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
];
const ages = [
  { to: "/classes/primary", label: "Primary", note: "Ages 5 to 11" },
  { to: "/classes/secondary", label: "Secondary", note: "Ages 11 to 17" },
  { to: "/classes/adults", label: "Adults", note: "Ages 18 and over" },
  { to: "/classes", label: "All classes", note: "Compare every subject" },
];
const navClass = ({ isActive }: { isActive: boolean }) => cx("rounded-md px-2.5 py-2 font-medium transition-colors hover:bg-sunken", isActive && "text-leaf underline decoration-gold decoration-2 underline-offset-8");

function ClassesMenu() {
  const ref = useRef<HTMLDetailsElement>(null);
  const { pathname } = useLocation();
  useEffect(() => { if (ref.current) ref.current.open = false; }, [pathname]);
  useEffect(() => {
    const close = (e: Event) => {
      if (!ref.current?.open) return;
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current.contains(e.target as Node)) ref.current.open = false;
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("click", close); document.removeEventListener("keydown", close); };
  }, []);
  return (
    <details ref={ref} className="group relative">
      <summary className={cx("flex list-none items-center gap-1 rounded-md px-2.5 py-2 font-medium hover:bg-sunken [&::-webkit-details-marker]:hidden", pathname.startsWith("/class") && "text-leaf")}>
        Classes <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="absolute left-0 top-full mt-2 w-64 rounded-xl border border-line bg-surface p-2 shadow-xl shadow-night-deep/10">
        {ages.map((a) => (
          <Link key={a.to} to={a.to} className="block rounded-lg px-3 py-2.5 leading-snug hover:bg-sunken">
            <span className="font-semibold">{a.label}</span><span className="block text-[0.9375rem] text-muted">{a.note}</span>
          </Link>
        ))}
      </div>
    </details>
  );
}

function Header() {
  const { user } = useUser();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  const account = user ? { to: user.role === "admin" ? "/admin" : "/account", label: user.role === "admin" ? "Admin" : "My account" } : { to: "/login", label: "Sign in" };
  return (
    <header className="no-print sticky top-0 z-40 border-b border-line bg-ground/95 backdrop-blur">
      <div className="shell flex min-h-[4.75rem] items-center justify-between gap-4">
        <Brand />
        <nav aria-label="Main" className="hidden items-center gap-0.5 xl:flex">
          <ClassesMenu />
          {links.map((l) => <NavLink key={l.to} to={l.to} className={navClass}>{l.label}</NavLink>)}
        </nav>
        <div className="flex items-center gap-1 sm:gap-2">
          <ThemeToggle />
          <Link to={account.to} className="hidden items-center gap-2 rounded-lg px-3 py-2.5 font-semibold hover:bg-sunken sm:flex"><UserRound className="size-4.5" aria-hidden />{account.label}</Link>
          <ButtonLink to="/timetable" size="sm" className="max-md:hidden">Book a class</ButtonLink>
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="mobile-menu" aria-label={open ? "Close menu" : "Open menu"} className="grid size-11 place-items-center rounded-lg hover:bg-sunken xl:hidden">
            {open ? <X className="size-6" aria-hidden /> : <Menu className="size-6" aria-hidden />}
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-menu" aria-label="Main" className="absolute inset-x-0 top-full max-h-[calc(100dvh-4.75rem)] overflow-y-auto border-b border-line bg-ground pb-6 shadow-xl xl:hidden">
          <div className="shell">
            <div className="grid grid-cols-2 gap-2 pt-4">
              {ages.map((a) => <Link key={a.to} to={a.to} className="rounded-lg bg-sunken px-4 py-3 font-semibold leading-snug">{a.label}</Link>)}
            </div>
            {[...links, account].map((l) => <Link key={l.to} to={l.to} className="flex min-h-12 items-center border-b border-line py-2 text-lg font-medium">{l.label}</Link>)}
            <ButtonLink to="/timetable" className="mt-5 w-full">Book a class</ButtonLink>
          </div>
        </nav>
      )}
    </header>
  );
}

function Footer() {
  const site = useSite();
  const c = site?.contact;
  const column = "space-y-2.5 [&_a]:text-white/80 [&_a:hover]:text-white [&_a:hover]:underline [&_a]:underline-offset-4";
  return (
    <footer className="no-print bg-night-deep text-white">
      <div className="shell grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1.2fr]">
        <div>
          <Brand light />
          <p className="mt-4 max-w-xs text-white/75">Quran and Islamic studies for primary, secondary and adult students, with Badiudeen Abdul Samed.</p>
        </div>
        <nav aria-label="Classes" className={column}>
          <h2 className="text-lg">Classes</h2>
          {ages.map((a) => <p key={a.to}><Link to={a.to}>{a.label}</Link></p>)}
          <p><Link to="/request">Request a class</Link></p>
        </nav>
        <nav aria-label="Learn" className={column}>
          <h2 className="text-lg">Learn</h2>
          {[["/videos", "Videos"], ["/blog", "Articles"], ["/prayer-times", "Prayer times"], ["/questions", "Questions"], ["/safeguarding", "Safeguarding"]].map(([to, label]) => <p key={to}><Link to={to}>{label}</Link></p>)}
        </nav>
        <div className={column}>
          <h2 className="text-lg">Contact</h2>
          {c?.email && <p><a href={`mailto:${c.email}`} className="break-words">{c.email}</a></p>}
          {c?.phone && <p><a href={`tel:${c.phone.replace(/[^+\d]/g, "")}`}>{c.phone}</a></p>}
          {(c?.address || c?.area) && <p className="whitespace-pre-line text-white/75">{c.address || c.area}</p>}
          <p><Link to="/contact">Send a message</Link></p>
        </div>
      </div>
      <div className="border-t border-white/15">
        <div className="shell flex flex-wrap gap-x-6 gap-y-2 py-5 text-[0.9375rem] text-white/75">
          <p className="mr-auto">© {new Date().getFullYear()} Riyad al-Quran</p>
          <Link to="/privacy" className="hover:underline">Privacy</Link><Link to="/terms" className="hover:underline">Terms</Link>
        </div>
      </div>
    </footer>
  );
}

export function ScrollTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash.length > 1 && !pathname.startsWith("/reset")) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname, hash]);
  return null;
}

export function PublicLayout() {
  const notice = useSite()?.contact.announcement;
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-leaf focus:px-4 focus:py-3 focus:text-on-leaf">Skip to content</a>
      {notice && <p className="no-print bg-gold px-5 py-2.5 text-center font-semibold text-night-deep">{notice}</p>}
      <Header />
      <main id="main" className="flex-1"><Outlet /></main>
      <Footer />
    </div>
  );
}

export function PageHead({ title, children, aside }: { title: string; children?: ReactNode; aside?: ReactNode }) {
  return (
    <div className="border-b border-line">
      <div className="shell flex flex-wrap items-end justify-between gap-6 py-12 sm:py-16">
        <div className="max-w-2xl">
          <h1>{title}</h1>
          {children && <div className="mt-4 text-lg text-muted">{children}</div>}
        </div>
        {aside}
      </div>
    </div>
  );
}
