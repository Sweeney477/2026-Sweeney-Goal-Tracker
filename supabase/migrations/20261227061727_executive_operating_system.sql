-- Additive executive planning; existing goals and history remain intact.
CREATE TABLE public.executive_objectives (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  quarter_start date NOT NULL CHECK (extract(day from quarter_start)=1 AND extract(month from quarter_start) IN (1,4,7,10)),
  pillar text NOT NULL CHECK (pillar IN ('career','finance','health','innovation','life')),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 160),
  rationale text NOT NULL DEFAULT '' CHECK (length(rationale)<=2000),
  next_action text NOT NULL DEFAULT '' CHECK (length(next_action)<=1000),
  obstacle_plan text NOT NULL DEFAULT '' CHECK (length(obstacle_plan)<=1000),
  state text NOT NULL DEFAULT 'active' CHECK (state IN ('active','paused','closed')),
  confidence text NOT NULL DEFAULT 'unassessed' CHECK (confidence IN ('unassessed','on_track','at_risk')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, user_id)
);
CREATE INDEX executive_objectives_owner_quarter ON public.executive_objectives(user_id, quarter_start);
ALTER TABLE public.goals ADD COLUMN executive_objective_id uuid;
ALTER TABLE public.goals ADD CONSTRAINT goal_executive_objective_owner
  FOREIGN KEY (executive_objective_id, user_id) REFERENCES public.executive_objectives(id,user_id)
  DEFERRABLE INITIALLY DEFERRED;
CREATE INDEX goals_executive_objective_id ON public.goals(executive_objective_id) WHERE executive_objective_id IS NOT NULL;

CREATE TABLE public.executive_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  period text NOT NULL CHECK (period IN ('week','month','quarter')),
  period_start date NOT NULL,
  wins text NOT NULL CHECK (length(btrim(wins)) BETWEEN 1 AND 4000),
  adjust text NOT NULL CHECK (length(btrim(adjust)) BETWEEN 1 AND 4000),
  next_actions text NOT NULL CHECK (length(btrim(next_actions)) BETWEEN 1 AND 4000),
  if_then text NOT NULL DEFAULT '' CHECK (length(if_then)<=2000),
  feedback text NOT NULL DEFAULT '' CHECK (length(feedback)<=2000),
  note text NOT NULL DEFAULT '' CHECK (length(note)<=4000),
  planned_minutes integer CHECK (planned_minutes BETWEEN 0 AND 132480),
  actual_minutes integer CHECK (actual_minutes BETWEEN 0 AND 132480),
  total_minutes integer CHECK (total_minutes BETWEEN 0 AND 132480),
  revision integer NOT NULL DEFAULT 1 CHECK (revision>0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id,period,period_start),
  CHECK ((period='week' AND extract(isodow from period_start)=1)
      OR (period='month' AND extract(day from period_start)=1)
      OR (period='quarter' AND extract(day from period_start)=1 AND extract(month from period_start) IN (1,4,7,10))),
  CHECK (total_minutes IS NULL OR actual_minutes IS NULL OR actual_minutes<=total_minutes)
);
CREATE TABLE public.executive_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  occurred_on date NOT NULL,
  pillar text NOT NULL CHECK (pillar IN ('career','finance','health','innovation','life')),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 160),
  impact text NOT NULL CHECK (length(btrim(impact)) BETWEEN 1 AND 4000),
  evidence text NOT NULL DEFAULT '' CHECK (length(evidence)<=2000),
  lesson text NOT NULL DEFAULT '' CHECK (length(lesson)<=2000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX executive_evidence_owner_date ON public.executive_evidence(user_id, occurred_on DESC);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['executive_objectives','executive_reviews','executive_evidence']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated, PUBLIC',t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE ON public.%I TO authenticated',t);
    EXECUTE format('CREATE POLICY owner_select ON public.%I FOR SELECT TO authenticated USING (user_id = (select auth.uid()))',t);
    EXECUTE format('CREATE POLICY owner_insert ON public.%I FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()))',t);
    EXECUTE format('CREATE POLICY owner_update ON public.%I FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()))',t);
  END LOOP;
END $$;
-- Evidence entries can be removed if the owner needs to correct or remove private notes.
GRANT DELETE ON public.executive_evidence TO authenticated;
CREATE POLICY owner_delete ON public.executive_evidence FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
ALTER TABLE public.goals ADD CONSTRAINT executive_key_result_has_metric CHECK (
  executive_objective_id IS NULL OR
  (metric_mode IS NOT NULL AND metric_period IS NOT NULL AND metric_period='lifetime' AND start_date IS NOT NULL AND end_date IS NOT NULL)
);
-- The quarter is part of the result definition and must not drift on later edits.
REVOKE UPDATE ON public.executive_objectives FROM authenticated;
GRANT UPDATE (pillar,title,rationale,next_action,obstacle_plan,state,confidence) ON public.executive_objectives TO authenticated;
CREATE FUNCTION public.ensure_executive_key_result() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF NEW.executive_objective_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.executive_objectives o
    WHERE o.id=NEW.executive_objective_id AND o.user_id=NEW.user_id
      AND NEW.start_date=o.quarter_start
      AND NEW.end_date=(o.quarter_start + interval '3 months' - interval '1 day')::date
      AND (NEW.metric_mode <> 'count' OR NEW.metric_target <= (NEW.end_date - NEW.start_date + 1))
  ) THEN
    RAISE EXCEPTION 'Key result must match the objective quarter' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.ensure_executive_key_result() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER enforce_executive_key_result
  BEFORE INSERT OR UPDATE OF executive_objective_id, user_id, start_date, end_date, metric_mode, metric_target
  ON public.goals FOR EACH ROW EXECUTE FUNCTION public.ensure_executive_key_result();
