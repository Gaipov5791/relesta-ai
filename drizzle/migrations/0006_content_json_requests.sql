CREATE OR REPLACE FUNCTION public.create_content_post(_input jsonb) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path = public AS $$ SELECT public.create_bilingual_post(_input->>'type',nullif(_input->>'objectId','')::uuid,nullif(_input->>'channelId','')::uuid,_input->'content'); $$;
REVOKE ALL ON FUNCTION public.create_content_post(jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_content_post(jsonb) TO authenticated;
CREATE OR REPLACE FUNCTION public.edit_content_post(_input jsonb) RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path = public AS $$ SELECT public.save_publication((_input->>'postId')::uuid,_input->'content',coalesce(_input->>'disclaimer',''),nullif(_input->>'channelId','')::uuid,nullif(_input->>'scheduledAt','')::timestamptz,_input->>'action'); $$;
REVOKE ALL ON FUNCTION public.edit_content_post(jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.edit_content_post(jsonb) TO authenticated;