import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Activity, ArrowUpRight, BadgeDollarSign, Bell, BookOpen, Bot, CheckSquare, ChevronRight, CircleUser,
  Clock3, FileText, Home, Inbox, LayoutDashboard, LogOut, Menu, MessageSquare, Plus, Settings2,
  ShieldCheck, Users, WalletCards, X,
} from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { workspaceQueryOptions } from "@/lib/workspace-query";
import {
  canReviewTime, channels, dateTime, departments, kpiRoles, money, operationsDepartments,
  operationsKinds, operationsPriorities, operationsStatuses, operationsWorkflows, scheduleText,
  sectionConfigs, standardWeeklyHours, weekDays, type KpiReport, type OperationsItem, type Profile, type WorkspaceData,
  type WorkspaceRecord, type WorkspaceValues,
} from "@/lib/workspace-types";
import {
  clockShift, markWorkspaceMessagesRead, saveOperationsAccess, saveOperationsItem, savePortalSettings,
  saveTeamProfile, saveWeeklyKpi, saveWorkspaceRecord, sendWorkspaceMessage, updateWorkspacePresence,
} from "@/lib/workspace.functions";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

const navigation = [
  { group: "Overview", links: [
    ["/dashboard", "Command overview", Home], ["/clients", "Client lifecycle", CircleUser],
    ["/tasks", "Tasks & deadlines", CheckSquare], ["/operations-hub", "Operations Hub", LayoutDashboard],
  ] },
  { group: "Operations", links: [
    ["/people", "People & access", ShieldCheck, "manager"], ["/team", "Team & roles", Users, "manager"],
    ["/sops", "SOPs & workflows", BookOpen], ["/payments", "Billing & payments", WalletCards, "owner"],
    ["/payroll", "Payroll invoices", BadgeDollarSign, "owner"], ["/automation", "Automations", Bot],
  ] },
  { group: "Growth", links: [
    ["/offers", "Pricing & offers", FileText, "owner"], ["/opportunities", "Revenue opportunities", ArrowUpRight, "owner"],
  ] },
  { group: "Team workspace", links: [
    ["/my", "My dashboard", CircleUser], ["/shifts", "Time clock", Clock3], ["/kpis", "Daily & weekly KPIs", Activity],
    ["/messages", "Messaging Center", Inbox], ["/updates", "Team Updates", MessageSquare],
  ] },
] as const;

export function useWorkspace() {
  return useSuspenseQuery(workspaceQueryOptions).data;
}

function useRefresh() {
  const queryClient = useQueryClient();
  return async () => {
    await queryClient.invalidateQueries({ queryKey: ["sz-workspace"] });
  };
}

function allowed(link: readonly unknown[], workspace: WorkspaceData) {
  const level = link[3];
  return level === "owner" ? workspace.owner : level === "manager" ? workspace.manager : true;
}

export function CommandShell() {
  const workspace = useWorkspace();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const presence = useServerFn(updateWorkspacePresence);
  const refresh = useRefresh();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (workspace.blocked) return;
    void presence().then(() => refresh());
    const timer = window.setInterval(() => void presence(), 60_000);
    return () => window.clearInterval(timer);
  }, [workspace.blocked]);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", search: { redirect: "/dashboard" }, replace: true });
  }

  if (workspace.blocked) {
    return <main className="blocked-page"><section className="panel blocked-card"><ShieldCheck /><h1>Account not set up</h1><p>Your account does not have an active team profile yet. Ask the owner to add your sign-in email under People & access.</p><Button variant="outline" onClick={signOut}>Sign out</Button></section></main>;
  }

  return (
    <div className="workspace-shell">
      <aside className={`workspace-sidebar ${menuOpen ? "is-open" : ""}`}>
        <div className="sidebar-top">
          <Link to="/dashboard" className="brand" onClick={() => setMenuOpen(false)}>
            <img src="/brand-logo.webp" alt="SZ Wealth Solutions Consulting Co." />
          </Link>
          <button className="sidebar-close" onClick={() => setMenuOpen(false)} aria-label="Close navigation"><X /></button>
        </div>
        <nav className="sidebar-nav" aria-label="Command Center">
          {navigation.map((group) => {
            const links = group.links.filter((link) => allowed(link, workspace));
            if (!links.length) return null;
            return <div className="nav-group" key={group.group}>
              <div className="nav-group-label">{group.group}</div>
              {links.map(([to, label, Icon]) => <Link key={to} to={to} className="nav-link" activeProps={{ className: "nav-link is-active" }} onClick={() => setMenuOpen(false)}>
                <Icon aria-hidden="true" /><span>{label}</span>
              </Link>)}
            </div>;
          })}
        </nav>
        <div className="sidebar-footer">
          <div className="avatar">{workspace.name.slice(0, 1).toUpperCase()}</div>
          <div className="sidebar-user"><strong>{workspace.name}</strong><span>{workspace.owner ? "Owner" : workspace.manager ? "Manager" : "Team member"}</span></div>
          <button onClick={signOut} aria-label="Sign out"><LogOut /></button>
        </div>
      </aside>
      {menuOpen && <button className="sidebar-scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
      <div className="workspace-content">
        <header className="workspace-topbar">
          <div className="topbar-title"><button className="menu-button" onClick={() => setMenuOpen(true)} aria-label="Open navigation"><Menu /></button><strong>2027 Business Command Center</strong></div>
          <div className="topbar-actions"><span className="connection"><i />Shared workspace</span><Link to="/my" className="notification-link" aria-label={`${workspace.notifications.filter((item) => !item.readAt).length} unread alerts`}><Bell />{workspace.notifications.some((item) => !item.readAt) && <span>{workspace.notifications.filter((item) => !item.readAt).length}</span>}</Link><Button variant="outline" size="sm" asChild><Link to="/shifts"><Clock3 />Time clock</Link></Button></div>
        </header>
        <main className="workspace-main">
          {workspace.week.due && !workspace.weeklyKpis.some((report) => report.userId === workspace.userId && report.ending === workspace.week.ending) && <div className="notice">Your weekly KPI report is due. <Link to="/kpis">Open Weekly KPIs <ChevronRight /></Link></div>}
          <PageOutlet />
        </main>
      </div>
    </div>
  );
}

function PageOutlet() { return <Outlet />; }

export function PageHeader({ eyebrow, title, description, children }: { eyebrow?: string; title: string; description: string; children?: ReactNode }) {
  return <div className="page-heading"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1><p>{description}</p></div>{children && <div className="heading-actions">{children}</div>}</div>;
}

export function Panel({ title, action, children, className = "" }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`panel ${className}`}><div className="panel-head"><h2>{title}</h2>{action}</div>{children}</section>;
}

export function StatusPill({ value }: { value: unknown }) {
  const label = String(value ?? "—");
  const kind = /draft|blocked|paused|verify|review|progress|open|failed/i.test(label) ? "pending" : /done|closed|historical/i.test(label) ? "closed" : "success";
  return <span className={`status-pill ${kind}`}>{label}</span>;
}

export function Empty({ children }: { children: ReactNode }) { return <div className="empty-state">{children}</div>; }

export function AccessRequired({ owner = false }: { owner?: boolean | undefined }) {
  return <section className="panel access-required"><ShieldCheck /><h1>{owner ? "Owner access required" : "Manager access required"}</h1><p>This area is restricted to protect private business and team information.</p><Button asChild><Link to="/my">Open my dashboard</Link></Button></section>;
}

function RecordRow({ title, detail, side }: { title: ReactNode; detail?: ReactNode; side?: ReactNode }) {
  return <div className="record-row"><div><strong>{title}</strong>{detail && <div className="meta">{detail}</div>}</div>{side}</div>;
}

function ManagementTimeSummary() {
  const workspace = useWorkspace();
  const active = workspace.shifts.filter((shift) => !shift.out);
  const missingKpis = workspace.shifts.filter((shift) => shift.out && shift.kpiStatus === "Pending");
  const corrections = workspace.corrections.filter((item) => item.status === "Pending" && canReviewTime(workspace, item.userId));
  const unapproved = workspace.shifts.filter((shift) => shift.out && shift.reviewStatus !== "Approved" && canReviewTime(workspace, shift.userId));
  return <Panel title="Team time & KPI review" className="spaced-panel" action={<Link className="panel-link" to="/shifts">Open time review <ChevronRight /></Link>}>
    <div className="metric-grid"><Metric label="Clocked in now" value={String(active.length)} detail={active.map((shift) => shift.name).join(", ") || "No active shifts"} /><Metric label="Missing daily KPIs" value={String(missingKpis.length)} detail="Clock-out is already recorded" /><Metric label="Pending corrections" value={String(corrections.length)} detail="You cannot approve your own" /><Metric label="Time needing review" value={String(unapproved.length)} detail={workspace.owner ? "Includes Eva’s timesheet" : "Other employees only"} /></div>
  </Panel>;
}

export function DashboardPage() {
  const workspace = useWorkspace();
  const all = (section: string) => workspace.records.filter((record) => record.section === section);
  const baseline = all("baseline")[0]?.data ?? {};
  const tasks = all("tasks").filter((record) => record.data.status !== "Done").sort((a, b) => String(a.data.due ?? "9999").localeCompare(String(b.data.due ?? "9999")));
  const offers = all("offers");
  const opportunities = all("opportunities").filter((record) => !["Won", "Closed"].includes(String(record.data.status)));
  const automationIssues = all("automation").filter((record) => record.data.status !== "Published · monitor");
  const sops = all("sops");
  const metrics = [
    ["Active clients", String(baseline.active ?? "—"), baseline.unlimited ? `${baseline.unlimited} paid-in-full unlimited` : "Business audit baseline"],
    ...(workspace.owner ? [["Skool monthly recurring", baseline.mrr ? money(baseline.mrr) : "—", "Owner-only financial baseline"]] : []),
    ["Paused clients", String(baseline.paused ?? "—"), "Reactivation review"],
    ["Open tasks", String(tasks.length), `${tasks.filter((task) => task.data.due).length} with deadlines`],
  ];
  return <>
    <section className="command-hero"><div><div className="eyebrow">SZ Wealth Solutions · 2027</div><h1>Command overview</h1><p>Manage client delivery, team ownership and recurring revenue.</p></div>{workspace.manager && <EditBaselineButton record={all("baseline")[0]} />}<div className="hero-orbit" /></section>
    <div className="metric-grid">{metrics.map(([label, value, detail]) => <section className="metric-card" key={label}><span>{label}</span><strong>{value}</strong><small>{detail}</small></section>)}</div>
    {workspace.manager && <ManagementTimeSummary />}
    <div className="dashboard-grid">
      <Panel title="Execution queue" action={<Link className="panel-link" to="/tasks">All tasks <ChevronRight /></Link>}>{tasks.length ? tasks.slice(0, 5).map(({ id, data }) => <RecordRow key={id} title={String(data.name)} detail={`${data.owner || "Unassigned"} · ${data.due || "No deadline"}`} side={<StatusPill value={data.status} />} />) : <Empty>All caught up.</Empty>}</Panel>
      <Panel title="Client portfolio" action={<Link className="panel-link" to="/clients">Open lifecycle <ChevronRight /></Link>}>
        {[["Paid-in-full unlimited", baseline.unlimited], ["Skool members", baseline.members], ["Tracked client records", all("clients").length || "—"]].map(([label, value]) => <div key={String(label)}><RecordRow title={String(label)} side={<strong>{String(value ?? "—")}</strong>} /><div className="progress-track"><i style={{ width: `${Math.min(100, Math.max(0, 100 * (Number(value) || 0) / (Number(baseline.active) || 1)))}%` }} /></div></div>)}
      </Panel>
      {workspace.owner && <Panel title="Revenue opportunities" action={<Link className="panel-link" to="/opportunities">Open pipeline <ChevronRight /></Link>}>{opportunities.length ? opportunities.slice(0, 4).map(({ id, data }) => <RecordRow key={id} title={String(data.name)} detail={String(data.audience ?? "")} side={<StatusPill value={data.status} />} />) : <Empty>No open opportunities.</Empty>}</Panel>}
      <Panel title="Operations health" action={<Link className="panel-link" to="/automation">Open automations <ChevronRight /></Link>}>
        <RecordRow title="Automation follow-ups" detail={`${automationIssues.length} to review or complete`} side={<StatusPill value={automationIssues.length ? "Review" : "Current"} />} />
        <RecordRow title="SOPs ready" detail={`${sops.filter((sop) => sop.data.status === "Ready").length} of ${sops.length} workflows`} side={<Link className="text-link" to="/sops">Open SOPs</Link>} />
      </Panel>
      {workspace.owner && <Panel title="Offer performance" action={<Link className="panel-link" to="/offers">Open offers <ChevronRight /></Link>}><RecordRow title="Tracked sales" detail={`${offers.reduce((total, item) => total + (Number(item.data.sales) || 0), 0)} recorded`} side={<StatusPill value="Manual tracking" />} /><RecordRow title="Collected revenue" side={<strong>{money(offers.reduce((total, item) => total + (Number(item.data.revenue) || 0), 0))}</strong>} /></Panel>}
      {workspace.owner && <Panel title="Payment operations" action={<Link className="panel-link" to="/payments">Open ledger <ChevronRight /></Link>}><RecordRow title="COMMAS" detail="Primary processor" side={<StatusPill value="Primary" />} /><RecordRow title="Skool" detail="Academy subscriptions" side={<StatusPill value="Separate ledger" />} /><RecordRow title="Monthly operating baseline" detail={[baseline.software ? `${money(baseline.software)} software` : "", baseline.ads ? `${money(baseline.ads)} ads` : ""].filter(Boolean).join(" · ") || "Not entered"} /></Panel>}
    </div>
  </>;
}

function EditBaselineButton({ record }: { record?: WorkspaceRecord | undefined }) {
  const [open, setOpen] = useState(false);
  return <><Button variant="secondary" onClick={() => setOpen(true)}><Settings2 />Edit business baseline</Button><RecordDialog section="baseline" record={record} open={open} onOpenChange={setOpen} /></>;
}

function valueString(value: unknown) {
  if (value === null || value === undefined || value === "") return "—";
  if (Array.isArray(value)) return value.join(", ");
  return String(value);
}

function RecordDialog({ section, record, open, onOpenChange }: { section: string; record?: WorkspaceRecord | undefined; open: boolean; onOpenChange: (open: boolean) => void }) {
  const workspace = useWorkspace();
  const save = useServerFn(saveWorkspaceRecord);
  const refresh = useRefresh();
  const [saving, setSaving] = useState(false);
  const config = sectionConfigs[section]!;
  const fields = config.fields.filter(([key]) => workspace.owner || !(section === "baseline" && ["mrr", "software", "ads"].includes(key)) && !(section === "clients" && key === "source"));
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const data: WorkspaceValues = { ...record?.data };
    for (const [key] of fields) data[key] = String(form.get(key) ?? "");
    if (section === "sops" && record?.data.steps !== data.steps) data.done = [];
    setSaving(true);
    try {
      await save({ data: { section, id: record?.id, version: record?.version, data } });
      await refresh();
      toast.success("Record saved.");
      onOpenChange(false);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save the record."); }
    finally { setSaving(false); }
  }
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="form-dialog"><DialogHeader><DialogTitle>{record ? `Edit ${config.title.toLowerCase()}` : `Add ${config.title.toLowerCase()}`}</DialogTitle><DialogDescription>{config.description}</DialogDescription></DialogHeader>
    <form onSubmit={submit} className="form-grid">{fields.map(([key, label, type]) => <label key={key} className={type === "textarea" ? "wide" : ""}>{label}{Array.isArray(type) ? <select name={key} defaultValue={valueString(record?.data[key]) === "—" ? type[0] : valueString(record?.data[key])}>{type.map((option) => <option key={option}>{option}</option>)}</select> : type === "textarea" ? <textarea name={key} maxLength={8000} defaultValue={valueString(record?.data[key]) === "—" ? "" : valueString(record?.data[key])} /> : <input name={key} type={type || "text"} required={key === "name"} min={type === "number" ? "0" : undefined} step={type === "number" ? ["price", "amount", "revenue", "value", "mrr", "software", "ads"].includes(key) ? "0.01" : "1" : undefined} defaultValue={valueString(record?.data[key]) === "—" ? "" : valueString(record?.data[key])} />}</label>)}
      <div className="form-actions wide"><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button disabled={saving}>{saving ? "Saving…" : "Save changes"}</Button></div>
    </form></DialogContent></Dialog>;
}

function ChecklistDialog({ record, open, onOpenChange }: { record: WorkspaceRecord; open: boolean; onOpenChange: (open: boolean) => void }) {
  const save = useServerFn(saveWorkspaceRecord);
  const refresh = useRefresh();
  const steps = String(record.data.steps ?? "").split("\n").filter((step) => step.trim());
  const done = Array.isArray(record.data.done) ? record.data.done.map(String) : [];
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selected = new FormData(event.currentTarget).getAll("done").map(String);
    try {
      await save({ data: { section: "sops", id: record.id, version: record.version, data: { ...record.data, done: selected } } });
      await refresh(); onOpenChange(false); toast.success("Checklist saved.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save checklist."); }
  }
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent><DialogHeader><DialogTitle>{String(record.data.name)}</DialogTitle><DialogDescription>Shared checklist · {String(record.data.owner)}</DialogDescription></DialogHeader><form onSubmit={submit} className="checklist">{steps.map((step, index) => <label className="checkline" key={step}><input type="checkbox" name="done" value={index} defaultChecked={done.includes(String(index))} /><span>{step}</span></label>)}<div className="form-actions"><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button>Save progress</Button></div></form></DialogContent></Dialog>;
}

export function RecordsPage({ section }: { section: string }) {
  const workspace = useWorkspace();
  const config = sectionConfigs[section]!;
  const [search, setSearch] = useState("");
  const [processor, setProcessor] = useState("");
  const [editing, setEditing] = useState<WorkspaceRecord | "new" | null>(null);
  const [checklist, setChecklist] = useState<WorkspaceRecord | null>(null);
  if ((config.ownerOnly && !workspace.owner) || (config.managerOnly && !workspace.manager)) return <AccessRequired owner={config.ownerOnly} />;
  const records = workspace.records.filter((record) => record.section === section && (!processor || record.data.source === processor) && Object.values(record.data).join(" ").toLowerCase().includes(search.toLowerCase()));
  const fields = config.fields.filter(([key]) => !["steps", "notes"].includes(key) && (workspace.owner || !(section === "baseline" && ["mrr", "software", "ads"].includes(key)) && !(section === "clients" && key === "source")));
  return <>
    <PageHeader title={config.title} description={config.description}>{section !== "payroll" && (!config.managerOnly || workspace.manager) && <Button onClick={() => setEditing("new")}><Plus />Add record</Button>}</PageHeader>
    <div className="toolbar"><input type="search" aria-label="Search records" placeholder="Search records" value={search} onChange={(event) => setSearch(event.target.value)} />{section === "payments" && <select aria-label="Processor" value={processor} onChange={(event) => setProcessor(event.target.value)}><option value="">All processors</option><option>COMMAS</option><option>Skool</option></select>}</div>
    <div className="table-wrap">{records.length ? <table><thead><tr>{section === "payroll" ? <><th>Week ending</th><th>Team member</th><th>Shifts</th><th>Hours</th><th>Pay amount</th><th>Status</th></> : fields.map(([, label]) => <th key={label}>{label}</th>)}<th>Actions</th></tr></thead><tbody>{records.map((record) => <tr key={record.id}>{section === "payroll" ? <><td>{valueString(record.data.ending)}</td><td>{valueString(record.data.name)}</td><td>{valueString(record.data.shifts)}</td><td>{(Number(record.data.milliseconds) / 3_600_000).toFixed(2)}</td><td>{record.data.amount ? money(record.data.amount) : "Pending entry"}</td><td><StatusPill value={record.data.status} /></td></> : fields.map(([key]) => <td key={key}>{key === "status" ? <StatusPill value={record.data[key]} /> : valueString(record.data[key])}</td>)}<td className="table-actions"><Button size="sm" variant="outline" onClick={() => setEditing(record)}>Edit</Button>{section === "sops" && <Button size="sm" variant="ghost" onClick={() => setChecklist(record)}>Checklist</Button>}</td></tr>)}</tbody></table> : <Empty>No matching records.</Empty>}</div>
    {editing && <RecordDialog key={editing === "new" ? "new" : `${editing.id}-${editing.version}`} section={section} record={editing === "new" ? undefined : editing} open onOpenChange={(open) => !open && setEditing(null)} />}
    {checklist && <ChecklistDialog key={`${checklist.id}-${checklist.version}`} record={checklist} open onOpenChange={(open) => !open && setChecklist(null)} />}
  </>;
}

function ProfileDialog({ profile, open, onOpenChange }: { profile?: Profile | undefined; open: boolean; onOpenChange: (open: boolean) => void }) {
  const save = useServerFn(saveTeamProfile);
  const refresh = useRefresh();
  const [template, setTemplate] = useState("");
  const [saving, setSaving] = useState(false);
  const templates: Record<string, Partial<Profile>> = {
    "Operations Manager": { title: "Operations Manager", department: "Operations", kpiRole: "Operations", access: "manager" },
    "Admin and Onboarding": { title: "Admin and Onboarding", department: "Admin Department", kpiRole: "Admin", access: "employee" },
    "Consultant and Client Onboarding": { title: "Consultant and Client Onboarding", department: "Consultant", kpiRole: "Consultant", access: "employee" },
    "Community Admin": { title: "Community Admin", department: "Community", kpiRole: "Community", access: "employee" },
    "Dispute Specialist": { title: "Dispute Specialist", department: "Maxine’s Dispute Team", kpiRole: "Disputes", access: "employee" },
    "Automations and Tech": { title: "Automations and Tech", department: "Tech", kpiRole: "Tech", access: "employee" },
  };
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const data = {
      id: profile?.id,
      email: String(values.get("email") ?? ""), name: String(values.get("name") ?? ""), title: String(values.get("title") ?? ""),
      department: String(values.get("department") ?? ""), kpiRole: String(values.get("kpiRole") ?? "Admin"),
      access: (profile?.access === "owner" ? "owner" : String(values.get("access") ?? "employee")) as "owner" | "manager" | "employee",
      startDate: String(values.get("startDate") ?? ""), active: values.get("active") === "on",
      expectedWeeklyHours: Number(values.get("expectedWeeklyHours") ?? standardWeeklyHours),
      schedule: { days: values.getAll("days").map(String), start: String(values.get("start") ?? "09:00"), end: String(values.get("end") ?? "17:00"), breakMinutes: Number(values.get("breakMinutes")) },
      rate: { type: String(values.get("rateType") ?? "hourly") as "hourly" | "contractor", amount: String(values.get("rateAmount") ?? "") },
    };
    setSaving(true);
    try { await save({ data }); await refresh(); toast.success("Team member saved."); onOpenChange(false); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not save team member."); }
    finally { setSaving(false); }
  }
  function applyTemplate(event: FormEvent<HTMLFormElement>) {
    const target = event.target as HTMLSelectElement;
    if (target.id !== "profileTemplate") return;
    setTemplate(target.value);
    const selected = templates[target.value];
    if (!selected) return;
    for (const key of ["title", "department", "kpiRole", "access"] as const) {
      const field = formField(event.currentTarget, key);
      if (field && selected[key]) field.value = String(selected[key]);
    }
  }
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="form-dialog wide-dialog"><DialogHeader><DialogTitle>{profile ? "Edit team member" : "Add team member"}</DialogTitle><DialogDescription>Set the role, weekly schedule, access and optional owner-only pay rate.</DialogDescription></DialogHeader><form onSubmit={submit} onChange={applyTemplate} className="form-grid">
    <label>Full name<input name="name" required maxLength={90} defaultValue={profile?.name} /></label>
    <label>Sign-in email<input name="email" type="email" maxLength={200} defaultValue={profile?.email ?? ""} placeholder="Add when ready" /></label>
    {!profile && <label className="wide">Start from a role template<select id="profileTemplate" value={template} onChange={(event) => setTemplate(event.target.value)}><option value="">Custom</option>{Object.keys(templates).map((name) => <option key={name}>{name}</option>)}</select></label>}
    <label>Role<input name="title" required maxLength={90} defaultValue={profile?.title} /></label>
    <label>Department<input name="department" list="department-options" required maxLength={70} defaultValue={profile?.department} /><datalist id="department-options">{departments.map((department) => <option key={department} value={department} />)}</datalist></label>
    <label>KPI form<select name="kpiRole" defaultValue={profile?.kpiRole ?? "Admin"}>{kpiRoles.map((role) => <option key={role}>{role}</option>)}</select></label>
    <label>Access{profile?.access === "owner" ? <input value="Owner" disabled /> : <select name="access" defaultValue={profile?.access ?? "employee"}><option value="employee">Team member</option><option value="manager">Manager</option></select>}</label>
    <label>Start date<input name="startDate" type="date" defaultValue={profile?.startDate ?? ""} /></label>
    <label>Expected weekly hours<input name="expectedWeeklyHours" type="number" min="0.25" max="80" step="0.25" required defaultValue={profile?.expectedWeeklyHours ?? standardWeeklyHours} /></label>
    <label>Unpaid break (minutes)<input name="breakMinutes" type="number" min="0" max="180" step="5" required defaultValue={profile?.schedule.breakMinutes ?? 60} /></label>
    <label>Shift start (Eastern)<input name="start" type="time" required defaultValue={profile?.schedule.start ?? "09:00"} /></label>
    <label>Shift end (Eastern)<input name="end" type="time" required defaultValue={profile?.schedule.end ?? "17:00"} /></label>
    <fieldset className="wide schedule-days"><legend>Scheduled days</legend>{weekDays.map((day) => <label className="checkline" key={day}><input type="checkbox" name="days" value={day} defaultChecked={(profile?.schedule.days ?? weekDays.slice(0, 5)).includes(day)} />{day}</label>)}</fieldset>
    <label>Pay type<select name="rateType" defaultValue={profile?.rate?.type ?? "hourly"}><option value="hourly">Hourly</option><option value="contractor">Contractor (per deliverable)</option></select></label>
    <label>Rate in USD (owner only)<input name="rateAmount" inputMode="decimal" placeholder="Leave blank if not set" defaultValue={profile?.rate?.amount ?? ""} /></label>
    <label className="checkline wide"><input type="checkbox" name="active" defaultChecked={profile?.active ?? true} />Active team member</label>
    <div className="expected-hours wide"><Clock3 />The confirmed team target is 40 hours per week. Recorded unpaid breaks still deduct from worked time; overtime calculations are disabled.</div>
    <div className="form-actions wide"><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button disabled={saving}>{saving ? "Saving…" : "Save team member"}</Button></div>
  </form></DialogContent></Dialog>;
}

function formField(form: HTMLFormElement, name: string) {
  return form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement | null;
}

export function PeoplePage() {
  const workspace = useWorkspace();
  const saveSettings = useServerFn(savePortalSettings);
  const refresh = useRefresh();
  const [editing, setEditing] = useState<Profile | "new" | null>(null);
  if (!workspace.manager) return <AccessRequired />;
  async function toggleRequirement(requireProfile: boolean) {
    try { await saveSettings({ data: { requireProfile } }); await refresh(); toast.success(requireProfile ? "Profiles are now required to sign in." : "Profiles are no longer required to sign in."); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not update setting."); }
  }
  return <>
    <PageHeader title="People & access" description={workspace.owner ? "Add team members and set their role, schedule, access and pay. Pay rates are visible only to you." : "Team roster and schedules. Pay rates, payroll and company financials are visible to the owner only."}>{workspace.owner && <Button onClick={() => setEditing("new")}><Plus />Add team member</Button>}</PageHeader>
    {workspace.owner && <Panel title="Sign-in requirement" className="settings-panel"><label className="checkline"><input type="checkbox" checked={workspace.requireProfile} onChange={(event) => toggleRequirement(event.target.checked)} />Only team members with an active profile can open the workspace</label><p className="meta">Leave this off until every team member has been added with the email they sign in with. The owner is never locked out.</p></Panel>}
    <Panel title="Team" className="team-panel"><div className="table-wrap">{workspace.profiles.length ? <table><thead><tr><th>Team member</th><th>Role</th><th>Department</th><th>Access</th><th>KPI form</th><th>Schedule</th><th>Start date</th>{workspace.owner && <><th>Pay</th><th>Actions</th></>}</tr></thead><tbody>{workspace.profiles.map((profile) => <tr key={profile.id}><td><strong>{profile.name}</strong><div className="meta">{profile.email || "Sign-in email needed"}</div>{!profile.active && <StatusPill value="Inactive" />}</td><td>{profile.title}</td><td>{profile.department}</td><td>{profile.access === "owner" ? "Owner" : profile.access === "manager" ? "Manager" : "Team member"}</td><td>{profile.kpiRole}</td><td className="schedule-cell">{scheduleText(profile)}</td><td>{profile.startDate || "—"}</td>{workspace.owner && <><td>{profile.rate ? `${money(profile.rate.amount)}${profile.rate.type === "hourly" ? "/hr" : " contractor"}` : "—"}</td><td><Button size="sm" variant="outline" onClick={() => setEditing(profile)}>Edit</Button></td></>}</tr>)}</tbody></table> : <Empty>No team profiles yet.</Empty>}</div></Panel>
    {editing && <ProfileDialog key={editing === "new" ? "new" : editing.id} profile={editing === "new" ? undefined : editing} open onOpenChange={(open) => !open && setEditing(null)} />}
  </>;
}

export function MyDashboardPage() {
  const workspace = useWorkspace();
  const mine = workspace.shifts.filter((shift) => shift.userId === workspace.userId);
  const weekStart = new Date(`${workspace.week.ending}T00:00:00Z`);
  weekStart.setUTCDate(weekStart.getUTCDate() - 4);
  const weekShifts = mine.filter((shift) => shift.out && Date.parse(shift.out) >= weekStart.getTime());
  const total = weekShifts.reduce((sum, shift) => sum + (Date.parse(shift.out!) - Date.parse(shift.in)), 0);
  const open = mine.find((shift) => !shift.out);
  const weekly = workspace.weeklyKpis.filter((report) => report.userId === workspace.userId);
  const daily = mine.filter((shift) => shift.kpi);
  return <>
    <PageHeader title="My dashboard" description={`${workspace.me?.name || workspace.name} · times shown in Eastern time.`} />
    <div className="metric-grid"><Metric label="Hours this week" value={(total / 3_600_000).toFixed(2)} detail={`Gross clocked time, Mon–Sun ET${open ? " · currently clocked in" : ""}`} /><Metric label="Expected weekly hours" value={workspace.me ? String(workspace.me.expectedWeeklyHours) : "—"} detail="From your schedule, unpaid break removed" /><Metric label="Daily KPI reports" value={String(daily.length)} detail="Submitted with clock-out" /><Metric label="Weekly KPI" value={weekly.some((report) => report.ending === workspace.week.ending) ? "Submitted" : "Not yet"} detail={`Week ending ${workspace.week.ending}`} /></div>
    <div className="dashboard-grid"><Panel title="Profile">{workspace.me ? <div className="profile-details">{[["Role", workspace.me.title], ["Department", workspace.me.department], ["Access", workspace.me.access === "owner" ? "Owner" : workspace.me.access === "manager" ? "Manager" : "Team member"], ["KPI form", workspace.me.kpiRole], ["Start date", workspace.me.startDate || "Not entered"], ["Schedule", scheduleText(workspace.me)]].map(([label, value]) => <RecordRow key={label} title={label} side={<span>{value}</span>} />)}</div> : <Empty>Your profile has not been filled in yet. The owner adds roles, schedules and start dates under People & access.</Empty>}</Panel>
      <Panel title="Recent shifts" action={<Link className="panel-link" to="/shifts">Time clock <ChevronRight /></Link>}>{mine.length ? mine.slice(0, 6).map((shift) => <RecordRow key={shift.id} title={dateTime(shift.in)} detail={shift.out ? `Out ${dateTime(shift.out)}` : "Still clocked in"} side={shift.out ? `${((Date.parse(shift.out) - Date.parse(shift.in)) / 3_600_000).toFixed(2)} h` : <StatusPill value="Open" />} />) : <Empty>No shifts recorded yet.</Empty>}</Panel>
      <Panel title="KPI history" action={<Link className="panel-link" to="/kpis">Weekly KPIs <ChevronRight /></Link>}>{weekly.length || daily.length ? <>{weekly.slice(0, 3).map((report) => <RecordRow key={report.id} title={`Weekly · week ending ${report.ending}`} detail={`${report.completed} items · ${report.followUps} follow-ups`} side={<span className="meta">Weekly</span>} />)}{daily.slice(0, 4).map((shift) => <RecordRow key={shift.id} title={`Daily · ${dateTime(shift.out)}`} detail={`${shift.kpi!.completed} items · ${shift.kpi!.followUps} follow-ups`} side={<span className="meta">Daily</span>} />)}</> : <Empty>No KPI reports yet.</Empty>}</Panel>
      <Panel title="Time-off requests"><Empty>Time-off requests and balances arrive with the time-off phase.</Empty></Panel></div>
  </>;
}

function Metric({ label, value, detail }: { label: string; value: string; detail: string }) { return <section className="metric-card"><span>{label}</span><strong>{value}</strong><small>{detail}</small></section>; }

function KpiFields({ values }: { values?: KpiReport | undefined }) {
  return <div className="form-grid"><label>Work items completed<input name="completed" type="number" min="0" step="1" required defaultValue={values?.completed} /></label><label>Follow-ups completed<input name="followUps" type="number" min="0" step="1" required defaultValue={values?.followUps} /></label><label className="wide">Results, blockers, and next actions<textarea name="notes" required maxLength={2000} defaultValue={values?.notes} /></label></div>;
}

function kpiFromForm(form: HTMLFormElement): KpiReport {
  const data = new FormData(form);
  return { completed: Number(data.get("completed")), followUps: Number(data.get("followUps")), notes: String(data.get("notes") ?? "") };
}

export function ShiftsPage() {
  const workspace = useWorkspace();
  const clock = useServerFn(clockShift);
  const refresh = useRefresh();
  const [clockOutOpen, setClockOutOpen] = useState(false);
  const active = workspace.shifts.find((shift) => shift.userId === workspace.userId && !shift.out);
  async function clockIn() { try { await clock({ data: { out: false } }); await refresh(); toast.success("Clocked in."); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not clock in."); } }
  async function clockOut(event: FormEvent<HTMLFormElement>) { event.preventDefault(); try { await clock({ data: { out: true } }); await refresh(); setClockOutOpen(false); toast.success("Clock-out recorded."); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not clock out."); } }
  return <>
    <PageHeader title="Time clock" description="Record your shift under your signed-in identity. Times are shown in Eastern time." />
    <Panel title="Your shift"><RecordRow title={active ? "Clocked in" : "Clocked out"} detail={active ? dateTime(active.in) : workspace.name} side={<Button onClick={active ? () => setClockOutOpen(true) : clockIn}><Clock3 />{active ? "Clock out" : "Clock in"}</Button>} /></Panel>
    <Panel title="Shift history" className="spaced-panel"><div className="table-wrap">{workspace.shifts.length ? <table><thead><tr><th>Team member</th><th>Clock in</th><th>Clock out</th><th>Duration</th></tr></thead><tbody>{workspace.shifts.map((shift) => <tr key={shift.id}><td>{shift.name}</td><td>{dateTime(shift.in)}</td><td>{dateTime(shift.out)}</td><td>{shift.out ? `${Math.floor((Date.parse(shift.out) - Date.parse(shift.in)) / 3_600_000)}h ${Math.floor(((Date.parse(shift.out) - Date.parse(shift.in)) % 3_600_000) / 60_000)}m` : <StatusPill value="Open" />}</td></tr>)}</tbody></table> : <Empty>No shifts recorded.</Empty>}</div></Panel>
    <Dialog open={clockOutOpen} onOpenChange={setClockOutOpen}><DialogContent><DialogHeader><DialogTitle>Daily KPIs</DialogTitle><DialogDescription>Report your results from this shift to clock out.</DialogDescription></DialogHeader><form onSubmit={clockOut}><KpiFields /><div className="form-actions"><Button type="button" variant="outline" onClick={() => setClockOutOpen(false)}>Cancel</Button><Button>Submit and clock out</Button></div></form></DialogContent></Dialog>
  </>;
}

export function KpisPage() {
  const workspace = useWorkspace();
  const save = useServerFn(saveWeeklyKpi);
  const refresh = useRefresh();
  const mine = workspace.weeklyKpis.find((report) => report.userId === workspace.userId && report.ending === workspace.week.ending);
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); try { await save({ data: { ...kpiFromForm(event.currentTarget), ending: workspace.week.ending } }); await refresh(); toast.success("Weekly KPI report saved."); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save report."); } }
  const daily = workspace.shifts.filter((shift) => shift.kpi);
  return <>
    <PageHeader title="Weekly KPIs" description="Submit your weekly report by Friday at 6 p.m. Eastern." />
    <Panel title={`Week ending ${workspace.week.ending}`}><form key={mine?.at ?? "new"} onSubmit={submit}><KpiFields values={mine} /><div className="form-actions"><Button>{mine ? "Update report" : "Submit weekly KPIs"}</Button></div></form></Panel>
    <KpiTable title="Weekly submissions" rows={workspace.weeklyKpis.map((report) => ({ ...report, id: report.id, name: report.name, period: report.ending }))} period="Week ending" />
    <KpiTable title="Daily clock-out reports" rows={daily.map((shift) => ({ id: shift.id, name: shift.name, period: dateTime(shift.out), ...shift.kpi! }))} period="Clock-out (Eastern)" />
  </>;
}

function KpiTable({ title, rows, period }: { title: string; rows: Array<KpiReport & { id: string; name: string; period: string }>; period: string }) {
  return <Panel title={title} className="spaced-panel"><div className="table-wrap">{rows.length ? <table><thead><tr><th>Team member</th><th>{period}</th><th>Work items</th><th>Follow-ups</th><th>Results and next actions</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td>{row.name}</td><td>{row.period}</td><td>{row.completed}</td><td>{row.followUps}</td><td className="notes-cell">{row.notes}</td></tr>)}</tbody></table> : <Empty>No reports submitted.</Empty>}</div></Panel>;
}

export function MessagesPage({ direct = false }: { direct?: boolean }) {
  const workspace = useWorkspace();
  const send = useServerFn(sendWorkspaceMessage);
  const markRead = useServerFn(markWorkspaceMessagesRead);
  const refresh = useRefresh();
  const visibleChannels = channels.filter((channel) => workspace.owner || channel !== "Billing");
  const [channel, setChannel] = useState(visibleChannels[0]!);
  const [recipient, setRecipient] = useState("");
  const people = [...workspace.presence].sort((a, b) => b.at.localeCompare(a.at));
  const selected = people.find((person) => person.userId === recipient);
  const messages = workspace.messages.filter((message) => direct ? selected && message.channel === "Direct" && (message.authorId === workspace.userId ? message.recipientId === recipient : message.authorId === recipient) : message.channel === channel && !message.recipientId);
  useEffect(() => {
    const ids = messages.filter((message) => message.authorId !== workspace.userId && !workspace.receipts.some((receipt) => receipt.messageId === message.id && receipt.userId === workspace.userId)).map((message) => message.id);
    if (ids.length) void markRead({ data: { ids } }).then(() => refresh());
  }, [channel, recipient, workspace.messages.length]);
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const body = String(new FormData(event.currentTarget).get("body") ?? ""); try { await send({ data: { channel: direct ? "Direct" : channel, body, recipientId: direct ? recipient : undefined } }); event.currentTarget.reset(); await refresh(); toast.success("Message posted."); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not send message."); } }
  return <>
    <PageHeader title={direct ? "Messages" : "Team Updates"} description={direct ? "Send a private message to a team member." : "Post announcements, team updates and handoffs in the relevant channel."} />
    <div className="chat-layout"><div>{direct ? <label className="recipient-picker">Team member<select value={recipient} onChange={(event) => setRecipient(event.target.value)}><option value="">Choose a team member</option>{people.filter((person) => person.userId !== workspace.userId).map((person) => <option key={person.userId} value={person.userId}>{person.name}</option>)}</select></label> : <div className="channels">{visibleChannels.map((name) => <button key={name} className={name === channel ? "on" : ""} onClick={() => setChannel(name)}>{name}</button>)}</div>}
      <Panel title={direct ? selected?.name || "Direct messages" : channel} className="message-feed">{messages.length ? [...messages].reverse().map((message) => { const readBy = workspace.receipts.filter((receipt) => receipt.messageId === message.id); const own = message.authorId === workspace.userId; return <article className="chat-message" key={message.id}><div><strong>{message.authorName}</strong><div className="meta">{dateTime(message.sentAt)}</div><p>{message.body}</p>{own && <div className="receipt">{readBy.length ? `✓✓ Read by ${readBy.map((receipt) => receipt.name).join(", ")}` : "✓ Sent"}</div>}</div></article>; }) : <Empty>{direct ? selected ? "No messages in this conversation." : "Choose a team member to start a conversation." : "No messages in this channel."}</Empty>}</Panel>
      {(!direct || selected) && <Panel title={direct ? "Direct message" : `Message in ${channel}`}><form onSubmit={submit}><label>Message<textarea name="body" required maxLength={3000} placeholder="Write a message" /></label><div className="form-actions"><Button><MessageSquare />Send message</Button></div></form></Panel>}</div>
      <Panel title="Team activity" className="presence-panel"><p className="meta">Active means the workspace was open within the last minute.</p>{people.length ? people.map((person) => { const active = Date.parse(workspace.now) - Date.parse(person.at) < 60_000; return <RecordRow key={person.userId} title={`${person.name}${person.userId === workspace.userId ? " (you)" : ""}`} detail={`${active ? "Active now" : "Last active"} · ${dateTime(person.at)}`} side={active ? <i className="online-dot" /> : null} />; }) : <Empty>Team activity will appear here.</Empty>}</Panel></div>
  </>;
}

export function OperationsPage() {
  const workspace = useWorkspace();
  const [tab, setTab] = useState("Queue");
  const [metric, setMetric] = useState("all");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<OperationsItem | "new" | null>(null);
  const activeItems = workspace.operations.filter((item) => item.data.status !== "Completed");
  const filtered = workspace.operations.filter((item) => Object.values(item.data).join(" ").toLowerCase().includes(search.toLowerCase())).filter((item) => metric === "all" ? item.data.status !== "Completed" : metric === "overdue" ? item.data.status !== "Completed" && item.data.due && String(item.data.due) < new Date().toISOString().slice(0, 10) : metric === "blocked" ? item.data.status === "Blocked" : item.data.status === "Needs review");
  return <>
    <section className="command-hero compact"><div><div className="eyebrow">SZ Wealth Solutions</div><h1>Operations Hub</h1><p>Turn team updates into assigned follow-ups and verified SOP improvements.</p></div><div className="heading-actions"><Button variant="secondary" asChild><Link to="/sops">SOPs & workflows</Link></Button><Button variant="secondary" asChild><Link to="/kpis">Weekly KPIs</Link></Button></div><div className="hero-orbit" /></section>
    <div className="channels operations-tabs">{["Queue", ...(workspace.owner ? ["WhatsApp archive", "Employee access"] : [])].map((name) => <button key={name} className={tab === name ? "on" : ""} onClick={() => setTab(name)}>{name}</button>)}</div>
    {tab === "Queue" && <><div className="metric-grid"><button className="metric-card" onClick={() => setMetric("overdue")}><span>Overdue</span><strong>{activeItems.filter((item) => item.data.due && String(item.data.due) < new Date().toISOString().slice(0, 10)).length}</strong><small>Past their follow-up date</small></button><button className="metric-card" onClick={() => setMetric("blocked")}><span>Blocked</span><strong>{activeItems.filter((item) => item.data.status === "Blocked").length}</strong><small>Need a blocker cleared</small></button><button className="metric-card" onClick={() => setMetric("review")}><span>Needs review</span><strong>{activeItems.filter((item) => item.data.status === "Needs review").length}</strong><small>Management review</small></button><button className="metric-card" onClick={() => setMetric("all")}><span>Open work</span><strong>{activeItems.length}</strong><small>Assigned operations</small></button></div>
      <div className="toolbar"><input type="search" placeholder="Search title, notes or client reference" aria-label="Search operations" value={search} onChange={(event) => setSearch(event.target.value)} />{metric !== "all" && <Button variant="outline" onClick={() => setMetric("all")}>Clear metric filter</Button>}</div>
      <Panel title="Operations queue" action={workspace.owner ? <Button onClick={() => setEditing("new")}><Plus />New record</Button> : undefined}><div className="table-wrap">{filtered.length ? <table><thead><tr><th>Record</th><th>Workflow</th><th>Owner</th><th>Status</th><th>Urgency</th><th>Due</th><th>Actions</th></tr></thead><tbody>{filtered.map((item) => <tr key={item.id}><td><strong>{valueString(item.data.title)}</strong><div className="meta">{valueString(item.data.department)} · {valueString(item.data.kind)}</div></td><td>{valueString(item.data.workflow)}</td><td>{valueString(item.data.assignee)}</td><td><StatusPill value={item.data.status} /></td><td>{valueString(item.data.priority)}</td><td>{valueString(item.data.due)}</td><td><Button size="sm" variant="outline" onClick={() => setEditing(item)}>Open</Button></td></tr>)}</tbody></table> : <Empty>No queue records match these filters.</Empty>}</div></Panel></>}
    {tab === "WhatsApp archive" && <Panel title="WhatsApp archive"><Empty>The encrypted archive is preserved, but its missing security key is still needed before messages can be searched. No archive content is shown without that key.</Empty></Panel>}
    {tab === "Employee access" && <OperationsAccessPanel />}
    {editing && <OperationsDialog key={editing === "new" ? "new" : `${editing.id}-${editing.version}`} item={editing === "new" ? undefined : editing} open onOpenChange={(open) => !open && setEditing(null)} />}
  </>;
}

function OperationsAccessPanel() {
  const workspace = useWorkspace();
  const save = useServerFn(saveOperationsAccess);
  const refresh = useRefresh();
  const [email, setEmail] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const values = new FormData(event.currentTarget); try { await save({ data: { email: String(values.get("email")), departments: values.getAll("departments").map(String) } }); await refresh(); toast.success("Department access saved."); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save access."); } }
  return <><Panel title="Department access"><p className="meta">Employees can open their assigned records in approved departments.</p><form onSubmit={submit} className="form-grid"><label>Employee sign-in email<input name="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label><div className="wide access-checkboxes">{operationsDepartments.map((department) => <label className="checkline" key={department}><input type="checkbox" name="departments" value={department} />{department}</label>)}</div><div className="form-actions wide"><Button>Save department access</Button></div></form></Panel><Panel title="Employee access" className="spaced-panel">{workspace.operationsAccess.length ? workspace.operationsAccess.map((member) => <RecordRow key={member.email} title={member.email} detail={member.departments.join(" · ") || "Access removed"} side={<Button variant="outline" size="sm" onClick={() => setEmail(member.email)}>Edit above</Button>} />) : <Empty>No employees assigned.</Empty>}</Panel></>;
}

function OperationsDialog({ item, open, onOpenChange }: { item?: OperationsItem | undefined; open: boolean; onOpenChange: (open: boolean) => void }) {
  const workspace = useWorkspace();
  const save = useServerFn(saveOperationsItem);
  const refresh = useRefresh();
  const data = item?.data ?? {};
  async function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); const values: WorkspaceValues = Object.fromEntries([...new FormData(event.currentTarget).entries()].map(([key, value]) => [key, String(value)])); values.private = new FormData(event.currentTarget).has("private"); try { await save({ data: { id: item?.id, version: item?.version, data: values } }); await refresh(); onOpenChange(false); toast.success("Operations record saved."); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not save record."); } }
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="form-dialog wide-dialog"><DialogHeader><DialogTitle>{item ? "Operations record" : "New operations record"}</DialogTitle><DialogDescription>Assign the next action and record a verified follow-up.</DialogDescription></DialogHeader><form onSubmit={submit} className="form-grid">
    {workspace.owner ? <><label>Title<input name="title" required maxLength={180} defaultValue={valueString(data.title) === "—" ? "" : valueString(data.title)} /></label><label>Department<select name="department" defaultValue={valueString(data.department) === "—" ? operationsDepartments[0] : valueString(data.department)}>{operationsDepartments.map((value) => <option key={value}>{value}</option>)}</select></label><label>Table / category<select name="kind" defaultValue={valueString(data.kind) === "—" ? "Tasks" : valueString(data.kind)}>{operationsKinds.map((value) => <option key={value}>{value}</option>)}</select></label><label>Client workflow<select name="workflow" defaultValue={valueString(data.workflow) === "—" ? "Team operations" : valueString(data.workflow)}>{operationsWorkflows.map((value) => <option key={value}>{value}</option>)}</select></label><label>Assigned owner<input name="assignee" defaultValue={valueString(data.assignee) === "—" ? "" : valueString(data.assignee)} /></label><label>Owner’s sign-in email<input name="assigneeEmail" type="email" defaultValue={valueString(data.assigneeEmail) === "—" ? "" : valueString(data.assigneeEmail)} /></label><label>Due date<input name="due" type="date" defaultValue={valueString(data.due) === "—" ? "" : valueString(data.due)} /></label><label>Urgency<select name="priority" defaultValue={valueString(data.priority) === "—" ? "Routine" : valueString(data.priority)}>{operationsPriorities.map((value) => <option key={value}>{value}</option>)}</select></label><label>Internal client reference<input name="client" defaultValue={valueString(data.client) === "—" ? "" : valueString(data.client)} /></label><label>Dispute round<input name="round" defaultValue={valueString(data.round) === "—" ? "" : valueString(data.round)} /></label><label>Recurring problem label<input name="issue" defaultValue={valueString(data.issue) === "—" ? "" : valueString(data.issue)} /></label><label className="wide">Operational instruction<textarea name="summary" defaultValue={valueString(data.summary) === "—" ? "" : valueString(data.summary)} /></label><label className="wide">Management-only notes<textarea name="managementNotes" defaultValue={valueString(data.managementNotes) === "—" ? "" : valueString(data.managementNotes)} /></label><label className="checkline wide"><input name="private" type="checkbox" defaultChecked={data.private !== false} />Management only</label></> : <div className="wide"><h3>{valueString(data.title)}</h3><p>{valueString(data.summary)}</p><p className="meta">{valueString(data.department)} · {valueString(data.workflow)}</p></div>}
    <label>Status<select name="status" defaultValue={valueString(data.status) === "—" ? "Open" : valueString(data.status)}>{operationsStatuses.map((value) => <option key={value}>{value}</option>)}</select></label><label className="wide">Follow-up note<textarea name="note" placeholder="Record the result, blocker or next follow-up." /></label>
    <div className="form-actions wide"><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button>Save record</Button></div>
  </form></DialogContent></Dialog>;
}
