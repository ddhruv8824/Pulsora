import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { LoginForm } from "@/components/LoginForm";
import { requiredPassword } from "@/lib/access";

export const dynamic = "force-dynamic";

export const metadata = { title: "Pulsora — Demo access" };

export default function LoginPage() {
  // Stays a normal page (no redirect) because Render uses it as the health check.
  if (!requiredPassword()) {
    return (
      <main className="grid min-h-screen place-items-center px-4">
        <div className="w-full max-w-sm">
          <Logo />
          <div className="panel mt-6 p-6">
            <h1 className="text-xl font-semibold tracking-tight">No password needed</h1>
            <p className="mt-1 mb-4 text-sm muted">Pulsora is open. Go ahead and look around.</p>
            <Link href="/" className="btn btn-primary">Open Pulsora →</Link>
          </div>
        </div>
      </main>
    );
  }
  return (
    <main className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-sm">
        <Logo />
        <div className="panel mt-6 p-6">
          <div className="label">Private demo</div>
          <h1 className="mt-1 text-xl font-semibold tracking-tight">Enter the demo password</h1>
          <p className="mt-1 text-sm muted">Pulsora is in private preview. Ask the founder for access.</p>
          <Suspense>
            <LoginForm />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
