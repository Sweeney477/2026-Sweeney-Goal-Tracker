-- Add nullable goal metrics and owner-scoped daily readings. No existing data is removed.
ALTER TABLE public.goals
  ADD COLUMN metric_mode text,
  ADD COLUMN metric_period text,
  ADD COLUMN metric_unit text,
  ADD COLUMN metric_target double precision,
  ADD COLUMN metric_baseline double precision,
  ADD CONSTRAINT goal_metric_definition CHECK (
    (metric_mode IS NULL AND metric_period IS NULL AND metric_unit IS NULL
      AND metric_target IS NULL AND metric_baseline IS NULL)
    OR (
      metric_mode IS NOT NULL AND metric_mode IN ('latest', 'sum', 'count')
      AND metric_period IS NOT NULL AND metric_period IN ('day','week','month','year','lifetime')
      AND metric_unit IS NOT NULL AND length(btrim(metric_unit)) BETWEEN 1 AND 40
      AND metric_target IS NOT NULL AND abs(metric_target) <= 1000000000000
      AND start_date IS NOT NULL AND (end_date IS NULL OR end_date >= start_date)
      AND (
        (metric_mode = 'latest' AND metric_period = 'lifetime'
          AND metric_baseline IS NOT NULL AND abs(metric_baseline) <= 1000000000000
          AND metric_baseline <> metric_target)
        OR (metric_mode IN ('sum','count') AND metric_baseline IS NULL AND metric_target > 0
          AND (metric_mode <> 'count' OR (metric_target = trunc(metric_target)
            AND metric_target <= CASE metric_period WHEN 'day' THEN 1 WHEN 'week' THEN 7
              WHEN 'month' THEN 31 WHEN 'year' THEN 366 ELSE 1000000000000 END)))
      )
    )
  );

CREATE TABLE public.goal_readings (
  goal_id uuid NOT NULL REFERENCES public.goals(id) ON DELETE CASCADE,
  date date NOT NULL,
  value double precision NOT NULL CHECK (abs(value) <= 1000000000000),
  PRIMARY KEY (goal_id, date)
);
ALTER TABLE public.goal_readings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.goal_readings FROM anon, authenticated, PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.goal_readings TO authenticated;
CREATE POLICY goal_readings_select ON public.goal_readings FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.goals g WHERE g.id = goal_id AND g.user_id = (select auth.uid())));
CREATE POLICY goal_readings_insert ON public.goal_readings FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.goals g WHERE g.id = goal_id
    AND g.user_id = (select auth.uid()) AND g.metric_mode IS NOT NULL
    AND date >= g.start_date AND (g.end_date IS NULL OR date <= g.end_date)
    AND (g.metric_mode <> 'count' OR value = 1) AND (g.metric_mode <> 'sum' OR value >= 0)));
CREATE POLICY goal_readings_update ON public.goal_readings FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.goals g WHERE g.id = goal_id AND g.user_id = (select auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.goals g WHERE g.id = goal_id
    AND g.user_id = (select auth.uid()) AND g.metric_mode IS NOT NULL
    AND date >= g.start_date AND (g.end_date IS NULL OR date <= g.end_date)
    AND (g.metric_mode <> 'count' OR value = 1) AND (g.metric_mode <> 'sum' OR value >= 0)));
CREATE POLICY goal_readings_delete ON public.goal_readings FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.goals g WHERE g.id = goal_id AND g.user_id = (select auth.uid())));
