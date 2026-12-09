-- =====================================================================
-- /admin/activity : fil général des actions des membres et de l'équipe (admins seulement)
-- =====================================================================
-- 1. journal_equipe : changements de rôle, blocages, commentaires masqués et décisions sur les projets, avec leur
--    auteur et leur date. Rempli par des triggers à partir de maintenant (auth.uid() = la personne connectée ; null
--    pour une modification faite dans le SQL Editor). Les décisions sur les propositions sont déjà dans `revues`.
-- 2. admin_activites(...) : une page du fil (curseur sur la date), filtres par types, membre, période.
--    Types : commentaire, proposition, projet, inscription, telechargement (regroupés par membre et par jour,
--    heure d'Alger), vote, favori, equipe.
-- 3. admin_activites_resume(...) : nombre d'éléments par type sur la période (pastilles des filtres).
-- Aucune nouvelle donnée personnelle : seulement les actions de l'équipe, lisibles des admins seuls.
-- Relançable sans erreur.

create table if not exists public.journal_equipe (
  id         uuid primary key default gen_random_uuid(),
  acteur_id  uuid references public.profils (id) on delete set null,
  action     text not null check (action in ('role', 'blocage', 'deblocage', 'commentaire_masque', 'commentaire_affiche', 'projet_decision')),
  membre_id  uuid references public.profils (id) on delete set null,   -- membre concerné
  objet_id   uuid,                                                      -- commentaire, projet…
  details    jsonb not null default '{}',
  cree_le    timestamptz not null default now()
);
create index if not exists journal_equipe_date_idx on public.journal_equipe (cree_le desc);

alter table public.journal_equipe enable row level security;
drop policy if exists "journal_equipe lu par les admins" on public.journal_equipe;
create policy "journal_equipe lu par les admins" on public.journal_equipe
  for select to authenticated using (public.est_admin());
revoke insert, update, delete on public.journal_equipe from anon, authenticated;

-- ---------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------
create or replace function public.journaliser_role()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.role_code is distinct from old.role_code then
    insert into public.journal_equipe (acteur_id, action, membre_id, details)
    values (auth.uid(), 'role', new.id, jsonb_build_object('ancien', old.role_code, 'nouveau', new.role_code));
  end if;
  return new;
end;
$$;
drop trigger if exists journaliser_role on public.profils;
create trigger journaliser_role after update of role_code on public.profils
  for each row execute function public.journaliser_role();

create or replace function public.journaliser_blocage()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.journal_equipe (acteur_id, action, membre_id, details)
    values (coalesce(auth.uid(), new.bloque_par), 'blocage', new.utilisateur_id, jsonb_build_object('motif', new.motif));
    return new;
  end if;
  insert into public.journal_equipe (acteur_id, action, membre_id, details)
  values (auth.uid(), 'deblocage', old.utilisateur_id, jsonb_build_object('motif', old.motif));
  return old;
end;
$$;
drop trigger if exists journaliser_blocage on public.membres_bloques;
create trigger journaliser_blocage after insert or delete on public.membres_bloques
  for each row execute function public.journaliser_blocage();

create or replace function public.journaliser_masquage()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.masque is distinct from old.masque then
    insert into public.journal_equipe (acteur_id, action, membre_id, objet_id, details)
    values (coalesce(auth.uid(), new.masque_par), case when new.masque then 'commentaire_masque' else 'commentaire_affiche' end,
            new.auteur_id, new.id, jsonb_build_object('dataset_id', new.dataset_id, 'extrait', left(new.contenu, 140)));
  end if;
  return new;
end;
$$;
drop trigger if exists journaliser_masquage on public.commentaires;
create trigger journaliser_masquage after update of masque on public.commentaires
  for each row execute function public.journaliser_masquage();

create or replace function public.journaliser_decision_projet()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.statut is distinct from old.statut and new.statut in ('publiee', 'refusee', 'modifications_demandees') then
    insert into public.journal_equipe (acteur_id, action, membre_id, objet_id, details)
    values (coalesce(auth.uid(), new.revue_par), 'projet_decision', new.auteur_id, new.id,
            jsonb_build_object('decision', new.statut, 'titre', new.titre, 'commentaire', new.commentaire_moderation));
  end if;
  return new;
end;
$$;
drop trigger if exists journaliser_decision_projet on public.reutilisations;
create trigger journaliser_decision_projet after update of statut on public.reutilisations
  for each row execute function public.journaliser_decision_projet();

revoke all on function public.journaliser_role() from public, anon, authenticated;
revoke all on function public.journaliser_blocage() from public, anon, authenticated;
revoke all on function public.journaliser_masquage() from public, anon, authenticated;
revoke all on function public.journaliser_decision_projet() from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- Fil
-- ---------------------------------------------------------------------
drop function if exists public.admin_activites(text[], text, timestamptz, timestamptz, timestamptz, integer);
create or replace function public.admin_activites(
  p_types    text[] default null,        -- null = tous
  p_terme    text default null,          -- pseudo ou nom du membre (auteur de l'action)
  p_depuis   timestamptz default null,
  p_avant    timestamptz default null,
  p_curseur  timestamptz default null,   -- page suivante : éléments strictement plus anciens
  p_limite   integer default 50
)
returns table (
  type text, cree_le timestamptz, objet_id uuid,
  membre_id uuid, membre_pseudo text, membre_nom text, membre_avatar text, membre_role text, membre_role_code text, membre_cree_le timestamptz,
  dataset_slug text, dataset_titre jsonb, titre text, texte text, details jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_terme text := nullif(btrim(coalesce(p_terme, '')), '');
  v_fin timestamptz := least(coalesce(p_curseur, 'infinity'), coalesce(p_avant, 'infinity'));
  v_debut timestamptz := coalesce(p_depuis, '-infinity');
  v_ids uuid[];
begin
  if not public.est_admin() then
    raise exception 'Réservé aux administrateurs' using errcode = '42501';
  end if;
  -- Membre cherché : filtré dans chaque branche (sinon la limite par branche pourrait cacher ses actions).
  if v_terme is not null then
    v_ids := array(select p.id from public.profils p
                   where p.pseudo ilike '%' || v_terme || '%' or p.nom_affiche ilike '%' || v_terme || '%' limit 200);
  end if;
  p_limite := least(greatest(coalesce(p_limite, 50), 1), 100);

  return query
  with fil as (
    (select 'commentaire'::text as type, c.cree_le, c.id as objet_id, c.auteur_id as membre_id, c.dataset_id,
            null::text as titre, case when c.supprime then null else left(c.contenu, 600) end as texte,
            jsonb_build_object('masque', c.masque, 'supprime', c.supprime, 'reponse', c.parent_id is not null) as details
     from public.commentaires c
     where (p_types is null or 'commentaire' = any (p_types)) and (v_ids is null or c.auteur_id = any (v_ids)) and c.cree_le < v_fin and c.cree_le >= v_debut
     order by c.cree_le desc limit p_limite)
    union all
    (select 'proposition', s.cree_le, s.id, s.soumis_par, s.dataset_id,
            coalesce(s.titre ->> 'fr', s.titre ->> 'en', s.titre ->> 'ar'), left(s.description ->> 'fr', 280),
            jsonb_build_object('type_soumission', s.type, 'statut', s.statut)
     from public.soumissions s
     where (p_types is null or 'proposition' = any (p_types)) and (v_ids is null or s.soumis_par = any (v_ids)) and s.cree_le < v_fin and s.cree_le >= v_debut
     order by s.cree_le desc limit p_limite)
    union all
    (select 'projet', r.cree_le, r.id, r.auteur_id, null::uuid, r.titre, left(r.description, 280),
            jsonb_build_object('statut', r.statut, 'type_projet', r.type, 'url_code', r.url_code)
     from public.reutilisations r
     where (p_types is null or 'projet' = any (p_types)) and (v_ids is null or r.auteur_id = any (v_ids)) and r.cree_le < v_fin and r.cree_le >= v_debut
     order by r.cree_le desc limit p_limite)
    union all
    (select 'inscription', p.cree_le, p.id, p.id, null::uuid, null, null,
            jsonb_build_object(
              'fournisseurs', coalesce((select jsonb_agg(distinct i.provider) from auth.identities i where i.user_id = p.id), '[]'::jsonb),
              'etablissement_id', public.ecole_de_email(u.email::text))
     from public.profils p left join auth.users u on u.id = p.id
     where (p_types is null or 'inscription' = any (p_types)) and (v_ids is null or p.id = any (v_ids)) and p.cree_le < v_fin and p.cree_le >= v_debut
     order by p.cree_le desc limit p_limite)
    union all
    -- Téléchargements : une ligne par membre et par jour (heure d'Alger), datée du dernier téléchargement du jour.
    (select 'telechargement', t.dernier, null::uuid, t.utilisateur_id, case when t.nb_donnees = 1 then t.premiere_donnee end,
            null, null, jsonb_build_object('nombre', t.nombre, 'nb_donnees', t.nb_donnees, 'donnees', t.donnees)
     from (
       select e.utilisateur_id, max(e.cree_le) as dernier, count(*) as nombre, count(distinct e.dataset_id) as nb_donnees,
              (array_agg(e.dataset_id))[1] as premiere_donnee,
              (select jsonb_agg(jsonb_build_object('slug', d.slug, 'titre', d.titre))
               from public.datasets d where d.id = any ((array_agg(distinct e.dataset_id))[1:5])) as donnees
       from public.evenements_donnees e
       where (p_types is null or 'telechargement' = any (p_types)) and (v_ids is null or e.utilisateur_id = any (v_ids)) and e.type = 'telechargement' and e.utilisateur_id is not null
         and e.cree_le < v_fin and e.cree_le >= v_debut
       group by e.utilisateur_id, (e.cree_le at time zone 'Africa/Algiers')::date
     ) t
     order by t.dernier desc limit p_limite)
    union all
    (select 'vote', v.mis_a_jour_le, null::uuid, v.utilisateur_id, v.dataset_id, null, null, jsonb_build_object('valeur', v.valeur)
     from public.votes v
     where (p_types is null or 'vote' = any (p_types)) and (v_ids is null or v.utilisateur_id = any (v_ids)) and v.mis_a_jour_le < v_fin and v.mis_a_jour_le >= v_debut
     order by v.mis_a_jour_le desc limit p_limite)
    union all
    (select 'favori', f.cree_le, null::uuid, f.utilisateur_id, f.dataset_id, null, null, '{}'::jsonb
     from public.favoris f
     where (p_types is null or 'favori' = any (p_types)) and (v_ids is null or f.utilisateur_id = any (v_ids)) and f.cree_le < v_fin and f.cree_le >= v_debut
     order by f.cree_le desc limit p_limite)
    union all
    -- Équipe : journal (rôles, blocages, masquages, projets) et décisions sur les propositions (table revues).
    (select 'equipe', j.cree_le, j.objet_id, j.acteur_id, (j.details ->> 'dataset_id')::uuid, j.action, null,
            j.details || jsonb_build_object('cible_id', j.membre_id,
                                            'cible_pseudo', (select pp.pseudo from public.profils pp where pp.id = j.membre_id))
     from public.journal_equipe j
     where (p_types is null or 'equipe' = any (p_types)) and (v_ids is null or j.acteur_id = any (v_ids) or j.membre_id = any (v_ids)) and j.cree_le < v_fin and j.cree_le >= v_debut
     order by j.cree_le desc limit p_limite)
    union all
    (select 'equipe', rv.cree_le, rv.soumission_id, rv.relecteur_id, null::uuid, 'proposition_decision', rv.commentaire,
            jsonb_build_object('decision', rv.decision::text,
                               'titre', coalesce(s.titre ->> 'fr', s.titre ->> 'en', s.titre ->> 'ar'),
                               'cible_id', s.soumis_par,
                               'cible_pseudo', (select pp.pseudo from public.profils pp where pp.id = s.soumis_par))
     from public.revues rv join public.soumissions s on s.id = rv.soumission_id
     where (p_types is null or 'equipe' = any (p_types)) and (v_ids is null or rv.relecteur_id = any (v_ids) or s.soumis_par = any (v_ids)) and rv.cree_le < v_fin and rv.cree_le >= v_debut
     order by rv.cree_le desc limit p_limite)
  )
  select f.type, f.cree_le, f.objet_id,
         m.id, m.pseudo::text, m.nom_affiche::text, m.avatar_url::text, m.role::text, m.role_code::text, m.cree_le,
         d.slug::text, d.titre, f.titre, f.texte, f.details
  from fil f
  left join public.profils m on m.id = f.membre_id
  left join public.datasets d on d.id = f.dataset_id
  order by f.cree_le desc
  limit p_limite;
end;
$$;

-- Nombre d'éléments par type sur la période (téléchargements : lignes membre × jour, comme dans le fil).
drop function if exists public.admin_activites_resume(timestamptz, timestamptz);
create or replace function public.admin_activites_resume(p_depuis timestamptz default null, p_avant timestamptz default null)
returns table (type text, nombre bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_debut timestamptz := coalesce(p_depuis, '-infinity');
  v_fin timestamptz := coalesce(p_avant, 'infinity');
begin
  if not public.est_admin() then
    raise exception 'Réservé aux administrateurs' using errcode = '42501';
  end if;
  return query
    select 'commentaire', count(*) from public.commentaires c where c.cree_le >= v_debut and c.cree_le < v_fin
    union all select 'proposition', count(*) from public.soumissions s where s.cree_le >= v_debut and s.cree_le < v_fin
    union all select 'projet', count(*) from public.reutilisations r where r.cree_le >= v_debut and r.cree_le < v_fin
    union all select 'inscription', count(*) from public.profils p where p.cree_le >= v_debut and p.cree_le < v_fin
    union all select 'telechargement', count(distinct (e.utilisateur_id, (e.cree_le at time zone 'Africa/Algiers')::date))
              from public.evenements_donnees e
              where e.type = 'telechargement' and e.utilisateur_id is not null and e.cree_le >= v_debut and e.cree_le < v_fin
    union all select 'vote', count(*) from public.votes v where v.mis_a_jour_le >= v_debut and v.mis_a_jour_le < v_fin
    union all select 'favori', count(*) from public.favoris f where f.cree_le >= v_debut and f.cree_le < v_fin
    union all select 'equipe', (select count(*) from public.journal_equipe j where j.cree_le >= v_debut and j.cree_le < v_fin)
                             + (select count(*) from public.revues rv where rv.cree_le >= v_debut and rv.cree_le < v_fin);
end;
$$;

revoke all on function public.admin_activites(text[], text, timestamptz, timestamptz, timestamptz, integer) from public, anon;
revoke all on function public.admin_activites_resume(timestamptz, timestamptz) from public, anon;
grant execute on function public.admin_activites(text[], text, timestamptz, timestamptz, timestamptz, integer) to authenticated;
grant execute on function public.admin_activites_resume(timestamptz, timestamptz) to authenticated;
