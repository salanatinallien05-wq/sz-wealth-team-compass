import { useMemo, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bell, Check, Clock3, Coffee, FilePenLine, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Empty, PageHeader, Panel, StatusPill, useWorkspace } from "@/components/command-center";
import {
  clockShift, markNotificationsRead, requestTimeCorrection, reviewShift, reviewTimeCorrection,
  saveKpiTemplate, saveWeeklyKpi, setShiftBreak, submitDailyKpi,
} from "@/lib/workspace.functions";
import {
  canReviewTime, dateTime, kpiRoles, localDateTime, netShiftMilliseconds, recordedBreakMinutes,
  scheduleText, type DailyKpiReport, type KpiQuestion, type KpiReport, type KpiTemplate,
  type Profile, type Shift, type TimeCorrection,
} from "@/lib/workspace-types";

function usePortalRefresh() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ["sz-workspace"] });
}

function PortalMetric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <section className="metric-card"><span>{label}</span><strong>{value}</strong><small>{detail}</small></section>;
}

function PortalRow({ title, detail, side }: { title: string; detail?: string; side?: React.ReactNode }) {
  return <div className="record-row"><div><strong>{title}</strong>{detail && <div className="meta">{detail}</div>}</div>{side}</div>;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "The action could not be completed.";
}

function expectedDailyHours(profile: Profile | null) {
  return profile ? profile.expectedWeeklyHours / Math.max(1, profile.schedule.days.length) : 8;
}

export function MyDashboardPage() {
  const workspace = useWorkspace();
  const markRead = useServerFn(markNotificationsRead);
  const refresh = usePortalRefresh();
  const mine = workspace.shifts.filter((shift) => shift.userId === workspace.userId);
  const weekStart = new Date(`${workspace.week.ending}T00:00:00Z`);
  weekStart.setUTCDate(weekStart.getUTCDate() - 4);
  const weekShifts = mine.filter((shift) => shift.out && Date.parse(shift.out) >= weekStart.getTime());
  const total = weekShifts.reduce((sum, shift) => sum + netShiftMilliseconds(shift), 0);
  const open = mine.find((shift) => !shift.out);
  const weekly = workspace.weeklyKpis.filter((report) => report.userId === workspace.userId);
  const daily = mine.filter((shift) => shift.kpiStatus === "Submitted");
  const pendingDaily = mine.filter((shift) => shift.out && shift.kpiStatus === "Pending");
  const unread = workspace.notifications.filter((item) => !item.readAt);
  async function readAll() {
    try { await markRead(); await refresh(); toast.success("Alerts marked as read."); }
    catch (error) { toast.error(errorMessage(error)); }
  }
  return <>
    <PageHeader title="My dashboard" description={`${workspace.me?.name || workspace.name} · punch times use your device’s local time zone; company deadlines remain Eastern.`} />
    <div className="metric-grid">
      <PortalMetric label="Net hours this week" value={(total / 3_600_000).toFixed(2)} detail={`Recorded unpaid breaks removed${open ? " · currently clocked in" : ""}`} />
      <PortalMetric label="Expected weekly hours" value={workspace.me ? String(workspace.me.expectedWeeklyHours) : "40"} detail="Confirmed team target; no overtime calculation enabled" />
      <PortalMetric label="Daily KPI reports" value={String(daily.length)} detail={`${pendingDaily.length} pending after clock-out`} />
      <PortalMetric label="Weekly KPI" value={weekly.some((report) => report.ending === workspace.week.ending) ? "Submitted" : "Not yet"} detail={`Due Friday 6 p.m. ET · ${workspace.week.ending}`} />
    </div>
    <div className="dashboard-grid">
      <Panel title="Profile">{workspace.me ? <div className="profile-details">{[["Role", workspace.me.title], ["Department", workspace.me.department], ["Access", workspace.me.access === "owner" ? "Owner" : workspace.me.access === "manager" ? "Manager" : "Team member"], ["KPI form", workspace.me.kpiRole], ["Start date", workspace.me.startDate || "Not entered"], ["Schedule", scheduleText(workspace.me)]].map(([label, value]) => <PortalRow key={label} title={String(label)} side={<span>{value}</span>} />)}</div> : <Empty>Your profile has not been filled in yet. The owner adds roles, schedules and start dates under People & access.</Empty>}</Panel>
      <Panel title="Alerts" action={unread.length ? <Button size="sm" variant="ghost" onClick={readAll}>Mark all read</Button> : undefined}>{workspace.notifications.length ? workspace.notifications.slice(0, 6).map((item) => <PortalRow key={item.id} title={`${item.readAt ? "" : "• "}${item.title}`} detail={`${item.body} · ${localDateTime(item.createdAt)}`} side={<Button size="sm" variant="ghost" asChild><Link to={item.href}>Open</Link></Button>} />) : <Empty>No time or KPI alerts yet.</Empty>}</Panel>
      <Panel title="Recent shifts" action={<Link className="panel-link" to="/shifts">Time clock <Clock3 /></Link>}>{mine.length ? mine.slice(0, 6).map((shift) => <PortalRow key={shift.id} title={localDateTime(shift.in)} detail={shift.out ? `Out ${localDateTime(shift.out)} · ${recordedBreakMinutes(shift).toFixed(0)} min unpaid break` : "Still clocked in"} side={shift.out ? `${(netShiftMilliseconds(shift) / 3_600_000).toFixed(2)} h` : <StatusPill value="Open" />} />) : <Empty>No shifts recorded yet.</Empty>}</Panel>
      <Panel title="KPI history" action={<Link className="panel-link" to="/kpis">Weekly KPIs <Clock3 /></Link>}>{weekly.length || daily.length || pendingDaily.length ? <>{pendingDaily.slice(0, 3).map((shift) => <PortalRow key={shift.id} title={`Daily pending · ${localDateTime(shift.out)}`} detail="Clock-out is saved; submit the report when ready." side={<StatusPill value="Pending" />} />)}{weekly.slice(0, 3).map((report) => <PortalRow key={report.id} title={`Weekly · week ending ${report.ending}`} detail={`${report.completed} items · ${report.followUps} follow-ups`} side={<span className="meta">Weekly</span>} />)}{daily.slice(0, 4).map((shift) => <PortalRow key={shift.id} title={`Daily · ${localDateTime(shift.out)}`} detail={`${shift.kpi?.completed ?? 0} items · ${shift.kpi?.followUps ?? 0} follow-ups`} side={<span className="meta">Daily</span>} />)}</> : <Empty>No KPI reports yet.</Empty>}</Panel>
      <Panel title="Time-off requests"><Empty>Time-off requests and balances arrive with the time-off phase.</Empty></Panel>
    </div>
  </>;
}

function toLocalInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function dailyKpiFromForm(form: HTMLFormElement, template: KpiTemplate): DailyKpiReport {
  const values = new FormData(form);
  const completedWork = String(values.get("completedWork") ?? "");
  return {
    completed: Number(values.get("completed")), followUps: Number(values.get("followUps")), notes: completedWork,
    completedWork, pending: String(values.get("pending") ?? ""), blockers: String(values.get("blockers") ?? ""),
    support: String(values.get("support") ?? ""), role: template.role, templateVersion: template.version,
  };
}

function DailyKpiDialog({ shift, open, onOpenChange }: { shift: Shift; open: boolean; onOpenChange: (open: boolean) => void }) {
  const workspace = useWorkspace();
  const submit = useServerFn(submitDailyKpi);
  const refresh = usePortalRefresh();
  const [saving, setSaving] = useState(false);
  const template = workspace.kpiTemplates.find((item) => item.active && item.role === workspace.me?.kpiRole);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!template) return;
    setSaving(true);
    try {
      await submit({ data: { shiftId: shift.id, templateId: template.id, report: dailyKpiFromForm(event.currentTarget, template) } });
      await refresh(); onOpenChange(false); toast.success("Daily KPI submitted. The original clock-out time is unchanged.");
    } catch (error) { toast.error(errorMessage(error)); }
    finally { setSaving(false); }
  }
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="form-dialog wide-dialog"><DialogHeader><DialogTitle>{template?.title ?? "Daily KPI"}</DialogTitle><DialogDescription>Clock-out recorded at {localDateTime(shift.out)}. Closing this form leaves the punch saved and the KPI pending.</DialogDescription></DialogHeader>
    {template ? <form onSubmit={save} className="form-grid">{template.questions.map((question) => <label key={question.key} className={question.type === "textarea" ? "wide" : ""}>{question.label}{question.type === "number" ? <input name={question.key} type="number" min="0" step="1" required defaultValue={shift.kpi?.[question.key] as number | undefined} /> : <textarea name={question.key} required maxLength={2000} defaultValue={shift.kpi?.[question.key] as string | undefined} placeholder="Enter None if not applicable" />}</label>)}<div className="form-actions wide"><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Finish later</Button><Button disabled={saving}>{saving ? "Submitting…" : shift.kpiStatus === "Submitted" ? "Update daily KPI" : "Submit daily KPI"}</Button></div></form> : <Empty>No active KPI form is assigned to your role. Ask management to publish one.</Empty>}
  </DialogContent></Dialog>;
}

function CorrectionDialog({ shift, open, onOpenChange }: { shift: Shift; open: boolean; onOpenChange: (open: boolean) => void }) {
  const request = useServerFn(requestTimeCorrection);
  const refresh = usePortalRefresh();
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setSaving(true);
    try {
      await request({ data: { shiftId: shift.id, reason: String(values.get("reason") ?? ""), clockIn: String(values.get("clockIn") ?? "") || undefined, clockOut: String(values.get("clockOut") ?? "") || undefined, breakMinutes: Number(values.get("breakMinutes")) } });
      await refresh(); onOpenChange(false); toast.success("Correction requested. Original punches remain unchanged until approval.");
    } catch (error) { toast.error(errorMessage(error)); }
    finally { setSaving(false); }
  }
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="form-dialog"><DialogHeader><DialogTitle>Request a punch correction</DialogTitle><DialogDescription>Times use your device’s local time zone. The original values and your reason are retained for review.</DialogDescription></DialogHeader><form onSubmit={submit} className="form-grid">
    <label>Corrected clock-in<input name="clockIn" type="datetime-local" defaultValue={toLocalInput(shift.in)} /></label>
    <label>Corrected clock-out<input name="clockOut" type="datetime-local" defaultValue={toLocalInput(shift.out)} /></label>
    <label className="wide">Corrected total unpaid break (minutes)<input name="breakMinutes" type="number" min="0" max="1440" step="1" defaultValue={Math.round(recordedBreakMinutes(shift))} /></label>
    <label className="wide">Reason<textarea name="reason" required minLength={3} maxLength={1000} placeholder="Explain the missed punch or incorrect break." /></label>
    <div className="form-actions wide"><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button disabled={saving}>{saving ? "Sending…" : "Request correction"}</Button></div>
  </form></DialogContent></Dialog>;
}

function ShiftReviewDialog({ shift, open, onOpenChange }: { shift: Shift; open: boolean; onOpenChange: (open: boolean) => void }) {
  const review = useServerFn(reviewShift);
  const refresh = usePortalRefresh();
  const [note, setNote] = useState("");
  async function decide(decision: "Approved" | "Needs correction") {
    try { await review({ data: { shiftId: shift.id, decision, note } }); await refresh(); onOpenChange(false); toast.success(`Timesheet marked ${decision.toLowerCase()}.`); }
    catch (error) { toast.error(errorMessage(error)); }
  }
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent><DialogHeader><DialogTitle>Review {shift.name}’s timesheet</DialogTitle><DialogDescription>{localDateTime(shift.in)} to {localDateTime(shift.out)} · {(netShiftMilliseconds(shift) / 3_600_000).toFixed(2)} net hours · {recordedBreakMinutes(shift).toFixed(0)} break minutes.</DialogDescription></DialogHeader><label>Review note<textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} placeholder="Required when requesting a correction" /></label><div className="form-actions"><Button variant="outline" onClick={() => decide("Needs correction")}><X />Needs correction</Button><Button onClick={() => decide("Approved")}><Check />Approve time</Button></div></DialogContent></Dialog>;
}

function CorrectionReviewDialog({ correction, open, onOpenChange }: { correction: TimeCorrection; open: boolean; onOpenChange: (open: boolean) => void }) {
  const workspace = useWorkspace();
  const review = useServerFn(reviewTimeCorrection);
  const refresh = usePortalRefresh();
  const [note, setNote] = useState("");
  const shift = workspace.shifts.find((item) => item.id === correction.shiftId);
  async function decide(decision: "Approved" | "Denied") {
    try { await review({ data: { correctionId: correction.id, decision, note } }); await refresh(); onOpenChange(false); toast.success(`Correction ${decision.toLowerCase()}.`); }
    catch (error) { toast.error(errorMessage(error)); }
  }
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="form-dialog"><DialogHeader><DialogTitle>Review punch correction</DialogTitle><DialogDescription>{shift?.name ?? "Team member"} · requested {localDateTime(correction.createdAt)}</DialogDescription></DialogHeader>
    <div className="audit-grid"><section><h3>Original</h3><p>In: {localDateTime(correction.original.clockIn)}</p><p>Out: {localDateTime(correction.original.clockOut)}</p><p>Break: {correction.original.correctedBreakMinutes ?? (shift ? recordedBreakMinutes(shift).toFixed(0) : "Recorded events")} min</p></section><section><h3>Requested</h3><p>In: {localDateTime(correction.proposedClockIn ?? correction.original.clockIn)}</p><p>Out: {localDateTime(correction.proposedClockOut ?? correction.original.clockOut)}</p><p>Break: {correction.proposedBreakMinutes ?? correction.original.correctedBreakMinutes ?? "Unchanged"} min</p></section></div>
    <p><strong>Reason:</strong> {correction.reason}</p><label>Review note<textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} /></label>{correction.status === "Pending" ? <div className="form-actions"><Button variant="outline" onClick={() => decide("Denied")}><X />Deny</Button><Button onClick={() => decide("Approved")}><Check />Approve and apply</Button></div> : <StatusPill value={correction.status} />}
  </DialogContent></Dialog>;
}

export function ShiftsPage() {
  const workspace = useWorkspace();
  const clock = useServerFn(clockShift);
  const changeBreak = useServerFn(setShiftBreak);
  const refresh = usePortalRefresh();
  const [kpiShiftId, setKpiShiftId] = useState<string | null>(null);
  const [correctionShiftId, setCorrectionShiftId] = useState<string | null>(null);
  const [reviewShiftId, setReviewShiftId] = useState<string | null>(null);
  const [reviewCorrectionId, setReviewCorrectionId] = useState<string | null>(null);
  const active = workspace.shifts.find((shift) => shift.userId === workspace.userId && !shift.out);
  const activeBreak = active?.breaks.find((item) => !item.endedAt);
  const kpiShift = workspace.shifts.find((shift) => shift.id === kpiShiftId);
  const correctionShift = workspace.shifts.find((shift) => shift.id === correctionShiftId);
  const reviewedShift = workspace.shifts.find((shift) => shift.id === reviewShiftId);
  const reviewedCorrection = workspace.corrections.find((item) => item.id === reviewCorrectionId);
  async function clockIn() { try { await clock({ data: { out: false } }); await refresh(); toast.success("Clock-in recorded."); } catch (error) { toast.error(errorMessage(error)); } }
  async function clockOut() {
    try { const result = await clock({ data: { out: true } }); await refresh(); setKpiShiftId(result.shiftId); toast.success("Clock-out recorded. Daily KPI is pending until submitted."); }
    catch (error) { toast.error(errorMessage(error)); await refresh(); }
  }
  async function toggleBreak() { try { await changeBreak({ data: { start: !activeBreak } }); await refresh(); toast.success(activeBreak ? "Break ended." : "Unpaid break started."); } catch (error) { toast.error(errorMessage(error)); } }
  return <>
    <PageHeader title="Time clock" description="Exact punches and unpaid breaks are saved under your signed-in identity. Displayed times use your local time zone." />
    <div className="metric-grid"><PortalMetric label="Your status" value={active ? activeBreak ? "On break" : "Clocked in" : "Clocked out"} detail={active ? `In ${localDateTime(active.in)}` : "Start a shift when you begin work"} /><PortalMetric label="Pending daily KPIs" value={String(workspace.shifts.filter((shift) => shift.userId === workspace.userId && shift.out && shift.kpiStatus === "Pending").length)} detail="Clock-out remains saved while pending" /><PortalMetric label="Pending corrections" value={String(workspace.corrections.filter((item) => item.userId === workspace.userId && item.status === "Pending").length)} detail="Original punches stay unchanged" /><PortalMetric label="Time review" value={workspace.manager ? "Team access" : "Personal"} detail={workspace.manager ? "Self-approval is always blocked" : "Management reviews your saved time"} /></div>
    <Panel title="Your shift"><PortalRow title={active ? activeBreak ? "Unpaid break in progress" : "Clocked in" : "Clocked out"} detail={activeBreak ? `Break started ${localDateTime(activeBreak.startedAt)}` : active ? `Clocked in ${localDateTime(active.in)}` : workspace.name} side={<div className="heading-actions">{active && <Button variant="outline" onClick={toggleBreak}><Coffee />{activeBreak ? "End break" : "Start unpaid break"}</Button>}<Button onClick={active ? clockOut : clockIn}><Clock3 />{active ? "Clock out now" : "Clock in"}</Button></div>} /></Panel>
    <Panel title="Timesheets" className="spaced-panel"><div className="table-wrap">{workspace.shifts.length ? <table><thead><tr><th>Team member</th><th>Clock in</th><th>Clock out</th><th>Unpaid breaks</th><th>Net hours</th><th>Daily KPI</th><th>Time review</th><th>Actions</th></tr></thead><tbody>{workspace.shifts.map((shift) => {
      const own = shift.userId === workspace.userId;
      const profile = workspace.profiles.find((item) => item.userId === shift.userId) ?? null;
      const netHours = netShiftMilliseconds(shift) / 3_600_000;
      const extra = Boolean(shift.out && netHours > expectedDailyHours(profile));
      return <tr key={shift.id}><td>{shift.name}{own ? " (you)" : ""}</td><td>{localDateTime(shift.in)}</td><td>{localDateTime(shift.out)}</td><td>{shift.breaks.length ? <>{shift.breaks.map((item) => <div className="meta" key={item.id}>{localDateTime(item.startedAt)} – {localDateTime(item.endedAt)}</div>)}<strong>{recordedBreakMinutes(shift).toFixed(0)} min total</strong></> : "0 min"}</td><td>{shift.out ? `${netHours.toFixed(2)} h` : "—"}{extra && <div className="flag">Above daily target · review, not overtime</div>}</td><td><StatusPill value={shift.kpiStatus} /></td><td><StatusPill value={shift.reviewStatus} />{shift.reviewNote && <div className="meta">{shift.reviewNote}</div>}</td><td className="table-actions">{own && shift.out && shift.kpiStatus === "Pending" && <Button size="sm" onClick={() => setKpiShiftId(shift.id)}>Submit KPI</Button>}{own && <Button size="sm" variant="outline" onClick={() => setCorrectionShiftId(shift.id)}>Request correction</Button>}{canReviewTime(workspace, shift.userId) && <Button size="sm" variant="outline" onClick={() => setReviewShiftId(shift.id)}>Review</Button>}</td></tr>;
    })}</tbody></table> : <Empty>No shifts recorded.</Empty>}</div></Panel>
    <Panel title="Correction requests & audit" className="spaced-panel"><div className="table-wrap">{workspace.corrections.length ? <table><thead><tr><th>Team member</th><th>Requested</th><th>Reason</th><th>Status</th><th>Reviewer / decision</th><th>Details</th></tr></thead><tbody>{workspace.corrections.map((item) => { const shift = workspace.shifts.find((entry) => entry.id === item.shiftId); return <tr key={item.id}><td>{shift?.name ?? "Team member"}</td><td>{localDateTime(item.createdAt)}</td><td className="notes-cell">{item.reason}</td><td><StatusPill value={item.status} /></td><td>{item.reviewedAt ? <>{localDateTime(item.reviewedAt)}<div className="meta">{item.reviewNote || "No review note"}</div></> : "Awaiting review"}</td><td><Button size="sm" variant="outline" onClick={() => setReviewCorrectionId(item.id)}>{item.status === "Pending" && canReviewTime(workspace, item.userId) ? "Review" : "View audit"}</Button></td></tr>; })}</tbody></table> : <Empty>No correction requests.</Empty>}</div></Panel>
    {kpiShift && <DailyKpiDialog key={`${kpiShift.id}-${kpiShift.version}`} shift={kpiShift} open onOpenChange={(open) => !open && setKpiShiftId(null)} />}
    {correctionShift && <CorrectionDialog key={correctionShift.id} shift={correctionShift} open onOpenChange={(open) => !open && setCorrectionShiftId(null)} />}
    {reviewedShift && <ShiftReviewDialog shift={reviewedShift} open onOpenChange={(open) => !open && setReviewShiftId(null)} />}
    {reviewedCorrection && <CorrectionReviewDialog correction={reviewedCorrection} open onOpenChange={(open) => !open && setReviewCorrectionId(null)} />}
  </>;
}

function WeeklyKpiFields({ values }: { values?: KpiReport | undefined }) {
  return <div className="form-grid"><label>Work items completed<input name="completed" type="number" min="0" step="1" required defaultValue={values?.completed} /></label><label>Follow-ups completed<input name="followUps" type="number" min="0" step="1" required defaultValue={values?.followUps} /></label><label className="wide">Results, blockers, and next actions<textarea name="notes" required maxLength={2000} defaultValue={values?.notes} /></label></div>;
}

function KpiTemplateDialog({ template, open, onOpenChange }: { template: KpiTemplate; open: boolean; onOpenChange: (open: boolean) => void }) {
  const save = useServerFn(saveKpiTemplate);
  const refresh = usePortalRefresh();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const questions: KpiQuestion[] = template.questions.map((question) => ({ ...question, label: String(values.get(question.key) ?? ""), required: true }));
    try { await save({ data: { role: template.role, questions } }); await refresh(); onOpenChange(false); toast.success(`${template.role} KPI form published as a new version.`); }
    catch (error) { toast.error(errorMessage(error)); }
  }
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="form-dialog"><DialogHeader><DialogTitle>Edit {template.role} KPI form</DialogTitle><DialogDescription>Publishing creates a new version. Existing reports keep the version used at submission.</DialogDescription></DialogHeader><form onSubmit={submit} className="form-grid">{template.questions.map((question) => <label className="wide" key={question.key}>{question.type === "number" ? "Number question" : "Written question"}<input name={question.key} required maxLength={140} defaultValue={question.label} /></label>)}<div className="form-actions wide"><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button>Publish new version</Button></div></form></DialogContent></Dialog>;
}

export function KpisPage() {
  const workspace = useWorkspace();
  const save = useServerFn(saveWeeklyKpi);
  const refresh = usePortalRefresh();
  const [editingRole, setEditingRole] = useState<string | null>(null);
  const mine = workspace.weeklyKpis.find((report) => report.userId === workspace.userId && report.ending === workspace.week.ending);
  const daily = workspace.shifts.filter((shift) => shift.kpiStatus === "Submitted");
  const pending = workspace.shifts.filter((shift) => shift.out && shift.kpiStatus === "Pending");
  const editing = workspace.kpiTemplates.find((item) => item.active && item.role === editingRole);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    try { await save({ data: { completed: Number(values.get("completed")), followUps: Number(values.get("followUps")), notes: String(values.get("notes") ?? ""), ending: workspace.week.ending } }); await refresh(); toast.success("Weekly KPI report saved."); }
    catch (error) { toast.error(errorMessage(error)); }
  }
  return <>
    <PageHeader title="Daily & weekly KPIs" description="Daily forms follow each role. Weekly reports are due Friday at 6 p.m. Eastern; punch times remain separate." />
    <Panel title={`Weekly report · week ending ${workspace.week.ending}`}><form key={mine?.at ?? "new"} onSubmit={submit}><WeeklyKpiFields values={mine} /><div className="form-actions"><Button>{mine ? "Update weekly report" : "Submit weekly KPIs"}</Button></div></form></Panel>
    {workspace.manager && <Panel title="Role KPI forms" className="spaced-panel"><div className="template-grid">{kpiRoles.map((role) => { const template = workspace.kpiTemplates.find((item) => item.active && item.role === role); return <div className="template-card" key={role}><strong>{role}</strong><span>{template ? `Version ${template.version} · ${template.questions.length} questions` : "No active form"}</span>{template && <Button size="sm" variant="outline" onClick={() => setEditingRole(role)}><FilePenLine />Edit questions</Button>}</div>; })}</div></Panel>}
    <Panel title="Pending daily KPIs" className="spaced-panel">{pending.length ? pending.map((shift) => <PortalRow key={shift.id} title={shift.name} detail={`Clocked out ${localDateTime(shift.out)} · punch saved`} side={<StatusPill value="Pending" />} />) : <Empty>No pending daily reports.</Empty>}</Panel>
    <Panel title="Daily submissions" className="spaced-panel"><div className="table-wrap">{daily.length ? <table><thead><tr><th>Team member</th><th>Clock-out</th><th>Form</th><th>Completed</th><th>Follow-ups</th><th>Pending / blockers / support</th></tr></thead><tbody>{daily.map((shift) => <tr key={shift.id}><td>{shift.name}</td><td>{localDateTime(shift.out)}</td><td>{shift.kpi?.role ?? "Legacy"} · v{shift.kpi?.templateVersion ?? 1}</td><td>{shift.kpi?.completed ?? 0}</td><td>{shift.kpi?.followUps ?? 0}</td><td className="notes-cell"><strong>Done:</strong> {shift.kpi?.completedWork || shift.kpi?.notes}<br /><strong>Pending:</strong> {shift.kpi?.pending || "—"}<br /><strong>Blocked:</strong> {shift.kpi?.blockers || "—"}<br /><strong>Support:</strong> {shift.kpi?.support || "—"}</td></tr>)}</tbody></table> : <Empty>No daily reports submitted.</Empty>}</div></Panel>
    <Panel title="Weekly submissions" className="spaced-panel"><div className="table-wrap">{workspace.weeklyKpis.length ? <table><thead><tr><th>Team member</th><th>Week ending</th><th>Work items</th><th>Follow-ups</th><th>Results and next actions</th></tr></thead><tbody>{workspace.weeklyKpis.map((report) => <tr key={report.id}><td>{report.name}</td><td>{report.ending}</td><td>{report.completed}</td><td>{report.followUps}</td><td className="notes-cell">{report.notes}</td></tr>)}</tbody></table> : <Empty>No weekly reports submitted.</Empty>}</div></Panel>
    {editing && <KpiTemplateDialog template={editing} open onOpenChange={(open) => !open && setEditingRole(null)} />}
  </>;
}
