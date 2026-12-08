CREATE TYPE public.app_role AS ENUM ('owner', 'manager', 'employee');
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE, full_name text NOT NULL, title text NOT NULL, department text NOT NULL, kpi_role text NOT NULL,
  start_date date, schedule_days text[] NOT NULL DEFAULT ARRAY['Mon','Tue','Wed','Thu','Fri'],
  shift_start time NOT NULL DEFAULT '09:00', shift_end time NOT NULL DEFAULT '17:00',
  break_minutes integer NOT NULL DEFAULT 60 CHECK (break_minutes BETWEEN 0 AND 180),
  expected_weekly_hours numeric(6,2) NOT NULL DEFAULT 35, active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), profile_id uuid UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE, email text, role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(), UNIQUE (user_id, role)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
CREATE TABLE public.pay_rates (
  profile_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  rate_type text NOT NULL CHECK (rate_type IN ('hourly','contractor')),
  amount numeric(12,2) NOT NULL CHECK (amount >= 0), updated_by uuid, updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pay_rates TO authenticated;
GRANT ALL ON public.pay_rates TO service_role;
CREATE TABLE public.workspace_settings (
  id text PRIMARY KEY, require_profile boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.workspace_settings TO authenticated;
GRANT ALL ON public.workspace_settings TO service_role;
CREATE TABLE public.workspace_records (
  id text PRIMARY KEY, section text NOT NULL, data jsonb NOT NULL DEFAULT '{}'::jsonb,
  version integer NOT NULL DEFAULT 1, owner_only boolean NOT NULL DEFAULT false,
  manager_only boolean NOT NULL DEFAULT false, created_by uuid, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX workspace_records_section_idx ON public.workspace_records(section);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workspace_records TO authenticated;
GRANT ALL ON public.workspace_records TO service_role;
CREATE TABLE public.shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, user_name text NOT NULL,
  clock_in timestamptz NOT NULL DEFAULT now(), clock_out timestamptz, daily_kpi jsonb, version integer NOT NULL DEFAULT 1
);
CREATE INDEX shifts_user_idx ON public.shifts(user_id, clock_in DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shifts TO authenticated;
GRANT ALL ON public.shifts TO service_role;
CREATE TABLE public.weekly_kpis (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, user_name text NOT NULL,
  week_ending date NOT NULL, completed integer NOT NULL CHECK (completed >= 0),
  follow_ups integer NOT NULL CHECK (follow_ups >= 0), notes text NOT NULL,
  submitted_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id, week_ending)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.weekly_kpis TO authenticated;
GRANT ALL ON public.weekly_kpis TO service_role;
CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), channel text NOT NULL, recipient_id uuid,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 3000), author_id uuid NOT NULL,
  author_name text NOT NULL, sent_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX messages_channel_idx ON public.messages(channel, sent_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;
CREATE TABLE public.message_receipts (
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE, user_id uuid NOT NULL,
  user_name text NOT NULL, read_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(message_id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.message_receipts TO authenticated;
GRANT ALL ON public.message_receipts TO service_role;
CREATE TABLE public.presence (
  user_id uuid PRIMARY KEY, user_name text NOT NULL, active_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.presence TO authenticated;
GRANT ALL ON public.presence TO service_role;
CREATE TABLE public.operations_access (
  email text PRIMARY KEY, departments text[] NOT NULL DEFAULT '{}', updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.operations_access TO authenticated;
GRANT ALL ON public.operations_access TO service_role;
CREATE TABLE public.operations_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), data jsonb NOT NULL, private boolean NOT NULL DEFAULT true,
  version integer NOT NULL DEFAULT 1, updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.operations_items TO authenticated;
GRANT ALL ON public.operations_items TO service_role;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
CREATE OR REPLACE FUNCTION public.is_owner()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(auth.uid(), 'owner')
$$;
REVOKE EXECUTE ON FUNCTION public.is_owner() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_owner() TO authenticated, service_role;
CREATE OR REPLACE FUNCTION public.has_workspace_access()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_owner() OR NOT COALESCE((SELECT require_profile FROM public.workspace_settings WHERE id='portal'), false)
    OR EXISTS (SELECT 1 FROM public.profiles WHERE user_id=auth.uid() AND active)
$$;
REVOKE EXECUTE ON FUNCTION public.has_workspace_access() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_workspace_access() TO authenticated, service_role;
CREATE OR REPLACE FUNCTION public.link_auth_user(_user_id uuid, _email text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE normalized text := lower(trim(_email));
BEGIN
  IF _user_id IS NULL OR normalized IS NULL OR normalized='' THEN RETURN; END IF;
  UPDATE public.profiles SET user_id=_user_id, updated_at=now()
    WHERE lower(email)=normalized AND (user_id IS NULL OR user_id=_user_id);
  UPDATE public.user_roles SET user_id=_user_id, email=normalized
    WHERE profile_id IN (SELECT id FROM public.profiles WHERE user_id=_user_id);
END $$;
REVOKE EXECUTE ON FUNCTION public.link_auth_user(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.link_auth_user(uuid, text) TO service_role;
CREATE OR REPLACE FUNCTION public.ensure_current_user()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
  PERFORM public.link_auth_user(auth.uid(), auth.jwt()->>'email');
END $$;
REVOKE EXECUTE ON FUNCTION public.ensure_current_user() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.ensure_current_user() TO authenticated;
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN PERFORM public.link_auth_user(NEW.id, NEW.email); RETURN NEW; END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();
CREATE OR REPLACE FUNCTION public.get_team_directory()
RETURNS TABLE(full_name text, title text, department text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT full_name,title,department FROM public.profiles WHERE active ORDER BY full_name
$$;
REVOKE EXECUTE ON FUNCTION public.get_team_directory() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_team_directory() TO authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pay_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_kpis ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.presence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operations_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operations_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_read ON public.profiles FOR SELECT TO authenticated USING (public.has_workspace_access() AND (user_id=auth.uid() OR public.is_owner() OR public.has_role(auth.uid(),'manager')));
CREATE POLICY profiles_owner_insert ON public.profiles FOR INSERT TO authenticated WITH CHECK (public.is_owner());
CREATE POLICY profiles_owner_update ON public.profiles FOR UPDATE TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());
CREATE POLICY profiles_owner_delete ON public.profiles FOR DELETE TO authenticated USING (public.is_owner());
CREATE POLICY roles_read ON public.user_roles FOR SELECT TO authenticated USING (user_id=auth.uid() OR public.is_owner() OR public.has_role(auth.uid(),'manager'));
CREATE POLICY roles_owner_insert ON public.user_roles FOR INSERT TO authenticated WITH CHECK (public.is_owner());
CREATE POLICY roles_owner_update ON public.user_roles FOR UPDATE TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());
CREATE POLICY roles_owner_delete ON public.user_roles FOR DELETE TO authenticated USING (public.is_owner());
CREATE POLICY rates_owner_select ON public.pay_rates FOR SELECT TO authenticated USING (public.is_owner());
CREATE POLICY rates_owner_insert ON public.pay_rates FOR INSERT TO authenticated WITH CHECK (public.is_owner());
CREATE POLICY rates_owner_update ON public.pay_rates FOR UPDATE TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());
CREATE POLICY rates_owner_delete ON public.pay_rates FOR DELETE TO authenticated USING (public.is_owner());
CREATE POLICY settings_read ON public.workspace_settings FOR SELECT TO authenticated USING (public.has_workspace_access());
CREATE POLICY settings_owner_insert ON public.workspace_settings FOR INSERT TO authenticated WITH CHECK (public.is_owner());
CREATE POLICY settings_owner_update ON public.workspace_settings FOR UPDATE TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());
CREATE POLICY records_read ON public.workspace_records FOR SELECT TO authenticated USING (public.has_workspace_access() AND (public.is_owner() OR (NOT owner_only AND (NOT manager_only OR public.has_role(auth.uid(),'manager')))));
CREATE POLICY records_insert ON public.workspace_records FOR INSERT TO authenticated WITH CHECK (public.has_workspace_access() AND (public.is_owner() OR (NOT owner_only AND (NOT manager_only OR public.has_role(auth.uid(),'manager')))));
CREATE POLICY records_update ON public.workspace_records FOR UPDATE TO authenticated USING (public.has_workspace_access() AND (public.is_owner() OR (NOT owner_only AND (NOT manager_only OR public.has_role(auth.uid(),'manager'))))) WITH CHECK (public.has_workspace_access() AND (public.is_owner() OR (NOT owner_only AND (NOT manager_only OR public.has_role(auth.uid(),'manager')))));
CREATE POLICY records_delete ON public.workspace_records FOR DELETE TO authenticated USING (public.is_owner());
CREATE POLICY shifts_read ON public.shifts FOR SELECT TO authenticated USING (public.has_workspace_access() AND (user_id=auth.uid() OR public.is_owner() OR public.has_role(auth.uid(),'manager')));
CREATE POLICY shifts_insert ON public.shifts FOR INSERT TO authenticated WITH CHECK (public.has_workspace_access() AND user_id=auth.uid());
CREATE POLICY shifts_update ON public.shifts FOR UPDATE TO authenticated USING (public.has_workspace_access() AND (user_id=auth.uid() OR public.is_owner() OR public.has_role(auth.uid(),'manager'))) WITH CHECK (public.has_workspace_access() AND (user_id=auth.uid() OR public.is_owner() OR public.has_role(auth.uid(),'manager')));
CREATE POLICY shifts_owner_delete ON public.shifts FOR DELETE TO authenticated USING (public.is_owner());
CREATE POLICY weekly_read ON public.weekly_kpis FOR SELECT TO authenticated USING (public.has_workspace_access() AND (user_id=auth.uid() OR public.is_owner() OR public.has_role(auth.uid(),'manager')));
CREATE POLICY weekly_insert ON public.weekly_kpis FOR INSERT TO authenticated WITH CHECK (public.has_workspace_access() AND user_id=auth.uid());
CREATE POLICY weekly_update ON public.weekly_kpis FOR UPDATE TO authenticated USING (public.has_workspace_access() AND user_id=auth.uid()) WITH CHECK (public.has_workspace_access() AND user_id=auth.uid());
CREATE POLICY weekly_owner_delete ON public.weekly_kpis FOR DELETE TO authenticated USING (public.is_owner());
CREATE POLICY messages_read ON public.messages FOR SELECT TO authenticated USING (public.has_workspace_access() AND ((channel='Direct' AND (author_id=auth.uid() OR recipient_id=auth.uid())) OR (channel<>'Direct' AND (channel<>'Billing' OR public.is_owner()))));
CREATE POLICY messages_insert ON public.messages FOR INSERT TO authenticated WITH CHECK (public.has_workspace_access() AND author_id=auth.uid() AND ((channel='Direct' AND recipient_id IS NOT NULL AND recipient_id<>auth.uid()) OR (channel<>'Direct' AND recipient_id IS NULL AND (channel<>'Billing' OR public.is_owner()))));
CREATE POLICY messages_owner_delete ON public.messages FOR DELETE TO authenticated USING (public.is_owner());
CREATE POLICY receipts_read ON public.message_receipts FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.messages m WHERE m.id=message_id));
CREATE POLICY receipts_insert ON public.message_receipts FOR INSERT TO authenticated WITH CHECK (user_id=auth.uid() AND EXISTS (SELECT 1 FROM public.messages m WHERE m.id=message_id AND m.author_id<>auth.uid()));
CREATE POLICY receipts_owner_delete ON public.message_receipts FOR DELETE TO authenticated USING (public.is_owner());
CREATE POLICY presence_read ON public.presence FOR SELECT TO authenticated USING (public.has_workspace_access());
CREATE POLICY presence_insert ON public.presence FOR INSERT TO authenticated WITH CHECK (public.has_workspace_access() AND user_id=auth.uid());
CREATE POLICY presence_update ON public.presence FOR UPDATE TO authenticated USING (public.has_workspace_access() AND user_id=auth.uid()) WITH CHECK (public.has_workspace_access() AND user_id=auth.uid());
CREATE POLICY ops_access_owner_select ON public.operations_access FOR SELECT TO authenticated USING (public.is_owner());
CREATE POLICY ops_access_owner_insert ON public.operations_access FOR INSERT TO authenticated WITH CHECK (public.is_owner());
CREATE POLICY ops_access_owner_update ON public.operations_access FOR UPDATE TO authenticated USING (public.is_owner()) WITH CHECK (public.is_owner());
CREATE POLICY ops_access_owner_delete ON public.operations_access FOR DELETE TO authenticated USING (public.is_owner());
CREATE POLICY ops_items_read ON public.operations_items FOR SELECT TO authenticated USING (public.has_workspace_access() AND (public.is_owner() OR (NOT private AND lower(data->>'assigneeEmail')=lower(auth.jwt()->>'email'))));
CREATE POLICY ops_items_owner_insert ON public.operations_items FOR INSERT TO authenticated WITH CHECK (public.is_owner());
CREATE POLICY ops_items_update ON public.operations_items FOR UPDATE TO authenticated USING (public.has_workspace_access() AND (public.is_owner() OR (NOT private AND lower(data->>'assigneeEmail')=lower(auth.jwt()->>'email')))) WITH CHECK (public.has_workspace_access() AND (public.is_owner() OR (NOT private AND lower(data->>'assigneeEmail')=lower(auth.jwt()->>'email'))));
CREATE POLICY ops_items_owner_delete ON public.operations_items FOR DELETE TO authenticated USING (public.is_owner());

INSERT INTO public.workspace_settings(id,require_profile) VALUES ('portal',false);
INSERT INTO public.profiles(id,email,full_name,title,department,kpi_role,expected_weekly_hours) VALUES
('00000000-0000-4000-8000-000000000001','cadetbattle@gmail.com','Shakivia Battle','Founder','Operations','Operations',35),
('00000000-0000-4000-8000-000000000002',NULL,'Eva','Operations Manager','Operations','Operations',35),
('00000000-0000-4000-8000-000000000003',NULL,'Yen','Billing admin','Admin Department','Billing',35),
('00000000-0000-4000-8000-000000000004',NULL,'Jane','Community admin','Community','Community',35),
('00000000-0000-4000-8000-000000000005',NULL,'Maxine','Credit dispute specialist','Maxine’s Dispute Team','Disputes',35),
('00000000-0000-4000-8000-000000000006',NULL,'Angelo','Credit dispute specialist','Maxine’s Dispute Team','Disputes',35),
('00000000-0000-4000-8000-000000000007',NULL,'Empris','Consultant','Consultant','Consultant',35),
('00000000-0000-4000-8000-000000000008',NULL,'Ally','Tech and automations','Tech','Tech',35);
INSERT INTO public.user_roles(profile_id,email,role) VALUES
('00000000-0000-4000-8000-000000000001','cadetbattle@gmail.com','owner'),
('00000000-0000-4000-8000-000000000002',NULL,'manager'),
('00000000-0000-4000-8000-000000000003',NULL,'employee'),
('00000000-0000-4000-8000-000000000004',NULL,'employee'),
('00000000-0000-4000-8000-000000000005',NULL,'employee'),
('00000000-0000-4000-8000-000000000006',NULL,'employee'),
('00000000-0000-4000-8000-000000000007',NULL,'employee'),
('00000000-0000-4000-8000-000000000008',NULL,'employee');
INSERT INTO public.workspace_records(id,section,data,owner_only,manager_only) VALUES
('baseline-0','baseline','{}',false,true),
('tasks-0','tasks',jsonb_build_object('name','Reconcile Skool MRR and tier counts','owner','Jane','status','Open'),true,false),
('tasks-1','tasks',jsonb_build_object('name','Verify partial refunds from COMMAS','owner','Ally','status','Open'),true,false),
('tasks-2','tasks',jsonb_build_object('name','Audit tracker approval before fulfillment','owner','Eva','status','Open'),false,false),
('tasks-3','tasks',jsonb_build_object('name','Confirm 2027 package pricing and terms','owner','Shakivia Battle','status','Open'),true,false),
('sops-0','sops',jsonb_build_object('name','Client onboarding','owner','Yen / Jane','status','Ready','steps',E'Verify COMMAS checkout or Skool membership and route to the matching queue\nConfirm GoHighLevel intake and Welcome stage\nSend DisputeFox onboarding invite and verify required documents there\nConfirm active credit monitoring and schedule initial call\nFollow up on incomplete onboarding within the seven-day window\nRecord tracker approval before assigning fulfillment'),false,false),
('sops-1','sops',jsonb_build_object('name','Billing & payment reconciliation','owner','Yen / Jane','status','Ready','steps',E'Match transaction ID, amount, date and status with processor\nReconcile COMMAS through Zapier and GoHighLevel\nReconcile Skool subscriptions in the Skool queue\nReview failed payment, grace period and suspension eligibility\nVerify refunds and partial refunds before updating the ledger\nDocument next action, owner and follow-up date'),false,false),
('sops-2','sops',jsonb_build_object('name','Dispute fulfillment','owner','Maxine / Angelo','status','Ready','steps',E'Verify tracker approval, billing, documents and monitoring\nReview report in DisputeFox and document the basis for each dispute\nPrepare letters using approved procedures and complete quality review\nLog round and submission date in DisputeFox\nSet the 30–45 day portal update and progress call follow-up'),false,false),
('sops-3','sops',jsonb_build_object('name','Customer support','owner','Operations','status','Ready','steps',E'Receive request through portal or 706-943-3726 during weekday support hours\nConfirm client reference and check active stage\nRoute billing by processor or fulfillment to the assigned specialist\nLog response and next follow-up in GoHighLevel\nClose once client has received the resolution'),false,false),
('sops-4','sops',jsonb_build_object('name','Corrective action','owner','Eva','status','Draft','steps',E'Record the incident, facts and process affected\nContain the issue and escalate to operations\nAssign corrective action, owner and deadline\nVerify completion and document follow-up'),false,false),
('sops-5','sops',jsonb_build_object('name','Backend audit','owner','Ally / Eva','status','Ready','steps',E'Check successful, failed and refund events from COMMAS through Zapier to GoHighLevel\nVerify partial refund tracking and transaction deduplication\nAudit GoHighLevel intake routing and DisputeFox handoffs\nCompare Skool roster with the Academy queue\nRecord failed runs, fixes, retest results and ownership'),false,false),
('automation-0','automation',jsonb_build_object('name','COMMAS payment success','system','COMMAS · Zapier · GoHighLevel','owner','Ally','status','Published · monitor','notes','Verify transaction ID, product, amount and Welcome routing.'),true,false),
('automation-1','automation',jsonb_build_object('name','COMMAS failed payments','system','COMMAS · Zapier · GoHighLevel','owner','Ally','status','Published · monitor'),true,false),
('automation-2','automation',jsonb_build_object('name','COMMAS refunds','system','COMMAS · Zapier · GoHighLevel','owner','Ally','status','Published · monitor'),true,false),
('automation-3','automation',jsonb_build_object('name','Partial refund reconciliation','system','COMMAS · Zapier Tables','owner','Ally','status','Needs verification'),true,false),
('automation-4','automation',jsonb_build_object('name','Credit Builder education nurture','system','GoHighLevel','owner','Ally','status','In progress','notes','Last reported at Day 50.'),false,false),
('automation-5','automation',jsonb_build_object('name','DisputeFox onboarding handoff','system','GoHighLevel · DisputeFox','owner','Ally','status','Needs verification'),false,false),
('offers-0','offers',jsonb_build_object('name','SZ Wealth Academy','type','Core offer','source','Skool','price',75,'status','Active','notes','Monthly tier. Confirm exact tier mix against billing.'),true,false),
('offers-1','offers',jsonb_build_object('name','SZ Wealth Academy $47 tier','type','Core offer','source','Skool','price',47,'status','Active'),true,false),
('offers-2','offers',jsonb_build_object('name','Credit repair packages','type','Core offer','source','COMMAS','status','Verify pricing','notes','Confirm the 2027 round counts, terms and approved rates.'),true,false),
('offers-3','offers',jsonb_build_object('name','Black Friday BOGO','type','Promotion','source','COMMAS','status','Historical','notes','Retained for performance review.'),true,false),
('offers-4','offers',jsonb_build_object('name','Business funding referrals','type','Integration','source','TBD','status','Planned'),true,false),
('offers-5','offers',jsonb_build_object('name','SZ Wealth Tax Solutions handoff','type','Integration','source','TBD','status','Planned'),true,false),
('opportunities-0','opportunities',jsonb_build_object('name','Paused client reactivation','audience','Paused or inactive clients','owner','Yen','status','Identify','notes','Segment by pause reason, consent and eligibility before outreach.'),true,false),
('opportunities-1','opportunities',jsonb_build_object('name','Academy retention','audience','Paying members','owner','Jane','status','Identify','notes','Review engagement, failed payments and at-risk memberships.'),true,false),
('opportunities-2','opportunities',jsonb_build_object('name','Business funding readiness','audience','Eligible credit repair clients','owner','Shakivia Battle','status','Identify','notes','Define readiness and partner handoff criteria.'),true,false),
('opportunities-3','opportunities',jsonb_build_object('name','Tax prep opt-in','audience','Existing clients who opt in','owner','Shakivia Battle','status','Identify','notes','Define secure handoff to SZ Wealth Tax Solutions.'),true,false);
INSERT INTO public.workspace_records(id,section,data,manager_only) VALUES
('team-0','team',jsonb_build_object('name','Shakivia Battle','role','Founder','area','Strategy and approvals','status','Confirmed'),true),
('team-1','team',jsonb_build_object('name','Eva','role','Operations manager','area','KPI reviews and escalation','status','Verify assignment'),true),
('team-2','team',jsonb_build_object('name','Yen','role','Billing admin','area','COMMAS and client calls','status','Verify assignment'),true),
('team-3','team',jsonb_build_object('name','Jane','role','Community admin','area','Skool-paid clients and engagement','status','Verify assignment'),true),
('team-4','team',jsonb_build_object('name','Maxine','role','Credit dispute specialist','area','DisputeFox fulfillment','status','Confirmed'),true),
('team-5','team',jsonb_build_object('name','Angelo','role','Credit dispute specialist','area','Dispute fulfillment','status','Confirmed'),true),
('team-6','team',jsonb_build_object('name','Empris','role','Consultant','area','Consultations and lead follow-up','status','Verify assignment'),true),
('team-7','team',jsonb_build_object('name','Ally','role','Tech and automations','area','GoHighLevel, Zapier and COMMAS','status','Verify assignment'),true);
