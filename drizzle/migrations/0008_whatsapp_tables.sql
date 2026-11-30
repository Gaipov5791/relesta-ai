CREATE TABLE public.whatsapp_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone text NOT NULL UNIQUE,
  name text NOT NULL DEFAULT '',
  opted_out boolean NOT NULL DEFAULT false,
  opted_out_at timestamptz,
  last_inbound_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.whatsapp_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wamid text UNIQUE,
  phone text NOT NULL,
  template_name text,
  status text NOT NULL DEFAULT 'accepted',
  error_code text,
  error_message text,
  payload jsonb,
  status_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.whatsapp_inbound (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wamid text NOT NULL UNIQUE,
  from_phone text NOT NULL,
  msg_type text NOT NULL DEFAULT 'text',
  body text NOT NULL DEFAULT '',
  payload jsonb,
  received_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX whatsapp_messages_phone_idx ON public.whatsapp_messages (phone, created_at desc);
CREATE INDEX whatsapp_inbound_from_idx ON public.whatsapp_inbound (from_phone, received_at desc);

GRANT SELECT ON public.whatsapp_contacts, public.whatsapp_messages, public.whatsapp_inbound TO authenticated;
GRANT ALL ON public.whatsapp_contacts, public.whatsapp_messages, public.whatsapp_inbound TO service_role;

ALTER TABLE public.whatsapp_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_inbound ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_team_admin(_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.team_members WHERE user_id = _user_id AND role = 'admin')
$$;
REVOKE EXECUTE ON FUNCTION public.is_team_admin(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_team_admin(uuid) TO authenticated, service_role;

CREATE POLICY "admins read" ON public.whatsapp_contacts FOR SELECT TO authenticated USING ((select public.is_team_admin((select auth.uid()))));
CREATE POLICY "admins read" ON public.whatsapp_messages FOR SELECT TO authenticated USING ((select public.is_team_admin((select auth.uid()))));
CREATE POLICY "admins read" ON public.whatsapp_inbound FOR SELECT TO authenticated USING ((select public.is_team_admin((select auth.uid()))));