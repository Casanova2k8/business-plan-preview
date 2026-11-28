import Link from "next/link";
import { signOut } from "@/app/actions";
import type { User } from "@/lib/db";
import { Logo } from "./Logo";

/** The bar across the top of every signed-in page. */
export function AppHeader({ user }: { user: User }) {
  const name = user.name ?? user.email;
  return (
    <header className="border-b border-rule bg-surface print:hidden">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-6 px-4">
        <Link href="/" aria-label="Business Plan Creator: your documents"><Logo /></Link>
        <nav className="hidden text-sm sm:block">
          <Link href="/" className="font-medium text-muted hover:text-fg">Documents</Link>
        </nav>
        <form action={signOut} className="ml-auto flex items-center gap-3 text-sm">
          <span className="hidden items-center gap-2 sm:flex">
            <span aria-hidden className="grid h-7 w-7 place-items-center rounded-full bg-sage text-xs font-semibold text-ink">
              {name.slice(0, 1).toUpperCase()}
            </span>
            <span className="max-w-[12rem] truncate text-muted" title={user.email}>{name}</span>
          </span>
          <button type="submit" className="btn btn-ghost">Sign out</button>
        </form>
      </div>
    </header>
  );
}
