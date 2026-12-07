"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [organization, setOrganization] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const path = mode === "login" ? "/api/v1/auth/login" : "/api/v1/auth/register";
      const res = await fetch(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password, name, organization }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(body.error ?? res.statusText);
        return;
      }
      router.replace("/");
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-void text-frost flex items-center justify-center px-4">
      <div className="w-full max-w-[420px] border border-line">
        <div className="h-1 bg-volcanic" />
        <form onSubmit={submit} className="px-6 py-6">
          <div className="text-[11px] uppercase tracking-[0.08em] text-smoke">Cinder</div>
          <h1 className="mt-2 text-[22px] font-light">
            {mode === "login" ? "Sign in" : "Create organization"}
          </h1>
          <p className="mt-2 text-[13px] text-smoke">
            {mode === "login"
              ? "Session cookie. Organization comes from membership."
              : "Creates an organization and makes you the owner."}
          </p>
          <div className="mt-6 flex flex-col gap-3">
            {mode === "register" ? (
              <>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="h-10 px-3 bg-void border border-line text-[13px] outline-none focus:border-frost"
                />
                <input
                  value={organization}
                  onChange={(e) => setOrganization(e.target.value)}
                  placeholder="Organization"
                  className="h-10 px-3 bg-void border border-line text-[13px] outline-none focus:border-frost"
                />
              </>
            ) : null}
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              type="email"
              autoComplete="username"
              className="h-10 px-3 bg-void border border-line text-[13px] outline-none focus:border-frost"
            />
            <input
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              type="password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              className="h-10 px-3 bg-void border border-line text-[13px] outline-none focus:border-frost"
            />
            {error ? <div className="text-[13px] text-volcanic">{error}</div> : null}
            <button
              type="submit"
              disabled={busy}
              className="h-10 bg-volcanic text-void text-[12px] uppercase tracking-[0.06em] disabled:opacity-40"
            >
              {mode === "login" ? "Enter" : "Create"}
            </button>
            <button
              type="button"
              onClick={() => setMode(mode === "login" ? "register" : "login")}
              className="text-[12px] text-smoke text-left"
            >
              {mode === "login" ? "Create an organization" : "Already have an account"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
