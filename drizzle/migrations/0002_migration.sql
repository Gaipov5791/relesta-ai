alter table public.objects add column file_urls text[] not null default '{}';
update public.objects set photo_urls = array_fill('seed:batumi'::text, array[12]), file_urls = array['seed/план.pdf'] where id='22222222-0000-0000-0000-000000000001';
update public.objects set photo_urls = array_fill('seed:phuket'::text, array[24]), file_urls = array['seed/видео'] where id='22222222-0000-0000-0000-000000000002';
update public.objects set photo_urls = array['seed:batumi'] where id='22222222-0000-0000-0000-000000000004';