-- Réutilisations : projets open source réalisés à partir des données de data-dz (analyses, cartes,
-- applications, notebooks…), proposés par les membres et validés par l'équipe de modération.
-- Page /reuses du site, bloc « Ils ont réutilisé ces données » sur les fiches, page publique du membre.
--
--   1. etablissements : écoles et universités (liste gérée par les admins, nom affiché sans logo)
--   2. reutilisations : un projet (lien du code obligatoire, démo et capture facultatives)
--   3. reutilisation_donnees : données de data-dz utilisées par un projet
--   4. Triggers : contenu nettoyé, statut forcé, 5 projets en attente au plus, retour en attente
--      après modification, notifications (équipe à l'envoi, auteur à la décision)
--   5. decider_reutilisation() : publier, demander des modifications ou refuser
--   6. Stockage public « reutilisations » (captures, 2 Mo) : reutilisations/<uid>/<fichier>
--
-- Relançable : tables « if not exists », fonctions « or replace », règles recréées.

-- ---------------------------------------------------------------------
-- 1. Établissements
-- ---------------------------------------------------------------------
create table if not exists public.etablissements (
  id       uuid primary key default gen_random_uuid(),
  nom      text not null unique check (char_length(btrim(nom)) between 2 and 150),
  sigle    text check (sigle is null or char_length(btrim(sigle)) between 1 and 20),
  ville    text check (ville is null or char_length(ville) <= 80),
  actif    boolean not null default true,
  cree_le  timestamptz not null default now()
);

insert into public.etablissements (nom, sigle, ville) values
  ('École nationale supérieure d''intelligence artificielle', 'ENSIA', 'Alger'),
  ('École nationale supérieure d''informatique', 'ESI', 'Alger'),
  ('Université des sciences et de la technologie Houari-Boumédiène', 'USTHB', 'Alger'),
  ('École nationale polytechnique', 'ENP', 'Alger')
on conflict (nom) do nothing;


-- ---------------------------------------------------------------------
-- 2. Réutilisations
-- ---------------------------------------------------------------------
create table if not exists public.reutilisations (
  id                      uuid primary key default gen_random_uuid(),
  -- Droit à l'effacement : le compte supprimé, ses projets partent avec lui.
  auteur_id               uuid not null default auth.uid() references public.profils (id) on delete cascade,
  titre                   text not null check (char_length(btrim(titre)) between 5 and 120),
  description             text not null check (char_length(btrim(description)) between 20 and 600),
  type                    text not null default 'analyse'
                          check (type in ('analyse', 'visualisation', 'carte', 'application', 'notebook', 'article', 'autre')),
  url_code                text not null check (url_code ~* '^https://[^\s]+$' and char_length(url_code) <= 500),
  url_demo                text check (url_demo is null or (url_demo ~* '^https://[^\s]+$' and char_length(url_demo) <= 500)),
  etablissement_id        uuid references public.etablissements (id) on delete set null,
  etablissement_autre     text check (etablissement_autre is null or char_length(btrim(etablissement_autre)) between 2 and 150),
  -- Co-auteurs, en texte libre (« Amina B., Sofiane K. »).
  auteurs                 text check (auteurs is null or char_length(auteurs) <= 300),
  image_url               text check (image_url is null or image_url ~* '^https://[^\s]+$'),
  statut                  text not null default 'en_attente'
                          check (statut in ('en_attente', 'modifications_demandees', 'publiee', 'refusee')),
  commentaire_moderation  text check (commentaire_moderation is null or char_length(commentaire_moderation) <= 1000),
  revue_par               uuid references public.profils (id) on delete set null,
  revue_le                timestamptz,
  publie_le               timestamptz,
  cree_le                 timestamptz not null default now(),
  mis_a_jour_le           timestamptz not null default now(),
  check (etablissement_id is null or etablissement_autre is null)
);
create index if not exists reutilisations_statut_idx on public.reutilisations (statut, publie_le desc);
create index if not exists reutilisations_auteur_idx on public.reutilisations (auteur_id);

create table if not exists public.reutilisation_donnees (
  reutilisation_id  uuid not null references public.reutilisations (id) on delete cascade,
  dataset_id        uuid not null references public.datasets (id) on delete cascade,
  primary key (reutilisation_id, dataset_id)
);
create index if not exists reutilisation_donnees_dataset_idx on public.reutilisation_donnees (dataset_id);


-- ---------------------------------------------------------------------
-- 3. Triggers
-- ---------------------------------------------------------------------
-- Avant écriture par un membre : contenu nettoyé, statut et revue forcés à l'envoi,
-- 5 projets en attente au plus ; une modification du contenu renvoie le projet en attente.
-- decider_reutilisation() ne change que le statut et la revue : ce trigger les laisse passer.
create or replace function public.controler_reutilisation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.titre := btrim(new.titre);
  new.description := btrim(new.description);
  new.url_code := btrim(new.url_code);
  new.url_demo := nullif(btrim(coalesce(new.url_demo, '')), '');
  new.auteurs := nullif(btrim(coalesce(new.auteurs, '')), '');
  new.etablissement_autre := nullif(btrim(coalesce(new.etablissement_autre, '')), '');
  if new.etablissement_id is not null then
    new.etablissement_autre := null;
  end if;

  if tg_op = 'INSERT' then
    new.auteur_id := (select auth.uid());
    new.statut := 'en_attente';
    new.commentaire_moderation := null;
    new.revue_par := null;
    new.revue_le := null;
    new.publie_le := null;
    if (select count(*) from public.reutilisations
        where auteur_id = new.auteur_id and statut in ('en_attente', 'modifications_demandees')) >= 5 then
      raise exception 'Tu as déjà 5 projets en attente de validation' using errcode = 'P0001';
    end if;
  elsif (new.titre, new.description, new.type, new.url_code, new.url_demo, new.etablissement_id,
         new.etablissement_autre, new.auteurs, new.image_url)
        is distinct from
        (old.titre, old.description, old.type, old.url_code, old.url_demo, old.etablissement_id,
         old.etablissement_autre, old.auteurs, old.image_url)
        and old.statut = 'modifications_demandees' then
    new.statut := 'en_attente';
  end if;

  new.mis_a_jour_le := now();
  return new;
end;
$$;

drop trigger if exists controler_reutilisation on public.reutilisations;
create trigger controler_reutilisation
  before insert or update on public.reutilisations
  for each row execute function public.controler_reutilisation();

-- Notification : nouveau projet (ou projet renvoyé après modifications) → modérateurs et admins.
create or replace function public.notifier_nouvelle_reutilisation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and not (old.statut = 'modifications_demandees' and new.statut = 'en_attente') then
    return null;
  end if;
  insert into public.notifications (utilisateur_id, type, donnees, lien)
  select p.id, 'nouvelle_reutilisation', jsonb_build_object('titre', new.titre), '/moderation/reuses'
  from public.profils p
  where p.role in ('moderateur', 'admin') and p.id <> new.auteur_id;
  return null;
end;
$$;

drop trigger if exists notifier_nouvelle_reutilisation on public.reutilisations;
create trigger notifier_nouvelle_reutilisation
  after insert or update on public.reutilisations
  for each row execute function public.notifier_nouvelle_reutilisation();


-- ---------------------------------------------------------------------
-- 4. Décision de l'équipe de modération
-- ---------------------------------------------------------------------
create or replace function public.decider_reutilisation(p_reutilisation_id uuid, p_decision text, p_commentaire text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.reutilisations;
  commentaire text := nullif(btrim(coalesce(p_commentaire, '')), '');
begin
  if not public.est_moderateur() then
    raise exception 'Réservé à l''équipe de modération' using errcode = '42501';
  end if;
  if p_decision not in ('publiee', 'modifications_demandees', 'refusee') then
    raise exception 'Décision inconnue' using errcode = '22023';
  end if;
  if p_decision <> 'publiee' and commentaire is null then
    raise exception 'Un commentaire est obligatoire pour refuser ou demander des modifications' using errcode = '22023';
  end if;

  select * into r from public.reutilisations where id = p_reutilisation_id for update;
  if not found then
    raise exception 'Projet introuvable' using errcode = 'P0002';
  end if;
  -- Comme pour les propositions : un modérateur ne décide pas de son propre projet (un admin le peut).
  if r.auteur_id = (select auth.uid()) and not public.est_admin() then
    raise exception 'Tu ne peux pas valider ton propre projet' using errcode = '42501';
  end if;

  update public.reutilisations
     set statut = p_decision,
         commentaire_moderation = commentaire,
         revue_par = (select auth.uid()),
         revue_le = now(),
         publie_le = case when p_decision = 'publiee' then coalesce(r.publie_le, now()) else r.publie_le end
   where id = p_reutilisation_id;

  insert into public.notifications (utilisateur_id, type, donnees, lien)
  values (r.auteur_id, 'reutilisation',
          jsonb_build_object('titre', r.titre, 'decision', p_decision, 'commentaire', commentaire),
          case when p_decision = 'publiee' then '/reuses' else '/my-reuses' end);
end;
$$;

revoke execute on function public.decider_reutilisation(uuid, text, text) from public, anon;
grant  execute on function public.decider_reutilisation(uuid, text, text) to authenticated;
revoke execute on function public.controler_reutilisation()          from public, anon, authenticated;
revoke execute on function public.notifier_nouvelle_reutilisation()  from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 5. Droits : un membre n'écrit que le contenu de ses projets
-- ---------------------------------------------------------------------
revoke all on public.etablissements, public.reutilisations, public.reutilisation_donnees from anon, authenticated;

grant select on public.etablissements to anon, authenticated;
grant insert (nom, sigle, ville, actif) on public.etablissements to authenticated;
grant update (nom, sigle, ville, actif) on public.etablissements to authenticated;
grant delete on public.etablissements to authenticated;

grant select on public.reutilisations to anon, authenticated;
grant insert (titre, description, type, url_code, url_demo, etablissement_id, etablissement_autre, auteurs, image_url)
  on public.reutilisations to authenticated;
grant update (titre, description, type, url_code, url_demo, etablissement_id, etablissement_autre, auteurs, image_url)
  on public.reutilisations to authenticated;
grant delete on public.reutilisations to authenticated;

grant select on public.reutilisation_donnees to anon, authenticated;
grant insert (reutilisation_id, dataset_id) on public.reutilisation_donnees to authenticated;
grant delete on public.reutilisation_donnees to authenticated;

grant select, insert, update, delete on public.etablissements, public.reutilisations, public.reutilisation_donnees to service_role;


-- ---------------------------------------------------------------------
-- 6. Règles RLS
-- ---------------------------------------------------------------------
alter table public.etablissements        enable row level security;
alter table public.reutilisations        enable row level security;
alter table public.reutilisation_donnees enable row level security;

drop policy if exists "Établissements : visibles de tous" on public.etablissements;
create policy "Établissements : visibles de tous" on public.etablissements
  for select using (true);

drop policy if exists "Établissements : gérés par les admins" on public.etablissements;
create policy "Établissements : gérés par les admins" on public.etablissements
  for all to authenticated using (public.est_admin()) with check (public.est_admin());

drop policy if exists "Réutilisations : publiées, ou de l'auteur, ou pour l'équipe" on public.reutilisations;
create policy "Réutilisations : publiées, ou de l'auteur, ou pour l'équipe" on public.reutilisations
  for select using (statut = 'publiee' or auteur_id = (select auth.uid()) or public.est_moderateur());

drop policy if exists "Réutilisations : un membre propose" on public.reutilisations;
create policy "Réutilisations : un membre propose" on public.reutilisations
  for insert to authenticated with check (auteur_id = (select auth.uid()));

drop policy if exists "Réutilisations : l'auteur modifie avant la publication" on public.reutilisations;
create policy "Réutilisations : l'auteur modifie avant la publication" on public.reutilisations
  for update to authenticated
  using (auteur_id = (select auth.uid()) and statut in ('en_attente', 'modifications_demandees'))
  with check (auteur_id = (select auth.uid()));

drop policy if exists "Réutilisations : l'auteur ou l'équipe la retire" on public.reutilisations;
create policy "Réutilisations : l'auteur ou l'équipe la retire" on public.reutilisations
  for delete to authenticated
  using (auteur_id = (select auth.uid()) or public.est_moderateur());

drop policy if exists "Données réutilisées : visibles avec leur projet" on public.reutilisation_donnees;
create policy "Données réutilisées : visibles avec leur projet" on public.reutilisation_donnees
  for select using (exists (select 1 from public.reutilisations r where r.id = reutilisation_id));

drop policy if exists "Données réutilisées : l'auteur les ajoute" on public.reutilisation_donnees;
create policy "Données réutilisées : l'auteur les ajoute" on public.reutilisation_donnees
  for insert to authenticated
  with check (exists (
    select 1 from public.reutilisations r
    where r.id = reutilisation_id and r.auteur_id = (select auth.uid())
      and r.statut in ('en_attente', 'modifications_demandees')
  ));

drop policy if exists "Données réutilisées : l'auteur les retire" on public.reutilisation_donnees;
create policy "Données réutilisées : l'auteur les retire" on public.reutilisation_donnees
  for delete to authenticated
  using (exists (
    select 1 from public.reutilisations r
    where r.id = reutilisation_id and r.auteur_id = (select auth.uid())
      and r.statut in ('en_attente', 'modifications_demandees')
  ));


-- ---------------------------------------------------------------------
-- 7. Stockage des captures
--    Chemin imposé : reutilisations/<id de l'utilisateur>/<fichier>
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('reutilisations', 'reutilisations', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Réutilisations : captures en lecture publique" on storage.objects;
create policy "Réutilisations : captures en lecture publique"
  on storage.objects for select
  using (bucket_id = 'reutilisations');

drop policy if exists "Réutilisations : chacun dépose ses captures" on storage.objects;
create policy "Réutilisations : chacun dépose ses captures"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'reutilisations' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Réutilisations : chacun supprime ses captures" on storage.objects;
create policy "Réutilisations : chacun supprime ses captures"
  on storage.objects for delete to authenticated
  using (bucket_id = 'reutilisations'
         and ((storage.foldername(name))[1] = (select auth.uid())::text or public.est_moderateur()));
