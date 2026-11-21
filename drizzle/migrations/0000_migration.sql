
create table public.channels (id uuid primary key default gen_random_uuid(), name text not null, platform text not null default 'telegram', locale text not null default 'ru', external_id text, is_active boolean not null default true);
create table public.objects (id uuid primary key default gen_random_uuid(), title text not null, country_code text not null, location text not null default '', currency text not null default 'USD', price numeric not null default 0, yield_pct numeric, status text not null default 'new', photo_urls text[] not null default '{}', source_notes text not null default '', files_total int not null default 0, files_uploaded int not null default 0, created_at timestamptz not null default now());
create table public.templates (id uuid primary key default gen_random_uuid(), type text not null, locale text not null, system_prompt text not null, glossary_refs text[] not null default '{}', version int not null default 1, batch_target int not null default 10);
create sequence public.post_number_seq start 200;
create table public.posts (id uuid primary key default gen_random_uuid(), number int not null default nextval('public.post_number_seq'), object_id uuid references public.objects(id) on delete set null, type text not null, status text not null default 'review', channel_id uuid references public.channels(id) on delete set null, review_started_at timestamptz, scheduled_at timestamptz, published_at timestamptz, external_message_id text, edit_count int not null default 0, disclaimer text not null default 'Не является инвестиционной рекомендацией. Доходность не гарантирована.', created_at timestamptz not null default now());
create table public.post_translations (id uuid primary key default gen_random_uuid(), post_id uuid not null references public.posts(id) on delete cascade, locale text not null, title text not null default '', body text not null default '', review_status text not null default 'pending', reviewed_by uuid, reviewed_at timestamptz, unique(post_id, locale));
create table public.leads (id uuid primary key default gen_random_uuid(), name text not null, phone text, telegram_user_id bigint, object_id uuid references public.objects(id) on delete set null, status text not null default 'new', source_channel_id uuid references public.channels(id) on delete set null, source_post_id uuid references public.posts(id) on delete set null, source_locale text, source_cta text, notes text not null default '', consent_at timestamptz, created_at timestamptz not null default now());

do $$ declare t text; begin foreach t in array array['channels','objects','templates','posts','post_translations','leads'] loop
 execute format('grant select, insert, update, delete on public.%I to authenticated', t);
 execute format('grant all on public.%I to service_role', t);
 execute format('alter table public.%I enable row level security', t);
 execute format('create policy "team full access" on public.%I for all to authenticated using (true) with check (true)', t);
end loop; end $$;
grant usage on sequence public.post_number_seq to authenticated, service_role;

insert into public.channels (id,name,locale,external_id) values
('11111111-0000-0000-0000-000000000001','@batumi_home','ru','@batumi_home'),
('11111111-0000-0000-0000-000000000002','@phuket_invest','ru','@phuket_invest'),
('11111111-0000-0000-0000-000000000003','@georgia_estate_en','en','@georgia_estate_en');

insert into public.templates (type,locale,system_prompt,batch_target) values
('tips','ru','Ты редактор канала о зарубежной недвижимости. Пиши практичные советы инвестору, без обещаний гарантированной доходности.',20),
('tips','en','You edit an overseas real-estate channel. Write practical investor tips, never promise guaranteed returns.',20),
('market','ru','Пиши краткие обзоры рынка недвижимости с цифрами и источниками.',8),
('market','en','Write concise property market overviews with figures.',8),
('listing','ru','Пиши продающий пост-листинг объекта: цена, локация, доходность, призыв к действию.',12),
('listing','en','Write a listing post: price, location, yield, call to action.',12);

insert into public.objects (id,title,country_code,location,currency,price,yield_pct,status,source_notes,files_total,files_uploaded,created_at) values
('22222222-0000-0000-0000-000000000001','Батуми, 2-комн., вид на море','GE','Батуми, Новый бульвар','USD',184000,9.1,'new','ЖК у моря, 14 этаж, сдача Q2 2027, рассрочка 0% на 18 мес. 12 фото, план.pdf',13,13, now()-interval '1 hour'),
('22222222-0000-0000-0000-000000000002','Пхукет, вилла в Раваи','TH','Пхукет, Раваи','THB',6900000,7.2,'new','3 спальни, бассейн, 900 м до пляжа, управляющая компания. 24 фото, видео',25,25, now()-interval '2 hour'),
('22222222-0000-0000-0000-000000000003','Тбилиси, Ваке, студия','GE','Тбилиси, Ваке','USD',96500,8.4,'uploading','Студия 34 м², ремонт, рядом парк Ваке.',9,4, now()-interval '20 minute'),
('22222222-0000-0000-0000-000000000004','Батуми, студия в Orbi City','GE','Батуми, Orbi City','USD',62000,10.2,'done','Студия под посуточную аренду.',8,8, now()-interval '5 day');

insert into public.posts (id,number,object_id,type,status,channel_id,review_started_at,scheduled_at,published_at,edit_count,created_at) values
('33333333-0000-0000-0000-000000000214',214,'22222222-0000-0000-0000-000000000004','listing','published','11111111-0000-0000-0000-000000000001',null, date_trunc('day',now())+interval '9 hour', date_trunc('day',now())+interval '9 hour',1, now()-interval '2 day'),
('33333333-0000-0000-0000-000000000218',218,'22222222-0000-0000-0000-000000000002','market','published','11111111-0000-0000-0000-000000000002',null, date_trunc('day',now())+interval '11 hour', date_trunc('day',now())+interval '11 hour',0, now()-interval '2 day'),
('33333333-0000-0000-0000-000000000222',222,null,'tips','scheduled','11111111-0000-0000-0000-000000000003',null, date_trunc('day',now())+interval '1 day 13 hour',null,0, now()-interval '1 day'),
('33333333-0000-0000-0000-000000000224',224,'22222222-0000-0000-0000-000000000004','listing','scheduled','11111111-0000-0000-0000-000000000001',null, date_trunc('day',now())+interval '1 day 15 hour',null,2, now()-interval '1 day'),
('33333333-0000-0000-0000-000000000225',225,null,'market','scheduled','11111111-0000-0000-0000-000000000002',null, date_trunc('day',now())+interval '1 day 17 hour',null,0, now()-interval '1 day'),
('33333333-0000-0000-0000-000000000227',227,null,'market','review','11111111-0000-0000-0000-000000000002', now()-interval '2 hour 41 minute',null,null,0, now()-interval '3 hour'),
('33333333-0000-0000-0000-000000000229',229,'22222222-0000-0000-0000-000000000002','listing','review','11111111-0000-0000-0000-000000000002', now()-interval '62 minute',null,null,1, now()-interval '2 hour'),
('33333333-0000-0000-0000-000000000231',231,'22222222-0000-0000-0000-000000000001','tips','review','11111111-0000-0000-0000-000000000001', now()-interval '2 hour 18 minute',null,null,0, now()-interval '3 hour');
select setval('public.post_number_seq', 232);

insert into public.post_translations (post_id,locale,title,body,review_status) values
('33333333-0000-0000-0000-000000000214','ru','Студия в Orbi City от $62 000','Студия с видом на море в Orbi City, Батуми. Доходность от посуточной аренды — до 10.2% годовых. Управляющая компания берёт заботы на себя.\n\nУзнайте цену и условия рассрочки 👇','approved'),
('33333333-0000-0000-0000-000000000218','en','Phuket rentals: Q2 recap','Occupancy in Rawai and Nai Harn stayed above 70% in Q2. Villas with pools lead the yield table at 6–8%.','approved'),
('33333333-0000-0000-0000-000000000222','en','3 checks before buying in Georgia','1. Verify the extract from the Public Registry.\n2. Check the developer''s completed projects.\n3. Fix the price in USD in the contract.','approved'),
('33333333-0000-0000-0000-000000000224','ru','Orbi City: последние студии','Осталось 4 студии по стартовой цене. Рассрочка 0% до 18 месяцев.','approved'),
('33333333-0000-0000-0000-000000000225','ru','Рынок Пхукета: что с ценами','Цены на виллы в Раваи выросли на 6% за год. Спрос держат долгосрочные арендаторы из Европы.','approved'),
('33333333-0000-0000-0000-000000000227','en','Phuket market Q3 overview','Q3 brought record arrivals to Phuket: +18% YoY. Villa supply in Rawai remains tight, pushing nightly rates up 9%.','pending'),
('33333333-0000-0000-0000-000000000229','ru','Вилла в Раваи: доходность 7.2%','Вилла с 3 спальнями и бассейном в 900 м от пляжа. Цена ฿6.9 млн, ожидаемая доходность 7.2% годовых с управляющей компанией.','pending'),
('33333333-0000-0000-0000-000000000231','ru','5 ошибок при покупке квартиры в Батуми','1. Не проверять выписку из Публичного реестра.\n2. Верить «гарантированной» доходности.\n3. Платить без договора в USD.\n4. Игнорировать сроки сдачи.\n5. Не считать расходы на управление.','pending'),
('33333333-0000-0000-0000-000000000231','en','5 mistakes when buying in Batumi','1. Skipping the Public Registry extract.\n2. Trusting "guaranteed" yields.\n3. Paying without a USD contract.\n4. Ignoring completion dates.\n5. Forgetting management costs.','pending');

insert into public.leads (name,phone,object_id,status,source_channel_id,source_post_id,source_locale,source_cta,consent_at,created_at) values
('Анна К.','+995 555 12 34 56','22222222-0000-0000-0000-000000000004','new','11111111-0000-0000-0000-000000000001','33333333-0000-0000-0000-000000000214','ru','Узнать цену',now(),now()-interval '30 minute'),
('Mark D.','+44 7700 900123','22222222-0000-0000-0000-000000000002','new','11111111-0000-0000-0000-000000000002','33333333-0000-0000-0000-000000000218','en','Book a call',now(),now()-interval '50 minute'),
('Ирина С.','+7 916 555 44 33','22222222-0000-0000-0000-000000000004','contacted','11111111-0000-0000-0000-000000000001','33333333-0000-0000-0000-000000000214','ru','Планировки',now(),now()-interval '2 hour');
