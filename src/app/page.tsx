import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { Countdown } from "@/components/Countdown";
import { LocalDateTime } from "@/components/LocalDateTime";
import { PurchasedToggle } from "@/components/PurchasedToggle";
import { requireUser } from "@/lib/auth";
import {
  getEventSettings,
  getGiftProof,
  getGifteeFor,
  getWishlist,
  isGiftPurchasedFor,
  listNotices,
} from "@/lib/queries";
import { resolveWishlistLink } from "@/lib/wishlist-link";

const HOME_NOTICE_COUNT = 3;

export default async function HomePage() {
  const user = await requireUser();
  const [settings, notices, giftee] = await Promise.all([
    getEventSettings(),
    listNotices(HOME_NOTICE_COUNT),
    user.is_admin ? Promise.resolve(null) : getGifteeFor(user),
  ]);
  const [wishlist, proof, isMyGiftBought] = await Promise.all([
    giftee ? getWishlist(giftee.id) : Promise.resolve([]),
    giftee && user.purchased ? getGiftProof(user.id) : Promise.resolve(null),
    user.is_admin ? Promise.resolve(false) : isGiftPurchasedFor(user.id),
  ]);

  return (
    <AppShell>
      <section className="card hero">
        <p className="eyebrow">Hello, {user.name} 👋</p>
        <h1 className="display" style={{ fontSize: "2rem", marginTop: 6 }}>
          Gift reveal in
        </h1>
        <Countdown eventAt={settings.eventAt} />
        <div className="row muted small">
          <span>📍 {settings.venue || "Venue to be announced"}</span>
          {settings.eventAt && (
            <span>
              🗓️ <LocalDateTime iso={settings.eventAt} />
            </span>
          )}
        </div>
      </section>

      {isMyGiftBought && (
        <section className="card gift-ready" aria-live="polite">
          <p className="gift-ready-icon" aria-hidden="true">
            🎁
          </p>
          <h2>Your gift is ready!</h2>
          <p className="muted small">
            Your Secret Santa has bought your gift. Not long to wait now. See you at the reveal! 🎄
          </p>
        </section>
      )}

      {!user.is_admin && (
        <section className="card">
          <h2>🎅 Your Secret Santa pick</h2>
          {giftee ? (
            <div className="stack">
              <div>
                <p className="big-name">{giftee.name}</p>
                <p className="muted small">Shhh, keep it a secret until the reveal.</p>
              </div>
              <div>
                <p className="eyebrow" style={{ marginBottom: 8 }}>
                  Their wishlist
                </p>
                {wishlist.length ? (
                  <ul className="list">
                    {wishlist.map((w, i) => {
                      const link = resolveWishlistLink(w);
                      const isDirect = link.kind === "link";
                      return (
                        <li key={i}>
                          <span>{w}</span>
                          <a
                            className="amazon-link"
                            href={link.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={isDirect ? `Open link for "${w}"` : `Search "${w}" on Amazon`}
                          >
                            {isDirect ? "🔗 Open link" : "🔎 Search on Amazon"}
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="muted small">
                    They haven&apos;t added a wishlist yet. Check back soon.
                  </p>
                )}
              </div>
              <PurchasedToggle
                key={`${giftee.id}-${user.purchased}-${proof?.capturedAt ?? ""}`}
                userId={user.id}
                initial={user.purchased}
                proof={proof && { hasPhoto: proof.hasPhoto, capturedAt: proof.capturedAt }}
              />
            </div>
          ) : (
            <div className="stack">
              <p className="muted">You haven&apos;t picked your person yet.</p>
              <div>
                <Link href="/wheel" className="btn primary">
                  🎡 Spin the wheel
                </Link>
              </div>
            </div>
          )}
        </section>
      )}

      <div className="grid-2">
        <section className="card">
          <h2>📣 Latest news</h2>
          {notices.length ? (
            <div className="stack" style={{ gap: 10 }}>
              {notices.map((n) => (
                <article className="notice" key={n.id}>
                  <h3>{n.title}</h3>
                  {n.body && <p className="body">{n.body}</p>}
                </article>
              ))}
              <Link href="/board" className="muted small">
                View all →
              </Link>
            </div>
          ) : (
            <p className="muted small">No news yet.</p>
          )}
        </section>

        <section className="card">
          <h2>🚫 Banned gift items</h2>
          {settings.bannedItems.length ? (
            <ul className="list banned">
              {settings.bannedItems.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          ) : (
            <p className="muted small">No restrictions announced yet. The admin will update this.</p>
          )}
        </section>
      </div>
    </AppShell>
  );
}
