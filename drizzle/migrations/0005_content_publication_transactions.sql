CREATE OR REPLACE FUNCTION public.create_bilingual_post(_type text, _object_id uuid, _channel_id uuid, _content jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE p public.posts;
BEGIN
 IF NOT public.is_team_member(auth.uid()) THEN RAISE EXCEPTION 'Team access required'; END IF;
 IF _type NOT IN ('investment','lifestyle','urgent','educational','tips','market','listing') THEN RAISE EXCEPTION 'Unknown post format'; END IF;
 IF coalesce(trim(_content->'ru'->>'title'),'') = '' OR coalesce(trim(_content->'ru'->>'body'),'') = '' OR coalesce(trim(_content->'en'->>'title'),'') = '' OR coalesce(trim(_content->'en'->>'body'),'') = '' THEN RAISE EXCEPTION 'Both language versions are required'; END IF;
 INSERT INTO public.posts(type,object_id,channel_id,status,review_started_at) VALUES (_type,_object_id,_channel_id,'review',now()) RETURNING * INTO p;
 INSERT INTO public.post_translations(post_id,locale,title,body) VALUES (p.id,'ru',_content->'ru'->>'title',_content->'ru'->>'body'),(p.id,'en',_content->'en'->>'title',_content->'en'->>'body');
 RETURN jsonb_build_object('id',p.id,'number',p.number);
END $$;
REVOKE ALL ON FUNCTION public.create_bilingual_post(text,uuid,uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_bilingual_post(text,uuid,uuid,jsonb) TO authenticated;
CREATE OR REPLACE FUNCTION public.save_publication(_post_id uuid, _content jsonb, _disclaimer text, _channel_id uuid, _scheduled_at timestamptz, _action text) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE p public.posts; edited boolean; approving boolean;
BEGIN
 IF NOT public.is_team_member(auth.uid()) THEN RAISE EXCEPTION 'Team access required'; END IF;
 SELECT * INTO p FROM public.posts WHERE id=_post_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Post not found'; END IF;
 IF p.status='published' THEN RAISE EXCEPTION 'Published posts are read-only'; END IF;
 IF _action NOT IN ('save','approve','reschedule','reject','review') THEN RAISE EXCEPTION 'Unknown action'; END IF;
 IF coalesce(trim(_content->'ru'->>'title'),'') = '' OR coalesce(trim(_content->'ru'->>'body'),'') = '' OR coalesce(trim(_content->'en'->>'title'),'') = '' OR coalesce(trim(_content->'en'->>'body'),'') = '' THEN RAISE EXCEPTION 'Both language versions are required'; END IF;
 approving := _action IN ('approve','reschedule') OR (_action='save' AND p.status='scheduled');
 IF approving THEN
  IF _action='approve' AND p.status NOT IN ('review','rejected') THEN RAISE EXCEPTION 'Post must be in review'; END IF;
  IF _action='reschedule' AND p.status <> 'scheduled' THEN RAISE EXCEPTION 'Post must be scheduled'; END IF;
  PERFORM 1 FROM public.channels WHERE id=_channel_id AND is_active=true FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Choose an active channel'; END IF;
  IF _scheduled_at IS NULL OR _scheduled_at <= now() THEN RAISE EXCEPTION 'Choose a future publication time'; END IF;
  IF EXISTS (SELECT 1 FROM public.posts WHERE id <> _post_id AND channel_id=_channel_id AND status='scheduled' AND scheduled_at=_scheduled_at) THEN RAISE EXCEPTION 'Channel slot is occupied'; END IF;
 END IF;
 edited := p.disclaimer IS DISTINCT FROM _disclaimer OR EXISTS (SELECT 1 FROM (VALUES ('ru'),('en')) v(locale) LEFT JOIN public.post_translations tr ON tr.post_id=p.id AND tr.locale=v.locale WHERE tr.title IS DISTINCT FROM (_content->v.locale->>'title') OR tr.body IS DISTINCT FROM (_content->v.locale->>'body'));
 INSERT INTO public.post_translations(post_id,locale,title,body,review_status,reviewed_by,reviewed_at) VALUES
 (p.id,'ru',_content->'ru'->>'title',_content->'ru'->>'body',CASE WHEN approving THEN 'approved' ELSE 'pending' END,CASE WHEN approving THEN auth.uid() ELSE null END,CASE WHEN approving THEN now() ELSE null END),
 (p.id,'en',_content->'en'->>'title',_content->'en'->>'body',CASE WHEN approving THEN 'approved' ELSE 'pending' END,CASE WHEN approving THEN auth.uid() ELSE null END,CASE WHEN approving THEN now() ELSE null END)
 ON CONFLICT (post_id,locale) DO UPDATE SET title=excluded.title,body=excluded.body,review_status=excluded.review_status,reviewed_by=excluded.reviewed_by,reviewed_at=excluded.reviewed_at;
 UPDATE public.posts SET disclaimer=_disclaimer, edit_count=edit_count+CASE WHEN edited THEN 1 ELSE 0 END, channel_id=_channel_id,
 status=CASE WHEN _action='reject' THEN 'rejected' WHEN _action='review' THEN 'review' WHEN approving THEN 'scheduled' ELSE status END,
 scheduled_at=CASE WHEN approving THEN _scheduled_at WHEN _action IN ('review','reject') THEN null ELSE scheduled_at END,
 review_started_at=CASE WHEN _action='review' THEN now() ELSE review_started_at END WHERE id=p.id;
END $$;
REVOKE ALL ON FUNCTION public.save_publication(uuid,jsonb,text,uuid,timestamptz,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_publication(uuid,jsonb,text,uuid,timestamptz,text) TO authenticated;