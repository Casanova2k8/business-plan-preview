"use client";

import { useLayoutEffect, useRef, type ComponentProps } from "react";
import type { Blank, Field, FormSection } from "@/lib/fields";
import type { Values } from "@/lib/types";

/** DOM id of the input for a blank, so the preview can jump to it. */
export const inputId = (blankKey: string) => `blank-${blankKey}`;

/** A textarea that grows with its content, starting at `minRows`. */
function AutoTextarea({ minRows, ...props }: ComponentProps<"textarea"> & { minRows: number }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [props.value]);
  return <textarea ref={ref} rows={minRows} {...props} />;
}

function BlankInput({ blank, label, multiline, value, onChange }: {
  blank: Blank;
  label: string;
  multiline: boolean;
  value: string;
  onChange: (key: string, value: string) => void;
}) {
  return (
    <AutoTextarea
      id={inputId(blank.key)}
      aria-label={label}
      minRows={multiline ? 3 : 1}
      placeholder={blank.hint}
      value={value}
      onChange={(e) => onChange(blank.key, e.target.value)}
      className="input"
    />
  );
}

function FieldRow({ field, values, onChange }: { field: Field; values: Values; onChange: (key: string, value: string) => void }) {
  const single = field.blanks.length === 1;
  return (
    <div className="space-y-1.5">
      {single ? (
        <label htmlFor={inputId(field.blanks[0].key)} className="block text-sm font-medium">{field.label}</label>
      ) : (
        <p className="text-sm font-medium">{field.label}</p>
      )}
      {field.template && <p className="text-xs text-muted">{field.template}</p>}
      {single ? (
        <BlankInput blank={field.blanks[0]} label={field.label} multiline={field.multiline} value={values[field.blanks[0].key] ?? ""} onChange={onChange} />
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {field.blanks.map((blank, n) => (
            <BlankInput
              key={blank.key}
              blank={blank}
              label={`${field.label}: ${blank.hint || `blank ${n + 1}`}`}
              multiline={false}
              value={values[blank.key] ?? ""}
              onChange={onChange}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/** One input per blank, grouped by template section. */
export function PlanForm({ sections, values, onChange }: {
  sections: FormSection[];
  values: Values;
  onChange: (key: string, value: string) => void;
}) {
  return (
    <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
      {sections.map((section) => {
        const keys = section.fields.flatMap((f) => f.blanks.map((b) => b.key));
        const done = keys.filter((k) => values[k]?.trim()).length;
        let context: string | undefined;
        return (
          <section key={section.id} aria-labelledby={`form-${section.id}`} className="card space-y-4">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id={`form-${section.id}`} className="text-base font-semibold">
                {section.title}
                {section.condition && <span className="ml-2 text-sm font-normal italic text-muted">({section.condition})</span>}
              </h2>
              <span className="shrink-0 text-xs tabular-nums text-muted" aria-label={`${done} of ${keys.length} filled`}>
                {done}/{keys.length}
              </span>
            </div>
            {section.fields.map((field) => {
              const heading = field.context !== context ? field.context : undefined;
              context = field.context;
              return (
                <div key={field.key}>
                  {heading && <h3 className="mb-2 mt-2 text-xs font-semibold uppercase tracking-wide text-accent">{heading}</h3>}
                  <FieldRow field={field} values={values} onChange={onChange} />
                </div>
              );
            })}
          </section>
        );
      })}
    </form>
  );
}
