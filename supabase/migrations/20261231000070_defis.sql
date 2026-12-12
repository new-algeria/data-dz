-- =====================================================================
-- Défis data-dz pour les écoles
-- =====================================================================
-- Un défi = un thème et une période. Pendant la période, un membre rattache son projet (table reutilisations, même
-- relecture par l'équipe de modération) au défi ouvert. Après la clôture, le jury de l'équipe (admins) désigne les
-- lauréats et les mentions : le projet est mis en avant sur la page du défi et l'auteur gagne un badge.
-- Aucune donnée personnelle nouvelle : un défi ne porte que des textes publics, un prix ne relie que deux identifiants.
-- 1. defis : écrits par les admins seulement (/admin/challenges), visibles de tous une fois publiés.
-- 2. reutilisations.defi_id : écrit par l'auteur, seulement vers un défi publié et ouvert (trigger).
-- 3. defis_laureats : prix du jury (lauréat ou mention), projet publié du défi, notification à l'auteur.
-- 4. Premier défi en brouillon (non publié) : textes et dates à relire dans /admin/challenges avant de le publier.
-- Relançable sans erreur.

-- ---------------------------------------------------------------------
-- 1. Défis
-- ---------------------------------------------------------------------
create table if not exists public.defis (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 60),
  titre         jsonb not null check (char_length(btrim(coalesce(titre ->> 'fr', ''))) between 3 and 120),
  description   jsonb not null default '{}'::jsonb check (char_length(description::text) <= 8000),
  regles        jsonb not null default '{}'::jsonb check (char_length(regles::text) <= 8000),
  debut         timestamptz not null,
  fin           timestamptz not null,
  resultats_le  date,
  -- Données conseillées (slugs du catalogue), affichées sur la page du défi.
  donnees       text[] not null default '{}' check (cardinality(donnees) <= 12),
  publie        boolean not null default false,
  cree_le       timestamptz not null default now(),
  mis_a_jour_le timestamptz not null default now(),
  constraint defis_periode_check check (fin > debut)
);

comment on table public.defis is 'Défis data-dz pour les écoles : thème, période, données conseillées. Écrits par les admins.';

create or replace function public.horodater_defi()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.mis_a_jour_le := now();
  return new;
end;
$$;

drop trigger if exists horodater_defi on public.defis;
create trigger horodater_defi before update on public.defis
  for each row execute function public.horodater_defi();


-- ---------------------------------------------------------------------
-- 2. Projet rattaché à un défi
-- ---------------------------------------------------------------------
alter table public.reutilisations add column if not exists defi_id uuid references public.defis (id) on delete set null;
create index if not exists reutilisations_defi_idx on public.reutilisations (defi_id) where defi_id is not null;

-- Un projet ne rejoint qu'un défi publié et ouvert (un admin peut rattacher un projet en retard).
create or replace function public.controler_defi_reutilisation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.defi_id is not null
     and (tg_op = 'INSERT' or new.defi_id is distinct from old.defi_id)
     and not public.est_admin()
     and not exists (
       select 1 from public.defis d
       where d.id = new.defi_id and d.publie and now() between d.debut and d.fin
     ) then
    raise exception 'Ce défi n''accepte pas de projet en ce moment' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists controler_defi_reutilisation on public.reutilisations;
create trigger controler_defi_reutilisation before insert or update of defi_id on public.reutilisations
  for each row execute function public.controler_defi_reutilisation();

grant insert (defi_id) on public.reutilisations to authenticated;
grant update (defi_id) on public.reutilisations to authenticated;


-- ---------------------------------------------------------------------
-- 3. Prix du jury
-- ---------------------------------------------------------------------
create table if not exists public.defis_laureats (
  defi_id          uuid not null references public.defis (id) on delete cascade,
  reutilisation_id uuid not null references public.reutilisations (id) on delete cascade,
  prix             text not null check (prix in ('laureat', 'mention')),
  ordre            smallint not null default 1 check (ordre between 1 and 20),
  mot_jury         text check (mot_jury is null or char_length(mot_jury) <= 400),
  cree_le          timestamptz not null default now(),
  primary key (defi_id, reutilisation_id)
);

create index if not exists defis_laureats_reutilisation_idx on public.defis_laureats (reutilisation_id);

-- Le projet doit être publié et rattaché à ce défi.
create or replace function public.controler_laureat_defi()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.mot_jury := nullif(btrim(coalesce(new.mot_jury, '')), '');
  if not exists (
    select 1 from public.reutilisations r
    where r.id = new.reutilisation_id and r.defi_id = new.defi_id and r.statut = 'publiee'
  ) then
    raise exception 'Seul un projet publié de ce défi peut être primé' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists controler_laureat_defi on public.defis_laureats;
create trigger controler_laureat_defi before insert or update on public.defis_laureats
  for each row execute function public.controler_laureat_defi();

-- Notification à l'auteur (dans la cloche seulement, jamais par email).
create or replace function public.notifier_laureat_defi()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.prix = old.prix then
    return null;
  end if;
  insert into public.notifications (utilisateur_id, type, donnees, lien)
  select r.auteur_id, 'defi_prix',
         jsonb_build_object('titre', r.titre, 'defi', d.titre, 'prix', new.prix),
         '/challenges/' || d.slug
  from public.reutilisations r
  join public.defis d on d.id = new.defi_id
  where r.id = new.reutilisation_id and d.publie;
  return null;
end;
$$;

drop trigger if exists notifier_laureat_defi on public.defis_laureats;
create trigger notifier_laureat_defi after insert or update of prix on public.defis_laureats
  for each row execute function public.notifier_laureat_defi();

revoke execute on function public.horodater_defi()               from public, anon, authenticated;
revoke execute on function public.controler_defi_reutilisation() from public, anon, authenticated;
revoke execute on function public.controler_laureat_defi()       from public, anon, authenticated;
revoke execute on function public.notifier_laureat_defi()        from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 4. Droits et RLS : lecture publique une fois publié, écriture par les admins
-- ---------------------------------------------------------------------
revoke all on public.defis, public.defis_laureats from anon, authenticated;
grant select on public.defis, public.defis_laureats to anon, authenticated;
grant insert, update, delete on public.defis, public.defis_laureats to authenticated;
grant select, insert, update, delete on public.defis, public.defis_laureats to service_role;

alter table public.defis          enable row level security;
alter table public.defis_laureats enable row level security;

drop policy if exists "Défis : publiés visibles de tous" on public.defis;
create policy "Défis : publiés visibles de tous" on public.defis
  for select using (publie or public.est_admin());

drop policy if exists "Défis : gérés par les admins" on public.defis;
create policy "Défis : gérés par les admins" on public.defis
  for all to authenticated using (public.est_admin()) with check (public.est_admin());

drop policy if exists "Prix des défis : visibles avec leur défi" on public.defis_laureats;
create policy "Prix des défis : visibles avec leur défi" on public.defis_laureats
  for select using (
    public.est_admin()
    or exists (select 1 from public.defis d where d.id = defi_id and d.publie)
  );

drop policy if exists "Prix des défis : décidés par les admins" on public.defis_laureats;
create policy "Prix des défis : décidés par les admins" on public.defis_laureats
  for all to authenticated using (public.est_admin()) with check (public.est_admin());


-- ---------------------------------------------------------------------
-- 5. Premier défi, en brouillon (à relire et publier dans /admin/challenges)
-- ---------------------------------------------------------------------
insert into public.defis (slug, titre, description, regles, debut, fin, resultats_le, publie)
values (
  'defi-1',
  jsonb_build_object(
    'fr', 'Défi data-dz n°1 : thème libre',
    'en', 'data-dz Challenge #1: open theme',
    'ar', 'تحدي data-dz رقم 1: موضوع حر'),
  jsonb_build_object(
    'fr', 'Choisis une ou plusieurs données de data-dz et fais-en un projet utile pour l''Algérie : une analyse, une carte, une application, un notebook… Seul, en binôme ou en équipe, avec les camarades de ton école.',
    'en', 'Pick one or more datasets from data-dz and turn them into a project that is useful for Algeria: an analysis, a map, an app, a notebook… On your own, in pairs or as a team with classmates from your school.',
    'ar', 'اختر بيانات أو أكثر من data-dz واصنع منها مشروعًا مفيدًا للجزائر: تحليل، خريطة، تطبيق، دفتر ملاحظات… بمفردك أو مع زملائك في مؤسستك.'),
  jsonb_build_object(
    'fr', E'Le projet utilise au moins une donnée de data-dz.\nLe code est ouvert (GitHub, GitLab, Kaggle, Colab…) et la source est citée.\nLe projet est proposé sur data-dz avant la date de clôture, en choisissant ce défi.\nL''équipe relit chaque projet ; le jury de data-dz choisit les lauréats après la clôture.',
    'en', E'The project uses at least one dataset from data-dz.\nThe code is open (GitHub, GitLab, Kaggle, Colab…) and the source is credited.\nThe project is submitted on data-dz before the closing date, with this challenge selected.\nThe team reviews every project; the data-dz jury picks the winners after the closing date.',
    'ar', E'يستخدم المشروع بيانات واحدة على الأقل من data-dz.\nالشيفرة مفتوحة (GitHub أو GitLab أو Kaggle أو Colab…) مع ذكر المصدر.\nيُقترح المشروع على data-dz قبل تاريخ الإغلاق مع اختيار هذا التحدي.\nيراجع الفريق كل مشروع، وتختار لجنة data-dz الفائزين بعد الإغلاق.'),
  timestamptz '2027-01-10 00:00:00+01',
  timestamptz '2027-03-31 23:59:59+01',
  date '2027-04-15',
  false
)
on conflict (slug) do nothing;
