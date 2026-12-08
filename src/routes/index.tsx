import { useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, BarChart3, CheckSquare, Clock3, ShieldCheck, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { workspaceHead } from "@/lib/route-head";

export const Route = createFileRoute("/")({
  head: () => workspaceHead("2027 Business Command Center", "SZ Wealth Solutions client delivery, team schedules, private payroll, operations and reporting in one shared Command Center."),
  component: Index,
});

function Index() {
  const navigate = useNavigate();
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);
  return <main className="landing-page">
    <header className="landing-header"><Link to="/" className="landing-logo"><img src="/brand-logo.webp" alt="SZ Wealth Solutions Consulting Co." /></Link><nav><span>Client delivery</span><span>Team operations</span><span>Private by role</span></nav><Button asChild><Link to="/auth" search={{ redirect: "/dashboard" }}>Team sign in<ArrowRight /></Link></Button></header>
    <section className="landing-hero"><div className="landing-copy"><div className="eyebrow">SZ Wealth Solutions · 2027</div><h1>One clear view of the work that moves your business.</h1><p>Bring client delivery, team ownership, schedules and recurring revenue into one focused Command Center—without compromising private pay or financial data.</p><div className="landing-actions"><Button size="lg" asChild><Link to="/auth" search={{ redirect: "/dashboard" }}>Open Command Center<ArrowRight /></Link></Button><span><ShieldCheck />Secure team access</span></div></div><div className="landing-preview"><div className="preview-top"><span>Command overview</span><i /><i /><i /></div><div className="preview-metrics"><div><span>Active clients</span><strong>Portfolio</strong><small>One shared baseline</small></div><div><span>Open work</span><strong>Execution</strong><small>Clear next actions</small></div><div><span>Team hours</span><strong>Schedules</strong><small>Built into reporting</small></div></div><div className="preview-panels"><div><strong>Execution queue</strong><p><CheckSquare />Tasks with owners and deadlines</p><p><Clock3 />Time clock with daily KPIs</p></div><div><strong>Private by design</strong><p><ShieldCheck />Owner-only payroll</p><p><Users />Role-based team access</p></div></div><div className="preview-footer"><BarChart3 />Operational visibility, without the noise.</div></div></section>
    <section className="landing-proof"><div><strong>Client delivery</strong><span>Lifecycle, SOPs and fulfillment</span></div><div><strong>Team accountability</strong><span>Schedules, shifts and weekly KPIs</span></div><div><strong>Protected finances</strong><span>Pay rates and payroll for the owner only</span></div></section>
    <footer className="landing-footer">SZ Wealth Solutions Consulting Co. <span>2027 Business Command Center</span></footer>
  </main>;
}
