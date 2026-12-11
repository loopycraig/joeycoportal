"use client";

// Large controls for Host screens: big type and big tap targets (Hosts are older adults).

import { useId } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const control =
  "w-full rounded-lg border-2 border-input bg-background px-4 text-lg shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30";

export function BigField({
  label,
  error,
  className,
  children,
}: {
  label: string;
  error?: string;
  className?: string;
  children: (id: string, describedBy: string | undefined) => React.ReactNode;
}) {
  const id = useId();
  const errId = error ? `${id}-err` : undefined;
  return (
    <div className={cn("space-y-2", className)}>
      <label htmlFor={id} className="block text-lg font-medium">
        {label}
      </label>
      {children(id, errId)}
      {error && (
        <p id={errId} className="text-base text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function BigInput(props: React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  const { invalid, className, ...rest } = props;
  return <input {...rest} aria-invalid={invalid || undefined} className={cn(control, "h-14", invalid && "border-destructive", className)} />;
}

export function BigTextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }) {
  const { invalid, className, ...rest } = props;
  return (
    <textarea {...rest} rows={4} aria-invalid={invalid || undefined} className={cn(control, "min-h-32 resize-y py-3", invalid && "border-destructive", className)} />
  );
}

export function BigButton({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className="inline-flex h-14 items-center justify-center rounded-lg bg-highlight px-8 text-lg font-semibold text-highlight-foreground shadow hover:bg-highlight/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60"
    >
      {children}
    </button>
  );
}

/** Large tappable rows: checkboxes when multiple, radio buttons otherwise. */
export function ChoiceList({
  legend,
  options,
  labels,
  value,
  onChange,
  multiple = true,
  error,
}: {
  legend: string;
  options: string[];
  labels?: Record<string, string>;
  value: string[];
  onChange: (next: string[]) => void;
  multiple?: boolean;
  error?: string;
}) {
  const name = useId();
  const toggle = (v: string) => {
    if (!multiple) return onChange([v]);
    onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  };
  return (
    <fieldset className="space-y-3" aria-invalid={Boolean(error) || undefined}>
      <legend className="mb-3 text-lg text-muted-foreground">{legend}</legend>
      {options.map((o) => {
        const on = value.includes(o);
        return (
          <label
            key={o}
            className={cn(
              "flex min-h-16 cursor-pointer items-center gap-4 rounded-lg border-2 px-4 py-3 text-lg transition-colors",
              "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
              on ? "border-foreground bg-accent" : "border-input hover:border-foreground/40",
            )}
          >
            <input
              type={multiple ? "checkbox" : "radio"}
              name={name}
              value={o}
              checked={on}
              onChange={() => toggle(o)}
              className="sr-only"
            />
            <span
              aria-hidden
              className={cn(
                "grid size-7 shrink-0 place-items-center border-2",
                multiple ? "rounded-md" : "rounded-full",
                on ? "border-foreground bg-foreground text-background" : "border-muted-foreground/60",
              )}
            >
              {on && (multiple ? <Check className="size-5" /> : <span className="size-2.5 rounded-full bg-background" />)}
            </span>
            <span>{labels?.[o] ?? o}</span>
          </label>
        );
      })}
      {error && <p className="text-base text-destructive">{error}</p>}
    </fieldset>
  );
}

