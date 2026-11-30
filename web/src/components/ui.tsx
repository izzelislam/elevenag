import { Button as BaseButton } from "@base-ui/react/button";
import { Field } from "@base-ui/react/field";
import { Input as BaseInput } from "@base-ui/react/input";
import { Select as BaseSelect } from "@base-ui/react/select";
import { Dialog } from "@base-ui/react/dialog";
import { AlertDialog } from "@base-ui/react/alert-dialog";
import { Switch as BaseSwitch } from "@base-ui/react/switch";
import { Slider as BaseSlider } from "@base-ui/react/slider";
import { Meter } from "@base-ui/react/meter";
import { LuCheck, LuChevronDown, LuInbox } from "react-icons/lu";
import type { ComponentProps, ReactNode } from "react";

const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(" ");

/* ---------- Button ---------- */
type Variant = "primary" | "secondary" | "danger" | "ghost";
const variants: Record<Variant, string> = {
  primary: "bg-gradient-to-b from-brand-500 to-brand-600 text-white shadow-sm shadow-brand-600/30 hover:from-brand-600 hover:to-brand-700 data-[disabled]:opacity-50",
  secondary: "bg-white text-slate-700 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50 hover:ring-slate-300 data-[disabled]:text-slate-400",
  danger: "bg-gradient-to-b from-red-500 to-red-600 text-white shadow-sm shadow-red-600/30 hover:from-red-600 hover:to-red-700 data-[disabled]:opacity-50",
  ghost: "text-slate-600 hover:bg-slate-100 data-[disabled]:text-slate-400",
};
export function Button({ variant = "primary", size = "md", className, loading, children, disabled, ...p }:
  ComponentProps<typeof BaseButton> & { variant?: Variant; size?: "sm" | "md"; loading?: boolean }) {
  return (
    <BaseButton
      {...p}
      disabled={disabled || loading}
      focusableWhenDisabled
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all outline-none active:scale-[.98]",
        "focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-1 data-[disabled]:cursor-not-allowed",
        size === "sm" ? "px-2.5 py-1.5 text-xs" : "px-4 py-2.5 text-sm",
        variants[variant], className as string,
      )}
    >
      {loading && <Spinner />}
      {children}
    </BaseButton>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cx("inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent", className)} />;
}

/* ---------- Field ---------- */
const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm shadow-sm placeholder:text-slate-400 outline-none transition " +
  "hover:border-slate-300 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 data-[invalid]:border-red-500";

export function TextField({ label, hint, error, multiline, className, ...p }:
  { label: string; hint?: ReactNode; error?: string; multiline?: boolean } & Omit<ComponentProps<"input">, "ref">) {
  return (
    <Field.Root invalid={!!error} className={cx("flex flex-col gap-1.5", className)}>
      <Field.Label className="text-sm font-medium text-slate-700">{label}</Field.Label>
      {multiline ? (
        <Field.Control render={<textarea {...(p as ComponentProps<"textarea">)} className={cx(inputCls, "min-h-32 resize-y")} />} />
      ) : (
        <Field.Control render={<BaseInput {...p} className={inputCls} />} />
      )}
      {hint && <Field.Description className="text-xs text-slate-500">{hint}</Field.Description>}
      {error && <Field.Error match className="text-xs text-red-600">{error}</Field.Error>}
    </Field.Root>
  );
}

/* ---------- Select ---------- */
export interface Option { value: string; label: string }
export function Select({ label, value, onValueChange, options, className }:
  { label?: string; value: string; onValueChange: (v: string) => void; options: Option[]; className?: string }) {
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      {label && <span className="text-sm font-medium text-slate-700">{label}</span>}
      <BaseSelect.Root value={value} onValueChange={(v) => onValueChange(v as string)} items={options}>
        <BaseSelect.Trigger className={cx(inputCls, "flex items-center justify-between gap-2 text-left")}>
          <BaseSelect.Value />
          <BaseSelect.Icon className="text-slate-400"><LuChevronDown /></BaseSelect.Icon>
        </BaseSelect.Trigger>
        <BaseSelect.Portal>
          <BaseSelect.Positioner sideOffset={4} className="z-50 outline-none">
            <BaseSelect.Popup className="max-h-72 min-w-[var(--anchor-width)] overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl shadow-slate-900/10 outline-none">
              <BaseSelect.List>
                {options.map((o) => (
                  <BaseSelect.Item key={o.value} value={o.value}
                    className="flex cursor-default items-center gap-2 rounded-lg px-3 py-2 text-sm outline-none data-[highlighted]:bg-brand-50 data-[highlighted]:text-brand-700">
                    <BaseSelect.ItemIndicator className="w-3 text-xs"><LuCheck /></BaseSelect.ItemIndicator>
                    <BaseSelect.ItemText>{o.label}</BaseSelect.ItemText>
                  </BaseSelect.Item>
                ))}
              </BaseSelect.List>
            </BaseSelect.Popup>
          </BaseSelect.Positioner>
        </BaseSelect.Portal>
      </BaseSelect.Root>
    </div>
  );
}

/* ---------- Switch & Slider & Meter ---------- */
export function Switch({ label, checked, onCheckedChange }: { label: string; checked: boolean; onCheckedChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm text-slate-700">
      <BaseSwitch.Root checked={checked} onCheckedChange={onCheckedChange}
        className="relative h-6 w-11 rounded-full bg-slate-300 outline-none transition-colors data-[checked]:bg-brand-500 focus-visible:ring-2 focus-visible:ring-brand-500">
        <BaseSwitch.Thumb className="block size-5 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[checked]:translate-x-[22px]" />
      </BaseSwitch.Root>
      {label}
    </label>
  );
}

export function Slider({ label, value, onValueChange }: { label: string; value: number; onValueChange: (v: number) => void }) {
  return (
    <BaseSlider.Root value={value} onValueChange={(v) => onValueChange(v as number)} min={0} max={1} step={0.05} className="flex flex-col gap-2">
      <div className="flex justify-between text-sm"><span className="font-medium text-slate-700">{label}</span><span className="tabular-nums text-slate-500">{value.toFixed(2)}</span></div>
      <BaseSlider.Control className="flex h-5 items-center">
        <BaseSlider.Track className="h-1.5 w-full rounded-full bg-slate-200">
          <BaseSlider.Indicator className="rounded-full bg-brand-500" />
          <BaseSlider.Thumb className="size-4 rounded-full border border-brand-500 bg-white shadow outline-none focus-visible:ring-2 focus-visible:ring-brand-500" />
        </BaseSlider.Track>
      </BaseSlider.Control>
    </BaseSlider.Root>
  );
}

export function CreditMeter({ used, limit }: { used: number | null; limit: number | null }) {
  if (used == null || !limit) return <p className="text-xs text-slate-400">Credit belum dicek</p>;
  const pct = Math.min(100, (used / limit) * 100);
  return (
    <Meter.Root value={used} max={limit} className="space-y-1">
      <div className="flex justify-between text-xs text-slate-500">
        <span>{(limit - used).toLocaleString("id-ID")} sisa</span>
        <span>{used.toLocaleString("id-ID")} / {limit.toLocaleString("id-ID")}</span>
      </div>
      <Meter.Track className="h-2 overflow-hidden rounded-full bg-slate-100">
        <Meter.Indicator className={cx("h-full rounded-full", pct > 90 ? "bg-gradient-to-r from-red-400 to-red-500" : pct > 70 ? "bg-gradient-to-r from-amber-400 to-amber-500" : "bg-gradient-to-r from-emerald-400 to-emerald-500")} />
      </Meter.Track>
    </Meter.Root>
  );
}

/* ---------- Dialog ---------- */
export function Modal({ open, onOpenChange, title, description, children, wide }:
  { open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: string; children: ReactNode; wide?: boolean }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm transition-opacity data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Dialog.Popup className={cx(
          "fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-auto rounded-2xl bg-white p-6 shadow-2xl outline-none",
          "transition-all data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0",
          wide ? "max-w-2xl" : "max-w-md")}>
          <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
          {description && <Dialog.Description className="mt-1 text-sm text-slate-500">{description}</Dialog.Description>}
          <div className="mt-4">{children}</div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Confirm({ open, onOpenChange, title, description, confirmLabel = "Hapus", onConfirm }:
  { open: boolean; onOpenChange: (o: boolean) => void; title: string; description: string; confirmLabel?: string; onConfirm: () => void | Promise<void> }) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm" />
        <AlertDialog.Popup className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 shadow-2xl outline-none">
          <AlertDialog.Title className="text-lg font-semibold">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-1 text-sm text-slate-500">{description}</AlertDialog.Description>
          <div className="mt-5 flex justify-end gap-2">
            <AlertDialog.Close render={<Button variant="secondary" />}>Batal</AlertDialog.Close>
            <Button variant="danger" onClick={async () => { await onConfirm(); onOpenChange(false); }}>{confirmLabel}</Button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

/* ---------- misc ---------- */
const tones: Record<string, string> = {
  ok: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  warn: "bg-amber-50 text-amber-700 ring-amber-600/20",
  err: "bg-red-50 text-red-700 ring-red-600/20",
  info: "bg-sky-50 text-sky-700 ring-sky-600/20",
  mute: "bg-slate-100 text-slate-600 ring-slate-500/20",
};
export function Badge({ tone = "mute", children }: { tone?: keyof typeof tones; children: ReactNode }) {
  const dot: Record<string, string> = { ok: "bg-emerald-500", warn: "bg-amber-500", err: "bg-red-500", info: "bg-sky-500", mute: "bg-slate-400" };
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset", tones[tone])}>
      <span className={cx("size-1.5 rounded-full", dot[tone], tone === "info" && "animate-pulse")} />{children}
    </span>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx("rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,.04),0_4px_16px_-8px_rgba(15,23,42,.08)]", className)}>{children}</div>;
}

export function PageHeader({ title, desc, actions }: { title: string; desc?: string; actions?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4 animate-fade-up">
      <div><h1 className="text-2xl font-bold tracking-tight">{title}</h1>{desc && <p className="mt-1 text-sm text-slate-500">{desc}</p>}</div>
      {actions}
    </div>
  );
}

export function Empty({ children, icon }: { children: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-white/60 p-12 text-center text-sm text-slate-500 animate-fade-up">
      <span className="grid size-12 place-items-center rounded-2xl bg-slate-100 text-2xl text-slate-400">{icon ?? <LuInbox />}</span>
      <div>{children}</div>
    </div>
  );
}

export function Loading() {
  return <div className="grid place-items-center p-16 text-brand-500"><Spinner className="size-6" /></div>;
}

export const fmtDate = (s: string | null) =>
  s ? new Date(s.endsWith("Z") || s.includes("+") ? s : s + "Z").toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : "—";

export const statusTone = (s: string): keyof typeof tones =>
  ({ done: "ok", usable: "ok", ok: "ok", queued: "mute", running: "info", failed: "err", expired: "err", flagged: "err", exhausted: "warn", unknown: "mute" } as const)[s as "done"] ?? "mute";
