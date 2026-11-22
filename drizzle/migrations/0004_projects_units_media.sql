ALTER TABLE public.objects
  ADD COLUMN developer text NOT NULL DEFAULT '',
  ADD COLUMN city text NOT NULL DEFAULT '',
  ADD COLUMN completion text NOT NULL DEFAULT '',
  ADD COLUMN installment text NOT NULL DEFAULT '',
  ADD COLUMN video_urls text[] NOT NULL DEFAULT '{}';

CREATE TABLE public.units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  object_id uuid NOT NULL REFERENCES public.objects(id) ON DELETE CASCADE,
  number text NOT NULL DEFAULT '',
  floor integer,
  kind text NOT NULL DEFAULT '1BR',
  area_m2 numeric,
  price numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'USD',
  status text NOT NULL DEFAULT 'free',
  view text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.units TO authenticated;
GRANT ALL ON public.units TO service_role;
ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;
CREATE POLICY "team members full access" ON public.units FOR ALL TO authenticated
  USING (public.is_team_member(auth.uid())) WITH CHECK (public.is_team_member(auth.uid()));
CREATE INDEX units_object_id_idx ON public.units(object_id);