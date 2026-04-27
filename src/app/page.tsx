"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, LockKeyhole, Sparkles } from "lucide-react";

import { InlineError } from "@/components/page-state";
import { apiRequest } from "@/lib/ui/api-client";

type AuthMode = "login" | "register";

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("register");
  const [name, setName] = useState("Shreyas M");
  const [email, setEmail] = useState("shreyas@example.com");
  const [password, setPassword] = useState("Password123");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await apiRequest<{ needsOrganization: boolean }>(
        mode === "register" ? "/api/v1/auth/register" : "/api/v1/auth/login",
        {
          method: "POST",
          body:
            mode === "register"
              ? { email, name, password }
              : { email, password },
        },
      );

      // Validate that the browser can read the authenticated session immediately
      // before navigating to protected routes.
      await apiRequest("/api/v1/auth/me", { cache: "no-store" });
      router.push(response.needsOrganization ? "/onboarding" : "/dashboard");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="dark-grid grid min-h-screen place-items-center px-4 py-10 text-slate-100">
      <div className="w-full max-w-5xl rounded-[2rem] border border-white/10 bg-slate-950/70 p-5 soft-border backdrop-blur-xl">
        <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
          <section className="rounded-[1.5rem] border border-white/10 bg-white/[0.035] p-7">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-teal-300 text-slate-950">
              <Sparkles size={20} />
            </div>
            <p className="mt-8 text-xs font-semibold uppercase tracking-[0.28em] text-teal-300">
              ProjectOS
            </p>
            <h1 className="mt-4 text-4xl font-semibold tracking-normal text-white">
              Multi-tenant project work, wired end to end.
            </h1>
            <p className="mt-4 text-sm leading-7 text-slate-400">
              Register, create your organization, invite members, create a project, and use the same backend tenant guard the API enforces.
            </p>
            <div className="mt-8 space-y-3 text-sm text-slate-300">
              {[
                "Secure HTTP-only session cookie",
                "Tenant resolved from membership, not browser input",
                "RBAC reflected in every command surface",
              ].map((item) => (
                <div key={item} className="flex items-center gap-3">
                  <LockKeyhole className="text-teal-300" size={16} />
                  {item}
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[1.5rem] border border-white/10 bg-slate-950/80 p-7">
            <div className="flex gap-2 rounded-2xl bg-white/[0.04] p-1">
              {(["register", "login"] as const).map((item) => (
                <button
                  key={item}
                  onClick={() => {
                    setMode(item);
                    setError(null);
                  }}
                  className={`h-11 flex-1 rounded-xl text-sm font-semibold transition-all ${
                    mode === item
                      ? "bg-white text-slate-950"
                      : "text-slate-400 hover:bg-white/[0.06] hover:text-white"
                  }`}
                >
                  {item === "register" ? "Create account" : "Sign in"}
                </button>
              ))}
            </div>

            <form onSubmit={submit} className="mt-7 space-y-4">
              {mode === "register" && (
                <label className="block">
                  <span className="text-sm font-medium text-slate-300">Name</span>
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className="mt-2 h-13 w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 text-sm text-white outline-none transition-all placeholder:text-slate-600 focus:border-teal-300/60"
                    required
                  />
                </label>
              )}

              <label className="block">
                <span className="text-sm font-medium text-slate-300">Email</span>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="mt-2 h-13 w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 text-sm text-white outline-none transition-all placeholder:text-slate-600 focus:border-teal-300/60"
                  required
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-300">Password</span>
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="mt-2 h-13 w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 text-sm text-white outline-none transition-all placeholder:text-slate-600 focus:border-teal-300/60"
                  required
                />
              </label>

              {error && <InlineError message={error} />}

              <button
                disabled={loading}
                className="inline-flex h-13 w-full items-center justify-center gap-2 rounded-2xl bg-teal-300 px-5 text-sm font-semibold text-slate-950 transition-all hover:bg-teal-200 disabled:cursor-wait disabled:opacity-70"
              >
                {loading ? "Working..." : mode === "register" ? "Continue to onboarding" : "Open workspace"}
                <ArrowRight size={16} />
              </button>
            </form>
          </section>
        </div>
      </div>
    </main>
  );
}
