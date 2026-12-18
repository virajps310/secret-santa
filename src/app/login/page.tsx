import { redirect } from "next/navigation";
import { LoginForm } from "@/components/AuthForms";
import { getCurrentUser } from "@/lib/auth";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(user.must_change ? "/change-password" : "/");

  return (
    <div className="auth">
      <div className="card auth-card stack">
        <div className="brand display">
          <span className="brand-mark" aria-hidden="true">
            🎅
          </span>
          Secret Santa
        </div>
        <p className="muted small" style={{ textAlign: "center" }}>
          Sign in with the username and password your admin shared with you.
        </p>
        <LoginForm />
      </div>
    </div>
  );
}
