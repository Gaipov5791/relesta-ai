ALTER TABLE public.team_members ADD COLUMN role text NOT NULL DEFAULT 'member' CHECK (role IN ('member','admin'));

ALTER TABLE public.channels ADD CONSTRAINT channels_platform_check CHECK (platform IN ('telegram','instagram','tiktok','youtube','pinterest','whatsapp')) NOT VALID;

CREATE TABLE public.partners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  contact text NOT NULL DEFAULT '',
  default_fee_rate numeric,
  posts_consent boolean NOT NULL DEFAULT false,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.developers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  contact text NOT NULL DEFAULT '',
  country_code text,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.deals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  partner_id uuid REFERENCES public.partners(id) ON DELETE SET NULL,
  developer_id uuid REFERENCES public.developers(id) ON DELETE SET NULL,
  object_id uuid REFERENCES public.objects(id) ON DELETE SET NULL,
  unit_id uuid REFERENCES public.units(id) ON DELETE SET NULL,
  deal_amount numeric,
  fee_rate numeric,
  fee_amount numeric,
  team_share numeric,
  partner_share numeric,
  stage text NOT NULL DEFAULT 'in_deal' CHECK (stage IN ('in_deal','fee_expected','fee_received','lost')),
  stage_updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.post_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  locale text NOT NULL,
  format text NOT NULL CHECK (format IN ('feed','short','pin')),
  title text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.broadcast_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid REFERENCES public.partners(id) ON DELETE SET NULL,
  phone_e164 text NOT NULL UNIQUE,
  name text NOT NULL DEFAULT '',
  source text NOT NULL DEFAULT '',
  imported_at timestamptz NOT NULL DEFAULT now(),
  consent boolean NOT NULL DEFAULT false,
  consent_confirmed_by uuid,
  consent_confirmed_at timestamptz,
  locale text,
  notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','do_not_contact','opted_out'))
);

CREATE TABLE public.message_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid REFERENCES public.partners(id) ON DELETE SET NULL,
  body text NOT NULL DEFAULT '',
  locale text NOT NULL DEFAULT 'ru',
  variables text[] NOT NULL DEFAULT '{}',
  approval_status text NOT NULL DEFAULT 'draft' CHECK (approval_status IN ('draft','approved','rejected')),
  meta_template_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.broadcast_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid REFERENCES public.partners(id) ON DELETE SET NULL,
  message_template_id uuid REFERENCES public.message_templates(id) ON DELETE SET NULL,
  batch_size integer,
  daily_limit integer NOT NULL DEFAULT 250,
  test_mode boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.broadcast_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES public.broadcast_campaigns(id) ON DELETE CASCADE,
  contact_id uuid NOT NULL REFERENCES public.broadcast_contacts(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sent_test','sent','delivered','failed','opted_out')),
  external_id text,
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz
);

CREATE TABLE public.deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid REFERENCES public.posts(id) ON DELETE CASCADE,
  broadcast_message_id uuid REFERENCES public.broadcast_messages(id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('instagram','tiktok','youtube','pinterest','telegram','whatsapp')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sent','sent_test','delivered','failed','opted_out')),
  external_id text,
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  CHECK (post_id IS NOT NULL OR broadcast_message_id IS NOT NULL)
);

ALTER TABLE public.leads
  ADD COLUMN funnel_stage text NOT NULL DEFAULT 'talk' CHECK (funnel_stage IN ('talk','handed_off','in_deal','fee_expected','fee_received','lost')),
  ADD COLUMN broadcast_contact_id uuid REFERENCES public.broadcast_contacts(id) ON DELETE SET NULL,
  ADD COLUMN broadcast_message_id uuid REFERENCES public.broadcast_messages(id) ON DELETE SET NULL;

CREATE INDEX ON public.deals(lead_id); CREATE INDEX ON public.deals(partner_id); CREATE INDEX ON public.deals(developer_id);
CREATE INDEX ON public.deals(object_id); CREATE INDEX ON public.deals(unit_id);
CREATE INDEX ON public.post_versions(post_id); CREATE INDEX ON public.deliveries(post_id); CREATE INDEX ON public.deliveries(broadcast_message_id);
CREATE INDEX ON public.broadcast_contacts(partner_id); CREATE INDEX ON public.message_templates(partner_id);
CREATE INDEX ON public.broadcast_campaigns(partner_id); CREATE INDEX ON public.broadcast_campaigns(message_template_id);
CREATE INDEX ON public.broadcast_messages(campaign_id); CREATE INDEX ON public.broadcast_messages(contact_id);
CREATE INDEX ON public.leads(broadcast_contact_id); CREATE INDEX ON public.leads(broadcast_message_id);

-- Re-import must never reactivate blocked contacts
CREATE OR REPLACE FUNCTION public.keep_contact_block()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.status IN ('do_not_contact','opted_out') AND NEW.status = 'active' THEN
    NEW.status := OLD.status;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER broadcast_contacts_keep_block BEFORE UPDATE ON public.broadcast_contacts
FOR EACH ROW EXECUTE FUNCTION public.keep_contact_block();

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['partners','developers','deals','post_versions','deliveries','broadcast_contacts','message_templates','broadcast_campaigns','broadcast_messages'] LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY "team members full access" ON public.%I FOR ALL TO authenticated USING (public.is_team_member(auth.uid())) WITH CHECK (public.is_team_member(auth.uid()))', t);
  END LOOP;
END $$;