ALTER TABLE public.profiles ALTER COLUMN expected_weekly_hours SET DEFAULT 40;
UPDATE public.profiles SET expected_weekly_hours = 40, updated_at = now();

ALTER TABLE public.shifts
  ADD COLUMN review_status text NOT NULL DEFAULT 'Pending',
  ADD COLUMN reviewed_by uuid,
  ADD COLUMN reviewed_at timestamptz,
  ADD COLUMN review_note text NOT NULL DEFAULT '',
  ADD COLUMN kpi_status text NOT NULL DEFAULT 'Pending',
  ADD COLUMN kpi_submitted_at timestamptz,
  ADD COLUMN kpi_template_id uuid,
  ADD COLUMN kpi_template_version integer,
  ADD COLUMN corrected_break_minutes integer;
UPDATE public.shifts SET kpi_status = 'Submitted', kpi_submitted_at = clock_out WHERE daily_kpi IS NOT NULL;
ALTER TABLE public.shifts ADD CONSTRAINT shifts_review_status_check CHECK (review_status IN ('Pending', 'Approved', 'Needs correction'));
ALTER TABLE public.shifts ADD CONSTRAINT shifts_kpi_status_check CHECK (kpi_status IN ('Pending', 'Submitted'));
ALTER TABLE public.shifts ADD CONSTRAINT shifts_corrected_break_check CHECK (corrected_break_minutes IS NULL OR (corrected_break_minutes >= 0 AND corrected_break_minutes <= 1440));

CREATE TABLE public.kpi_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role text NOT NULL,
  version integer NOT NULL,
  title text NOT NULL,
  questions jsonb NOT NULL,
  active boolean NOT NULL DEFAULT true,
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (role, version)
);
GRANT SELECT, INSERT, UPDATE ON public.kpi_templates TO authenticated;
GRANT ALL ON public.kpi_templates TO service_role;
ALTER TABLE public.kpi_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY kpi_templates_read ON public.kpi_templates FOR SELECT TO authenticated USING (public.has_workspace_access());
CREATE POLICY kpi_templates_manager_insert ON public.kpi_templates FOR INSERT TO authenticated WITH CHECK (public.has_workspace_access() AND (public.is_owner() OR public.has_role(auth.uid(), 'manager')));
CREATE POLICY kpi_templates_manager_update ON public.kpi_templates FOR UPDATE TO authenticated USING (public.has_workspace_access() AND (public.is_owner() OR public.has_role(auth.uid(), 'manager'))) WITH CHECK (public.has_workspace_access() AND (public.is_owner() OR public.has_role(auth.uid(), 'manager')));
CREATE UNIQUE INDEX kpi_templates_one_active ON public.kpi_templates (role) WHERE active;
ALTER TABLE public.shifts ADD CONSTRAINT shifts_kpi_template_fkey FOREIGN KEY (kpi_template_id) REFERENCES public.kpi_templates(id);

INSERT INTO public.kpi_templates (role, version, title, questions) VALUES
('Disputes', 1, 'Disputes daily KPI', jsonb_build_array(
  jsonb_build_object('key','completed','label','Dispute rounds completed','type','number','required',true),
  jsonb_build_object('key','followUps','label','Client follow-ups completed','type','number','required',true),
  jsonb_build_object('key','completedWork','label','What dispute work got done?','type','textarea','required',true),
  jsonb_build_object('key','pending','label','What still needs follow-up?','type','textarea','required',true),
  jsonb_build_object('key','blockers','label','What is blocked?','type','textarea','required',true),
  jsonb_build_object('key','support','label','What support do you need?','type','textarea','required',true))),
('Admin', 1, 'Admin daily KPI', jsonb_build_array(
  jsonb_build_object('key','completed','label','Admin or onboarding items completed','type','number','required',true),
  jsonb_build_object('key','followUps','label','Follow-ups completed','type','number','required',true),
  jsonb_build_object('key','completedWork','label','What admin work got done?','type','textarea','required',true),
  jsonb_build_object('key','pending','label','What onboarding or admin work is pending?','type','textarea','required',true),
  jsonb_build_object('key','blockers','label','What is blocked?','type','textarea','required',true),
  jsonb_build_object('key','support','label','What support do you need?','type','textarea','required',true))),
('Consultant', 1, 'Consultant daily KPI', jsonb_build_array(
  jsonb_build_object('key','completed','label','Consultations or client starts completed','type','number','required',true),
  jsonb_build_object('key','followUps','label','Client follow-ups completed','type','number','required',true),
  jsonb_build_object('key','completedWork','label','What client work got done?','type','textarea','required',true),
  jsonb_build_object('key','pending','label','What client promises are pending?','type','textarea','required',true),
  jsonb_build_object('key','blockers','label','What is blocked?','type','textarea','required',true),
  jsonb_build_object('key','support','label','What support do you need?','type','textarea','required',true))),
('Billing', 1, 'Billing daily KPI', jsonb_build_array(
  jsonb_build_object('key','completed','label','Billing items completed','type','number','required',true),
  jsonb_build_object('key','followUps','label','Billing follow-ups completed','type','number','required',true),
  jsonb_build_object('key','completedWork','label','What billing work got done?','type','textarea','required',true),
  jsonb_build_object('key','pending','label','What still needs follow-up?','type','textarea','required',true),
  jsonb_build_object('key','blockers','label','What is blocked?','type','textarea','required',true),
  jsonb_build_object('key','support','label','What support do you need?','type','textarea','required',true))),
('Community', 1, 'Community daily KPI', jsonb_build_array(
  jsonb_build_object('key','completed','label','Community actions completed','type','number','required',true),
  jsonb_build_object('key','followUps','label','Member follow-ups completed','type','number','required',true),
  jsonb_build_object('key','completedWork','label','What community work got done?','type','textarea','required',true),
  jsonb_build_object('key','pending','label','What member needs are pending?','type','textarea','required',true),
  jsonb_build_object('key','blockers','label','What is blocked?','type','textarea','required',true),
  jsonb_build_object('key','support','label','What support do you need?','type','textarea','required',true))),
('Tech', 1, 'Tech daily KPI', jsonb_build_array(
  jsonb_build_object('key','completed','label','Technical or automation items completed','type','number','required',true),
  jsonb_build_object('key','followUps','label','Technical follow-ups completed','type','number','required',true),
  jsonb_build_object('key','completedWork','label','What technical work got done?','type','textarea','required',true),
  jsonb_build_object('key','pending','label','What fixes or checks are pending?','type','textarea','required',true),
  jsonb_build_object('key','blockers','label','What is blocked?','type','textarea','required',true),
  jsonb_build_object('key','support','label','What support do you need?','type','textarea','required',true))),
('Operations', 1, 'Operations daily KPI', jsonb_build_array(
  jsonb_build_object('key','completed','label','Operational reviews or items completed','type','number','required',true),
  jsonb_build_object('key','followUps','label','Team follow-ups completed','type','number','required',true),
  jsonb_build_object('key','completedWork','label','What operational work got done?','type','textarea','required',true),
  jsonb_build_object('key','pending','label','What escalations or reviews are pending?','type','textarea','required',true),
  jsonb_build_object('key','blockers','label','What is blocked?','type','textarea','required',true),
  jsonb_build_object('key','support','label','What support or owner decision do you need?','type','textarea','required',true)));

CREATE TABLE public.shift_breaks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shift_id uuid NOT NULL REFERENCES public.shifts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.shift_breaks TO authenticated;
GRANT UPDATE (ended_at) ON public.shift_breaks TO authenticated;
GRANT ALL ON public.shift_breaks TO service_role;
ALTER TABLE public.shift_breaks ENABLE ROW LEVEL SECURITY;
CREATE POLICY breaks_read ON public.shift_breaks FOR SELECT TO authenticated USING (public.has_workspace_access() AND (user_id = auth.uid() OR public.is_owner() OR public.has_role(auth.uid(), 'manager')));
CREATE POLICY breaks_insert ON public.shift_breaks FOR INSERT TO authenticated WITH CHECK (public.has_workspace_access() AND user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.shifts s WHERE s.id = shift_id AND s.user_id = auth.uid() AND s.clock_out IS NULL));
CREATE POLICY breaks_own_end ON public.shift_breaks FOR UPDATE TO authenticated USING (user_id = auth.uid() AND ended_at IS NULL) WITH CHECK (user_id = auth.uid());
CREATE INDEX shift_breaks_shift_idx ON public.shift_breaks (shift_id, started_at);
CREATE UNIQUE INDEX shift_breaks_one_open ON public.shift_breaks (user_id) WHERE ended_at IS NULL;

CREATE OR REPLACE FUNCTION public.protect_break_punch()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF OLD.ended_at IS NOT NULL AND NEW.ended_at IS DISTINCT FROM OLD.ended_at THEN
    RAISE EXCEPTION 'A completed break punch cannot be changed; request a correction.';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER protect_break_punch_trigger BEFORE UPDATE ON public.shift_breaks FOR EACH ROW EXECUTE FUNCTION public.protect_break_punch();

CREATE TABLE public.time_corrections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shift_id uuid NOT NULL REFERENCES public.shifts(id),
  user_id uuid NOT NULL,
  reason text NOT NULL,
  original_snapshot jsonb NOT NULL,
  proposed_clock_in timestamptz,
  proposed_clock_out timestamptz,
  proposed_break_minutes integer,
  status text NOT NULL DEFAULT 'Pending',
  reviewer_id uuid,
  reviewed_at timestamptz,
  review_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT time_corrections_status_check CHECK (status IN ('Pending', 'Approved', 'Denied')),
  CONSTRAINT time_corrections_break_check CHECK (proposed_break_minutes IS NULL OR (proposed_break_minutes >= 0 AND proposed_break_minutes <= 1440)),
  CONSTRAINT time_corrections_change_check CHECK (proposed_clock_in IS NOT NULL OR proposed_clock_out IS NOT NULL OR proposed_break_minutes IS NOT NULL)
);
GRANT SELECT, INSERT ON public.time_corrections TO authenticated;
GRANT ALL ON public.time_corrections TO service_role;
ALTER TABLE public.time_corrections ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.can_review_time(_target_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND auth.uid() <> _target_user_id AND (
    public.is_owner() OR (
      public.has_role(auth.uid(), 'manager') AND EXISTS (
        SELECT 1 FROM public.user_roles ur WHERE ur.user_id = _target_user_id AND ur.role = 'employee'
      )
    )
  );
$$;
REVOKE EXECUTE ON FUNCTION public.can_review_time(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_review_time(uuid) TO authenticated, service_role;

CREATE POLICY corrections_read ON public.time_corrections FOR SELECT TO authenticated USING (public.has_workspace_access() AND (user_id = auth.uid() OR public.can_review_time(user_id)));
CREATE POLICY corrections_insert ON public.time_corrections FOR INSERT TO authenticated WITH CHECK (public.has_workspace_access() AND user_id = auth.uid() AND status = 'Pending' AND reviewer_id IS NULL AND EXISTS (SELECT 1 FROM public.shifts s WHERE s.id = shift_id AND s.user_id = auth.uid()));
CREATE INDEX time_corrections_user_idx ON public.time_corrections (user_id, created_at DESC);
CREATE INDEX time_corrections_pending_idx ON public.time_corrections (status, created_at) WHERE status = 'Pending';

CREATE OR REPLACE FUNCTION public.prepare_time_correction()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _shift public.shifts%ROWTYPE;
BEGIN
  SELECT * INTO _shift FROM public.shifts WHERE id = NEW.shift_id;
  IF NOT FOUND OR _shift.user_id <> auth.uid() OR NEW.user_id <> auth.uid() THEN
    RAISE EXCEPTION 'You can request corrections only for your own shift.';
  END IF;
  IF length(trim(NEW.reason)) < 3 OR length(NEW.reason) > 1000 THEN
    RAISE EXCEPTION 'Add a correction reason between 3 and 1000 characters.';
  END IF;
  NEW.original_snapshot := jsonb_build_object('clockIn', _shift.clock_in, 'clockOut', _shift.clock_out, 'correctedBreakMinutes', _shift.corrected_break_minutes, 'version', _shift.version);
  NEW.status := 'Pending';
  NEW.reviewer_id := NULL;
  NEW.reviewed_at := NULL;
  NEW.review_note := '';
  IF coalesce(NEW.proposed_clock_in, _shift.clock_in) IS NOT NULL AND coalesce(NEW.proposed_clock_out, _shift.clock_out) IS NOT NULL AND coalesce(NEW.proposed_clock_out, _shift.clock_out) < coalesce(NEW.proposed_clock_in, _shift.clock_in) THEN
    RAISE EXCEPTION 'Clock-out must be after clock-in.';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER prepare_time_correction_trigger BEFORE INSERT ON public.time_corrections FOR EACH ROW EXECUTE FUNCTION public.prepare_time_correction();

CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  kind text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  href text NOT NULL DEFAULT '/my',
  dedupe_key text NOT NULL UNIQUE,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.notifications TO authenticated;
GRANT UPDATE (read_at) ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY notifications_read ON public.notifications FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY notifications_own_update ON public.notifications FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE INDEX notifications_user_idx ON public.notifications (user_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.protect_shift_punches()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF coalesce(current_setting('sz.allow_time_correction', true), '') <> 'on' AND
    (NEW.clock_in IS DISTINCT FROM OLD.clock_in OR (OLD.clock_out IS NOT NULL AND NEW.clock_out IS DISTINCT FROM OLD.clock_out)) THEN
    RAISE EXCEPTION 'Recorded punches cannot be changed directly; use an approved correction.';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER protect_shift_punches_trigger BEFORE UPDATE ON public.shifts FOR EACH ROW EXECUTE FUNCTION public.protect_shift_punches();
REVOKE UPDATE ON public.shifts FROM authenticated;
GRANT UPDATE (clock_out, daily_kpi, version, kpi_status, kpi_submitted_at, kpi_template_id, kpi_template_version) ON public.shifts TO authenticated;

CREATE OR REPLACE FUNCTION public.review_shift(_shift_id uuid, _decision text, _note text DEFAULT '')
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _shift public.shifts%ROWTYPE;
BEGIN
  IF _decision NOT IN ('Approved', 'Needs correction') THEN RAISE EXCEPTION 'Invalid review decision.'; END IF;
  IF _decision = 'Needs correction' AND length(trim(_note)) < 3 THEN RAISE EXCEPTION 'Add a review note.'; END IF;
  SELECT * INTO _shift FROM public.shifts WHERE id = _shift_id;
  IF NOT FOUND OR NOT public.can_review_time(_shift.user_id) THEN RAISE EXCEPTION 'You cannot review this timesheet.'; END IF;
  UPDATE public.shifts SET review_status = _decision, reviewed_by = auth.uid(), reviewed_at = now(), review_note = left(trim(_note), 1000), version = version + 1 WHERE id = _shift_id;
  INSERT INTO public.notifications (user_id, kind, title, body, href, dedupe_key) VALUES
    (_shift.user_id, 'time-review', 'Timesheet ' || lower(_decision), coalesce(nullif(trim(_note), ''), 'Your shift review status is now ' || _decision || '.'), '/shifts', 'shift-review:' || _shift_id::text || ':' || _decision);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.review_shift(uuid, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.review_shift(uuid, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.review_time_correction(_correction_id uuid, _decision text, _note text DEFAULT '')
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _correction public.time_corrections%ROWTYPE;
BEGIN
  IF _decision NOT IN ('Approved', 'Denied') THEN RAISE EXCEPTION 'Invalid review decision.'; END IF;
  SELECT * INTO _correction FROM public.time_corrections WHERE id = _correction_id FOR UPDATE;
  IF NOT FOUND OR NOT public.can_review_time(_correction.user_id) THEN RAISE EXCEPTION 'You cannot review this correction.'; END IF;
  IF _correction.status <> 'Pending' THEN RAISE EXCEPTION 'This correction has already been reviewed.'; END IF;
  UPDATE public.time_corrections SET status = _decision, reviewer_id = auth.uid(), reviewed_at = now(), review_note = left(trim(_note), 1000) WHERE id = _correction_id;
  IF _decision = 'Approved' THEN
    PERFORM set_config('sz.allow_time_correction', 'on', true);
    UPDATE public.shifts SET
      clock_in = coalesce(_correction.proposed_clock_in, clock_in),
      clock_out = coalesce(_correction.proposed_clock_out, clock_out),
      corrected_break_minutes = coalesce(_correction.proposed_break_minutes, corrected_break_minutes),
      review_status = 'Approved', reviewed_by = auth.uid(), reviewed_at = now(), review_note = left(trim(_note), 1000), version = version + 1
    WHERE id = _correction.shift_id;
  END IF;
  INSERT INTO public.notifications (user_id, kind, title, body, href, dedupe_key) VALUES
    (_correction.user_id, 'correction-review', 'Punch correction ' || lower(_decision), coalesce(nullif(trim(_note), ''), 'Your correction request was ' || lower(_decision) || '.'), '/shifts', 'correction-review:' || _correction_id::text);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.review_time_correction(uuid, text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.review_time_correction(uuid, text, text) TO authenticated, service_role;
