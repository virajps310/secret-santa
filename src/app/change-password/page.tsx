import Link from "next/link";
import { ChangePasswordForm } from "@/components/AuthForms";
import { requireUser } from "@/lib/auth";

export default async function ChangePasswordPage() {
  const user = await requireUser({ allowMustChange: true });

  return (
    <div className="auth">
      <div className="card auth-card stack">
        <h1 className="display" style={{ fontSize: "1.8rem", textAlign: "center" }}>
          {user.must_change ? "Welcome! 🎄" : "Change password"}
        </h1>
        <ChangePasswordForm forced={user.must_change} />
        {!user.must_change && (
          <Link href="/" className="muted small" style={{ textAlign: "center" }}>
            ← Back home
          </Link>
        )}
      </div>
    </div>
  );
}
