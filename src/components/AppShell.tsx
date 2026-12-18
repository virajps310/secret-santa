import Link from "next/link";
import { logoutAction } from "@/app/actions/auth";
import { requireUser } from "@/lib/auth";
import { NavLinks, type NavItem } from "@/components/NavLinks";

const PARTICIPANT_NAV: NavItem[] = [
  { href: "/", label: "Home", icon: "🏠" },
  { href: "/wheel", label: "Spin", icon: "🎡" },
  { href: "/wishlist", label: "Wishlist", icon: "🎁" },
  { href: "/board", label: "Board", icon: "📣" },
];

const ADMIN_NAV: NavItem[] = [
  { href: "/", label: "Home", icon: "🏠" },
  { href: "/board", label: "Board", icon: "📣" },
  { href: "/admin", label: "Admin", icon: "🛠️" },
];

/** Auth gate + chrome (top bar, nav) shared by every signed-in page. */
export async function AppShell({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="shell">
      <header className="topbar">
        <Link href="/" className="brand display">
          <span className="brand-mark" aria-hidden="true">
            🎅
          </span>
          Secret Santa
        </Link>
        <div className="topbar-user">
          <Link href="/change-password" title="Change password">
            {user.name}
          </Link>
          <form action={logoutAction}>
            <button className="btn sm">Sign out</button>
          </form>
        </div>
      </header>
      <NavLinks items={user.is_admin ? ADMIN_NAV : PARTICIPANT_NAV} />
      <main className="stack">{children}</main>
    </div>
  );
}
