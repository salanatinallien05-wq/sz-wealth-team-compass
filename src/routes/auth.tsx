import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { workspaceHead } from "@/lib/route-head";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>) => ({ redirect: typeof search["redirect"] === "string" ? search["redirect"] : "/dashboard" }),
  head: () => workspaceHead("Sign in", "Sign in securely to the SZ Wealth Solutions 2027 Business Command Center."),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { redirect } = Route.useSearch();
  const [pending, setPending] = useState<string | null>(null);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: redirect.startsWith("/") ? redirect : "/dashboard", replace: true });
    });
  }, [navigate, redirect]);

  async function signIn(provider: "google" | "lovable") {
    setPending(provider);
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
    if (result.error) toast.error(result.error.message);
    setPending(null);
  }

  return <main className="auth-page"><section className="auth-brand"><img src="/brand-logo.webp" alt="SZ Wealth Solutions Consulting Co." /><div className="eyebrow">2027 Business Command Center</div><h1>Your team, clients and operations in one place.</h1><p>A shared workspace with clear ownership, private financial boundaries and reporting built into the workday.</p><div className="auth-points"><span><ShieldCheck />Owner-only payroll and pay rates</span><span><ShieldCheck />Role-based team schedules</span><span><ShieldCheck />Private shifts and direct messages</span></div></section><section className="auth-card"><div className="auth-card-icon"><ShieldCheck /></div><h2>Welcome back</h2><p>Use your team sign-in to open the Command Center.</p><Button size="lg" className="auth-button" disabled={pending !== null} onClick={() => signIn("google")}>Continue with Google<ArrowRight /></Button><Button size="lg" variant="outline" className="auth-button" disabled={pending !== null} onClick={() => signIn("lovable")}>Sign in with Lovable<ArrowRight /></Button><small>Access is matched to the email on your team profile. The owner can add missing emails later.</small><Button variant="link" onClick={() => navigate({ to: "/" })}>Back to home</Button></section></main>;
}
