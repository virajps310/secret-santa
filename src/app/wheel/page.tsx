import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { Wheel } from "@/components/Wheel";
import { requireUser } from "@/lib/auth";
import { getGifteeFor, listParticipants } from "@/lib/queries";

export default async function WheelPage() {
  const user = await requireUser();
  if (user.is_admin) redirect("/admin");

  const [participants, giftee] = await Promise.all([listParticipants(), getGifteeFor(user)]);
  // Everyone except the user is on the wheel, so the layout never reveals who is already taken.
  const names = participants.filter((p) => p.id !== user.id).map((p) => p.name);

  return (
    <AppShell>
      <section className="card">
        <h1 className="display" style={{ fontSize: "1.8rem", marginBottom: 6 }}>
          Spin for your person
        </h1>
        <p className="muted small" style={{ marginBottom: 18 }}>
          You get one spin. Everyone is picked exactly once, and you can never draw yourself.
        </p>
        <Wheel names={names} alreadyPicked={giftee?.name ?? null} />
      </section>
    </AppShell>
  );
}
