import { AlertCircle, CheckCircle2, LoaderCircle, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import type { ButtonHTMLAttributes, ComponentProps, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { Link } from "react-router-dom";

export const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(" ");

const look = {
  primary: "bg-leaf text-on-leaf hover:bg-leaf-hover",
  outline: "border border-current text-leaf hover:bg-leaf-soft",
  quiet: "text-leaf hover:bg-leaf-soft",
  danger: "border border-rose text-rose hover:bg-rose-soft",
  gold: "bg-gold text-night-deep hover:bg-[#e8c26b]",
  ghostlight: "border border-white/50 text-white hover:bg-white/10",
};
export type Look = keyof typeof look;
const shape = "inline-flex items-center justify-center gap-2 rounded-lg font-semibold leading-tight text-center transition-colors disabled:opacity-60 disabled:cursor-not-allowed";
const sizes = { md: "min-h-12 px-5 py-2.5", sm: "min-h-10 px-3.5 py-2 text-[0.9375rem]" };

export function Button({ variant = "primary", size = "md", busy, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Look; size?: keyof typeof sizes; busy?: boolean }) {
  return (
    <button type="button" {...rest} disabled={busy || rest.disabled} className={cx(shape, sizes[size], look[variant], className)}>
      {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
export function ButtonLink({ variant = "primary", size = "md", className, ...rest }: ComponentProps<typeof Link> & { variant?: Look; size?: keyof typeof sizes }) {
  return <Link {...rest} className={cx(shape, sizes[size], look[variant], className)} />;
}

interface FieldProps { label: string; hint?: ReactNode; error?: string; optional?: boolean }
function Field({ label, hint, error, optional, id, children }: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label} {optional && <span className="font-normal text-muted">(optional)</span>}
      </label>
      {children}
      {hint && <p id={`${id}-hint`} className="mt-1.5 text-[0.9375rem] leading-snug text-muted">{hint}</p>}
      {error && <p id={`${id}-error`} className="mt-1.5 text-[0.9375rem] font-medium text-rose">{error}</p>}
    </div>
  );
}
const described = (id: string, hint?: ReactNode, error?: string) => ({ "aria-invalid": error ? true : undefined, "aria-describedby": cx(hint ? `${id}-hint` : "", error ? `${id}-error` : "") || undefined });

export function Input({ label, hint, error, optional, className, ...rest }: InputHTMLAttributes<HTMLInputElement> & FieldProps) {
  const id = useId();
  return <Field {...{ label, hint, error, optional, id }}><input id={id} {...described(id, hint, error)} {...rest} className={cx("control", className)} /></Field>;
}
export function Textarea({ label, hint, error, optional, className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & FieldProps) {
  const id = useId();
  return <Field {...{ label, hint, error, optional, id }}><textarea id={id} rows={4} {...described(id, hint, error)} {...rest} className={cx("control", className)} /></Field>;
}
export function Select({ label, hint, error, optional, options, placeholder, className, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & FieldProps & { options: readonly { value: string | number; label: string }[]; placeholder?: string }) {
  const id = useId();
  return (
    <Field {...{ label, hint, error, optional, id }}>
      <select id={id} {...described(id, hint, error)} {...rest} className={cx("control", className)}>
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  );
}
export function Check({ children, className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={cx("flex items-start gap-3", className)}>
      <input type="checkbox" {...rest} className="mt-1 size-5 shrink-0 accent-leaf" />
      <span>{children}</span>
    </label>
  );
}

/** A row of choices where exactly one is picked. Works with arrow keys, because it is real radio inputs. */
export function Choice<T extends string>({ label, value, onChange, options, hideLabel }: { label: string; value: T; onChange: (value: T) => void; options: readonly { value: T; label: string }[]; hideLabel?: boolean }) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className={hideLabel ? "sr-only" : "mb-1.5 font-semibold"}>{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.value} className={cx("inline-flex min-h-11 cursor-pointer items-center rounded-lg border px-4 py-2 font-medium leading-tight transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brass", o.value === value ? "border-leaf bg-leaf text-on-leaf" : "border-line bg-surface hover:border-leaf")}>
            <input type="radio" name={name} className="sr-only" checked={o.value === value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const tones = { leaf: "bg-leaf-soft text-leaf", brass: "bg-brass-soft text-brass", tile: "bg-tile-soft text-tile", rose: "bg-rose-soft text-rose", plain: "bg-sunken text-muted" };
export type Tone = keyof typeof tones;
export const Tag = ({ tone = "plain", children }: { tone?: Tone; children: ReactNode }) => (
  <span className={cx("inline-flex items-center rounded px-2 py-0.5 text-sm font-semibold leading-snug", tones[tone])}>{children}</span>
);

export function Notice({ tone = "leaf", title, children, className }: { tone?: Tone; title?: string; children?: ReactNode; className?: string }) {
  return (
    <div className={cx("rounded-lg px-4 py-3.5", tones[tone], className)}>
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className="text-ink">{children}</div>}
    </div>
  );
}
export function FormError({ children }: { children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (children) ref.current?.scrollIntoView({ block: "nearest" }); }, [children]);
  return (
    <div ref={ref} role="alert">
      {children && <p className="flex gap-2.5 rounded-lg bg-rose-soft px-4 py-3 font-medium text-rose"><AlertCircle className="mt-1 size-4 shrink-0" aria-hidden />{children}</p>}
    </div>
  );
}
export const Loading = ({ label = "Loading" }: { label?: string }) => (
  <div className="flex min-h-40 items-center justify-center gap-3 text-muted" role="status"><LoaderCircle className="size-5 animate-spin" aria-hidden />{label}</div>
);
export const Empty = ({ title, children, action, page }: { title: string; page?: boolean; children?: ReactNode; action?: ReactNode }) => (
  <div className="rounded-xl border border-dashed border-line px-6 py-12 text-center">
    {page ? <h1 className="text-4xl">{title}</h1> : <h3>{title}</h3>}
    {children && <p className="mx-auto mt-2 max-w-md text-muted">{children}</p>}
    {action && <div className="mt-5 flex flex-wrap justify-center gap-3">{action}</div>}
  </div>
);
/** Loading, failure and success for one query, so no page is ever left blank. */
export function Async<T>({ query, children }: { query: { data: T | undefined; error: unknown; refetch: () => unknown }; children: (data: T) => ReactNode }) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.error) return <Empty title="This did not load" action={<Button onClick={() => query.refetch()}>Try again</Button>}>{query.error instanceof Error ? query.error.message : ""}</Empty>;
  return <Loading />;
}

export function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useEffect(() => {
    const element = ref.current;
    element?.showModal();
    document.body.style.overflow = "hidden";
    return () => { element?.close(); document.body.style.overflow = ""; };
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={heading} onCancel={(e) => { e.preventDefault(); onClose(); }} className={cx("m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] overflow-y-auto rounded-xl bg-surface p-0 text-ink", wide ? "max-w-3xl" : "max-w-xl")}>
      <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-line bg-surface px-5 py-4 sm:px-7">
        <h2 id={heading} className="text-2xl">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="grid size-10 shrink-0 place-items-center rounded-lg hover:bg-sunken"><X className="size-5" aria-hidden /></button>
      </div>
      <div className="px-5 py-6 sm:px-7">{children}</div>
    </dialog>
  );
}
export function Confirm({ title, children, action, onConfirm, onClose, busy }: { title: string; children: ReactNode; action: string; onConfirm: () => void; onClose: () => void; busy?: boolean }) {
  return (
    <Dialog title={title} onClose={onClose}>
      <div className="space-y-4">{children}</div>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button variant="danger" busy={busy} onClick={onConfirm}>{action}</Button>
        <Button variant="quiet" onClick={onClose}>Go back</Button>
      </div>
    </Dialog>
  );
}

const ToastContext = createContext<(text: string, bad?: boolean) => void>(() => {});
export const useToast = () => useContext(ToastContext);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ text: string; bad?: boolean; key: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const show = useCallback((text: string, bad?: boolean) => setToast({ text, bad, key: Date.now() }), []);
  useEffect(() => {
    if (!toast) return;
    // The popover API lifts the message above an open dialog.
    ref.current?.hidePopover?.();
    ref.current?.showPopover?.();
    const timer = setTimeout(() => setToast(null), toast.bad ? 8000 : 4500);
    return () => clearTimeout(timer);
  }, [toast]);
  return (
    <ToastContext value={show}>
      {children}
      <div aria-live="polite" className="contents">
        {toast && (
          <div ref={ref} popover="manual" key={toast.key} className="fixed inset-auto bottom-5 left-1/2 m-0 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-lg bg-night-deep px-5 py-3.5 font-medium text-white shadow-xl ring-1 ring-white/20">
            <span className="flex items-start gap-2.5">{toast.bad ? <AlertCircle className="mt-1 size-4 shrink-0 text-gold" aria-hidden /> : <CheckCircle2 className="mt-1 size-4 shrink-0 text-gold" aria-hidden />}{toast.text}</span>
          </div>
        )}
      </div>
    </ToastContext>
  );
}
