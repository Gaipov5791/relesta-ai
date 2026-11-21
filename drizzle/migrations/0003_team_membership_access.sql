create table public.team_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
grant select on public.team_members to authenticated;
grant all on public.team_members to service_role;
alter table public.team_members enable row level security;
create policy "members see own membership" on public.team_members for select to authenticated using (user_id = auth.uid());

insert into public.team_members (user_id) select id from auth.users on conflict do nothing;

create or replace function public.is_team_member(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.team_members where user_id = _user_id)
$$;
revoke execute on function public.is_team_member(uuid) from anon, public;
grant execute on function public.is_team_member(uuid) to authenticated;

do $$ declare t text; begin foreach t in array array['channels','objects','templates','posts','post_translations','leads'] loop
 execute format('drop policy if exists "team full access" on public.%I', t);
 execute format('create policy "team members full access" on public.%I for all to authenticated using (public.is_team_member(auth.uid())) with check (public.is_team_member(auth.uid()))', t);
end loop; end $$;

drop policy if exists "team read object files" on storage.objects;
drop policy if exists "team upload object files" on storage.objects;
drop policy if exists "team delete object files" on storage.objects;
create policy "team read object files" on storage.objects for select to authenticated using (bucket_id = 'object-files' and public.is_team_member(auth.uid()));
create policy "team upload object files" on storage.objects for insert to authenticated with check (bucket_id = 'object-files' and public.is_team_member(auth.uid()));
create policy "team delete object files" on storage.objects for delete to authenticated using (bucket_id = 'object-files' and public.is_team_member(auth.uid()));