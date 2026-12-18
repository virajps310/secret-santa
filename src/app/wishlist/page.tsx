import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { WishlistEditor } from "@/components/WishlistEditor";
import { requireUser } from "@/lib/auth";
import { getEventSettings, getWishlist } from "@/lib/queries";
import { MAX_WISHLIST_ITEMS } from "@/lib/types";

export default async function WishlistPage() {
  const user = await requireUser();
  if (user.is_admin) redirect("/admin");

  const [items, settings] = await Promise.all([getWishlist(user.id), getEventSettings()]);

  return (
    <AppShell>
      <section className="card">
        <h1 className="display" style={{ fontSize: "1.8rem", marginBottom: 6 }}>
          My wishlist
        </h1>
        <p className="muted small" style={{ marginBottom: 18 }}>
          Up to {MAX_WISHLIST_ITEMS} ideas to help your Secret Santa. They can see this list.
        </p>
        <WishlistEditor initial={items} />
      </section>

      {settings.bannedItems.length > 0 && (
        <section className="card">
          <h2>🚫 Please avoid</h2>
          <ul className="list banned">
            {settings.bannedItems.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>
        </section>
      )}
    </AppShell>
  );
}
