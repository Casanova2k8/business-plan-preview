/** The product mark and name. */
export function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 font-semibold tracking-tight">
      <span aria-hidden className="grid h-8 w-8 place-items-center rounded-lg bg-volt text-sm font-bold text-ink">BP</span>
      <span className={inverted ? "text-paper" : ""}>Business Plan Creator</span>
    </span>
  );
}
