import { AppShell } from "@/components/AppShell";
import { LocalDateTime } from "@/components/LocalDateTime";
import { requireUser } from "@/lib/auth";
import { listNotices } from "@/lib/queries";

export default async function BoardPage() {
  await requireUser();
  const notices = await listNotices();

  return (
    <AppShell>
      <section className="card">
        <h1 className="display" style={{ fontSize: "1.8rem", marginBottom: 14 }}>
          Notice board
        </h1>
        {notices.length ? (
          <div className="stack" style={{ gap: 12 }}>
            {notices.map((n) => (
              <article className="notice" key={n.id}>
                <h3>{n.title}</h3>
                {n.body && <p className="body">{n.body}</p>}
                <p className="muted small" style={{ marginTop: 6 }}>
                  <LocalDateTime iso={new Date(n.created_at).toISOString()} />
                </p>
              </article>
            ))}
          </div>
        ) : (
          <p className="muted">Nothing posted yet. 🎄</p>
        )}
      </section>
    </AppShell>
  );
}
