import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { AdminAssign } from "@/components/admin/AdminAssign";
import { AdminDrawControls, AdminPairActions } from "@/components/admin/AdminDrawControls";
import { AdminNotices } from "@/components/admin/AdminNotices";
import { AdminSettings } from "@/components/admin/AdminSettings";
import { AdminUsers, type UserRow } from "@/components/admin/AdminUsers";
import { requireAdmin, requireSuperAdmin } from "@/lib/auth";
import { mapsUrl } from "@/lib/gift-proof";
import type { GiftProofSummary } from "@/lib/queries";
import {
  getAllWishlists,
  getEventSettings,
  hasRevealed,
  listGiftProofs,
  listNotices,
  listParticipants,
} from "@/lib/queries";

type TabKey = "pairings" | "users" | "wishlists" | "notices" | "event";

const ADMIN_TABS: { key: TabKey; label: string }[] = [
  { key: "users", label: "Participants" },
  { key: "wishlists", label: "Wishlists" },
  { key: "notices", label: "Notices" },
  { key: "event", label: "Event & rules" },
];

// Pairings exist only for the superadmin. Regular admins never get this tab.
const SUPERADMIN_TABS: { key: TabKey; label: string }[] = [
  { key: "pairings", label: "Pairings" },
  ...ADMIN_TABS,
];

function parseTab(raw: string | string[] | undefined, tabs: { key: TabKey }[]): TabKey {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return tabs.find((t) => t.key === value)?.key ?? tabs[0].key;
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const user = await requireAdmin();
  const tabs = user.is_superadmin ? SUPERADMIN_TABS : ADMIN_TABS;
  const tab = parseTab((await searchParams).tab, tabs);

  return (
    <AppShell>
      <div className="row spread">
        <nav className="admin-tabs" aria-label="Admin sections">
          {tabs.map((t) => (
            <Link
              key={t.key}
              href={`/admin?tab=${t.key}`}
              className="admin-tab"
              aria-current={t.key === tab ? "page" : undefined}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        <span className="badge">{user.is_superadmin ? "Super Admin" : "Admin"}</span>
      </div>
      {tab === "pairings" && <PairingsTab />}
      {tab === "users" && <UsersTab canRevealPasswords={user.is_superadmin} />}
      {tab === "wishlists" && <WishlistsTab />}
      {tab === "notices" && <NoticesTab />}
      {tab === "event" && <EventTab />}
    </AppShell>
  );
}

async function PairingsTab() {
  await requireSuperAdmin(); // defence in depth: never render pairings for a plain admin
  const [participants, proofs] = await Promise.all([listParticipants(), listGiftProofs()]);
  const holderOf = new Map(
    participants.filter((p) => p.giftee_id).map((p) => [p.giftee_id as string, p]),
  );
  const drawn = participants.filter((p) => hasRevealed(p)).length;
  const bought = participants.filter((p) => p.giftee_id && p.purchased).length;

  return (
    <div className="stack">
      <div className="grid-2">
        <div className="stat">
          <p className="eyebrow">Spun</p>
          <p className="n">
            {drawn}/{participants.length}
          </p>
        </div>
        <div className="stat">
          <p className="eyebrow">Gifts purchased</p>
          <p className="n">
            {bought}/{participants.length}
          </p>
        </div>
      </div>

      <section className="card">
        <h2>🎡 Pairings (only you can see this)</h2>
        <p className="muted small" style={{ marginBottom: 10 }}>
          Pick who each person gifts to, or use the random tools. Choosing someone already drawn by
          another person swaps the two.
        </p>
        <AdminDrawControls />
        <div className="table-wrap" style={{ marginTop: 14 }}>
          <table>
            <thead>
              <tr>
                <th>Santa</th>
                <th>Gifting to</th>
                <th>Purchased</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {participants.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td>
                    <AdminAssign
                      giverId={p.id}
                      giverName={p.name}
                      currentGifteeId={p.giftee_id}
                      options={participants
                        .filter((o) => o.id !== p.id)
                        .map((o) => {
                          const holder = holderOf.get(o.id);
                          return {
                            id: o.id,
                            name: o.name,
                            takenBy: holder && holder.id !== p.id ? holder.name : null,
                          };
                        })}
                    />
                  </td>
                  <td>
                    {p.giftee_id && !hasRevealed(p) ? (
                      <span className="badge">🎡 Not spun yet</span>
                    ) : p.giftee_id ? (
                      <div className="stack" style={{ gap: 4 }}>
                        <span className={`badge ${p.purchased ? "ok" : "warn"}`}>
                          {p.purchased ? "✅ Bought" : "⏳ Pending"}
                        </span>
                        {p.purchased && <ProofLinks userId={p.id} proof={proofs[p.id]} />}
                      </div>
                    ) : (
                      <span className="muted">-</span>
                    )}
                  </td>
                  <td>
                    <AdminPairActions userId={p.id} hasPick={Boolean(p.giftee_id)} />
                  </td>
                </tr>
              ))}
              {participants.length === 0 && (
                <tr>
                  <td colSpan={4} className="muted">
                    Add participants first.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function ProofLinks({ userId, proof }: { userId: string; proof?: GiftProofSummary }) {
  if (!proof) return null;
  return (
    <span className="small row" style={{ gap: 10 }}>
      {proof.hasPhoto && (
        <a href={`/api/gift-proof/${userId}`} target="_blank" rel="noopener noreferrer">
          📷 Photo
        </a>
      )}
      {proof.lat !== null && proof.lng !== null && (
        <a
          href={mapsUrl(proof.lat, proof.lng)}
          target="_blank"
          rel="noopener noreferrer"
          title={proof.accuracyM !== null ? `Accurate to about ${Math.round(proof.accuracyM)} m` : undefined}
        >
          📍 Map
        </a>
      )}
    </span>
  );
}

async function UsersTab({ canRevealPasswords }: { canRevealPasswords: boolean }) {
  const participants = await listParticipants();
  const rows: UserRow[] = participants.map((p) => ({
    id: p.id,
    name: p.name,
    username: p.username,
    // Progress only: no recipient information leaves this function.
    gift: !hasRevealed(p) ? "not-spun" : p.purchased ? "bought" : "pending",
  }));
  return <AdminUsers users={rows} canRevealPasswords={canRevealPasswords} />;
}

async function WishlistsTab() {
  const [participants, wishlists] = await Promise.all([listParticipants(), getAllWishlists()]);
  return (
    <section className="card">
      <h2>🎁 Everyone&apos;s wishlists</h2>
      <div className="grid-2">
        {participants.map((p) => {
          const items = wishlists[p.id] ?? [];
          return (
            <div className="notice" key={p.id}>
              <h3>{p.name}</h3>
              {items.length ? (
                <ul className="list" style={{ marginTop: 8 }}>
                  {items.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              ) : (
                <p className="muted small">No items yet.</p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

async function NoticesTab() {
  return <AdminNotices notices={await listNotices()} />;
}

async function EventTab() {
  return <AdminSettings settings={await getEventSettings()} />;
}
