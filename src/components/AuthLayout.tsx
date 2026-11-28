import { Logo } from "./Logo";

/** The two-panel frame for the sign-in and sign-up screens. */
export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="grid flex-1 lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-ink p-12 text-paper lg:flex">
        <Logo inverted />
        <div className="max-w-md">
          <h2 className="font-serif text-4xl leading-tight">Write a business plan you can stand behind.</h2>
          <p className="mt-4 text-paper/70">
            An AI assistant asks the right questions, picks the right template and drafts your plan as you talk.
            You review and finish it.
          </p>
        </div>
        <p className="text-sm text-paper/50">Every plan is a draft until you&apos;ve reviewed it.</p>
      </section>
      <section className="flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-2 text-sm text-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </section>
    </main>
  );
}
