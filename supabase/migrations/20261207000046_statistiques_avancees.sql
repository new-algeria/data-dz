-- =====================================================================
-- Statistiques avancées de /admin/analytics (à appliquer avant de déployer le site, puis l'API pour le résumé du lundi)
--
-- 1. analytics_verifier accepte aussi le service_role (résumé hebdomadaire envoyé par l'API).
-- 2. analytics_donnees : vues et téléchargements de chaque donnée sur une période (tendances, intérêt sans
--    téléchargement, données dormantes).
-- 3. analytics_heures : activité par jour de la semaine et par heure (heure d'Alger).
-- 4. analytics_membres : par semaine, inscrits, inscrits qui ont téléchargé, membres actifs, membres qui reviennent.
-- 5. analytics_comptes_du_jour : comptes qui téléchargent beaucoup aujourd'hui (limite de 50), avec leur blocage.
-- 6. Recherches sans résultat : table agrégée par jour (terme, langue, compteur), écrite par
--    rpc("noter_recherche_sans_resultat") (visiteurs compris, sans compte ni adresse IP), lue par analytics_recherches.
-- 7. Repères de la courbe (posts sur les réseaux, évènements) : table analytics_reperes, admins seulement.
--
-- Relançable sans erreur.
-- =====================================================================

-- 1. Vérification commune : admin connecté, ou service_role (API).
create or replace function public.analytics_verifier(p_debut timestamptz, p_fin timestamptz)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.est_admin() or coalesce((select auth.role()), '') = 'service_role' or current_setting('role', true) = 'service_role') then
    raise exception 'Réservé aux administrateurs' using errcode = '42501';
  end if;
  if p_debut is null or p_fin is null or p_fin <= p_debut then
    raise exception 'Période invalide' using errcode = '22023';
  end if;
end;
$$;
revoke all on function public.analytics_verifier(timestamptz, timestamptz) from public, anon;
grant execute on function public.analytics_verifier(timestamptz, timestamptz) to authenticated, service_role;
grant execute on function public.analytics_series(timestamptz, timestamptz, text) to service_role;
grant execute on function public.analytics_top_donnees(timestamptz, timestamptz, integer) to service_role;

-- 2. Chaque donnée qui a eu au moins un évènement sur la période.
create or replace function public.analytics_donnees(p_debut timestamptz, p_fin timestamptz)
returns table (slug text, titre jsonb, vues bigint, telechargements bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.analytics_verifier(p_debut, p_fin);
  return query
    select d.slug, d.titre,
           count(*) filter (where e.type = 'vue')::bigint,
           count(*) filter (where e.type = 'telechargement')::bigint
    from public.evenements_donnees e
    join public.datasets d on d.id = e.dataset_id
    where e.cree_le >= p_debut and e.cree_le < p_fin
    group by d.slug, d.titre;
end;
$$;
revoke all on function public.analytics_donnees(timestamptz, timestamptz) from public, anon;
grant execute on function public.analytics_donnees(timestamptz, timestamptz) to authenticated, service_role;

-- 3. Jour de la semaine (1 = lundi … 7 = dimanche) et heure, à l'heure d'Alger.
create or replace function public.analytics_heures(p_debut timestamptz, p_fin timestamptz)
returns table (jour integer, heure integer, vues bigint, telechargements bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.analytics_verifier(p_debut, p_fin);
  return query
    select extract(isodow from e.cree_le at time zone 'Africa/Algiers')::integer,
           extract(hour from e.cree_le at time zone 'Africa/Algiers')::integer,
           count(*) filter (where e.type = 'vue')::bigint,
           count(*) filter (where e.type = 'telechargement')::bigint
    from public.evenements_donnees e
    where e.cree_le >= p_debut and e.cree_le < p_fin
    group by 1, 2;
end;
$$;
revoke all on function public.analytics_heures(timestamptz, timestamptz) from public, anon;
grant execute on function public.analytics_heures(timestamptz, timestamptz) to authenticated, service_role;

-- 4. Par semaine (lundi, heure d'Alger) : inscrits, inscrits de la semaine qui ont déjà téléchargé,
--    membres qui ont téléchargé, et parmi eux ceux qui avaient déjà téléchargé une semaine précédente.
create or replace function public.analytics_membres(p_debut timestamptz, p_fin timestamptz)
returns table (semaine timestamptz, inscrits bigint, inscrits_actifs bigint, actifs bigint, revenants bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.analytics_verifier(p_debut, p_fin);
  return query
    with semaines as (
      select generate_series(date_trunc('week', p_debut, 'Africa/Algiers'), date_trunc('week', p_fin - interval '1 second', 'Africa/Algiers'), interval '1 week') as semaine
    ),
    telechargeurs as (
      select e.utilisateur_id, min(e.cree_le) as premier
      from public.evenements_donnees e
      where e.type = 'telechargement' and e.utilisateur_id is not null
      group by e.utilisateur_id
    ),
    inscriptions as (
      select date_trunc('week', p.cree_le, 'Africa/Algiers') as semaine,
             count(*) as inscrits,
             count(t.utilisateur_id) as inscrits_actifs
      from public.profils p
      left join telechargeurs t on t.utilisateur_id = p.id
      where p.cree_le >= p_debut and p.cree_le < p_fin
      group by 1
    ),
    activite as (
      select date_trunc('week', e.cree_le, 'Africa/Algiers') as semaine,
             count(distinct e.utilisateur_id) as actifs,
             count(distinct e.utilisateur_id) filter (where t.premier < date_trunc('week', e.cree_le, 'Africa/Algiers')) as revenants
      from public.evenements_donnees e
      join telechargeurs t on t.utilisateur_id = e.utilisateur_id
      where e.type = 'telechargement' and e.cree_le >= p_debut and e.cree_le < p_fin
      group by 1
    )
    select s.semaine,
           coalesce(i.inscrits, 0)::bigint, coalesce(i.inscrits_actifs, 0)::bigint,
           coalesce(a.actifs, 0)::bigint, coalesce(a.revenants, 0)::bigint
    from semaines s
    left join inscriptions i using (semaine)
    left join activite a using (semaine)
    order by s.semaine;
end;
$$;
revoke all on function public.analytics_membres(timestamptz, timestamptz) from public, anon;
grant execute on function public.analytics_membres(timestamptz, timestamptz) to authenticated, service_role;

-- 5. Comptes qui téléchargent le plus aujourd'hui (heure d'Alger), au moins p_minimum fois.
create or replace function public.analytics_comptes_du_jour(p_minimum integer default 20)
returns table (utilisateur_id uuid, pseudo text, nom_affiche text, avatar_url text, telechargements bigint, donnees bigint, dernier timestamptz, bloque boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  debut timestamptz := date_trunc('day', now(), 'Africa/Algiers');
begin
  perform public.analytics_verifier(debut, debut + interval '1 day');
  return query
    select e.utilisateur_id, p.pseudo, p.nom_affiche, p.avatar_url,
           count(*)::bigint, count(distinct e.dataset_id)::bigint, max(e.cree_le),
           exists (select 1 from public.membres_bloques b where b.utilisateur_id = e.utilisateur_id)
    from public.evenements_donnees e
    left join public.profils p on p.id = e.utilisateur_id
    where e.type = 'telechargement' and e.utilisateur_id is not null and e.cree_le >= debut
    group by e.utilisateur_id, p.pseudo, p.nom_affiche, p.avatar_url
    having count(*) >= greatest(coalesce(p_minimum, 20), 1)
    order by 5 desc
    limit 50;
end;
$$;
revoke all on function public.analytics_comptes_du_jour(integer) from public, anon;
grant execute on function public.analytics_comptes_du_jour(integer) to authenticated, service_role;

-- 6. Recherches sans résultat : seulement le terme (nettoyé, 2 à 80 caractères), la langue et le jour.
create table if not exists public.recherches_sans_resultat (
  jour     date not null,
  terme    text not null check (char_length(terme) between 2 and 80),
  langue   text not null default 'fr' check (langue in ('fr', 'en', 'ar')),
  nombre   integer not null default 1 check (nombre > 0),
  primary key (jour, terme, langue)
);
comment on table public.recherches_sans_resultat is
  'Termes cherchés sur le site sans aucun résultat, comptés par jour. Ni compte ni adresse IP. Gardés 12 mois. Lecture : admins ; écriture : rpc noter_recherche_sans_resultat.';
alter table public.recherches_sans_resultat enable row level security;
revoke all on public.recherches_sans_resultat from public, anon, authenticated;

create or replace function public.noter_recherche_sans_resultat(p_terme text, p_langue text default 'fr')
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_terme text := lower(btrim(regexp_replace(coalesce(p_terme, ''), '\s+', ' ', 'g')));
  v_langue text := case when p_langue in ('fr', 'en', 'ar') then p_langue else 'fr' end;
  aujourdhui date := (now() at time zone 'Africa/Algiers')::date;
begin
  if char_length(v_terme) < 2 or char_length(v_terme) > 80 then
    return;
  end if;
  -- Garde-fou contre le remplissage : au plus 2 000 termes différents par jour.
  if (select count(*) from public.recherches_sans_resultat where jour = aujourdhui) >= 2000
     and not exists (select 1 from public.recherches_sans_resultat where jour = aujourdhui and terme = v_terme and langue = v_langue) then
    return;
  end if;
  insert into public.recherches_sans_resultat as r (jour, terme, langue)
  values (aujourdhui, v_terme, v_langue)
  on conflict (jour, terme, langue) do update set nombre = least(r.nombre + 1, 1000000);
  -- Conservation : 12 mois.
  if random() < 0.01 then
    delete from public.recherches_sans_resultat where jour < aujourdhui - interval '12 months';
  end if;
end;
$$;
revoke all on function public.noter_recherche_sans_resultat(text, text) from public;
grant execute on function public.noter_recherche_sans_resultat(text, text) to anon, authenticated;

create or replace function public.analytics_recherches(p_debut timestamptz, p_fin timestamptz, p_limite integer default 30)
returns table (terme text, nombre bigint, jours bigint, dernier date)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.analytics_verifier(p_debut, p_fin);
  return query
    select r.terme, sum(r.nombre)::bigint, count(distinct r.jour)::bigint, max(r.jour)
    from public.recherches_sans_resultat r
    where r.jour >= (p_debut at time zone 'Africa/Algiers')::date and r.jour < (p_fin at time zone 'Africa/Algiers')::date + 1
    group by r.terme
    order by 2 desc, 4 desc, 1
    limit least(greatest(coalesce(p_limite, 30), 1), 100);
end;
$$;
revoke all on function public.analytics_recherches(timestamptz, timestamptz, integer) from public, anon;
grant execute on function public.analytics_recherches(timestamptz, timestamptz, integer) to authenticated, service_role;

-- 7. Repères affichés sur la courbe (un post Instagram, un article…), gérés par les admins.
create table if not exists public.analytics_reperes (
  id        bigint generated always as identity primary key,
  jour      date not null,
  libelle   text not null check (char_length(libelle) between 1 and 80),
  cree_par  uuid references public.profils (id) on delete set null default auth.uid(),
  cree_le   timestamptz not null default now()
);
alter table public.analytics_reperes enable row level security;
revoke all on public.analytics_reperes from public, anon;
grant select, insert, delete on public.analytics_reperes to authenticated;
grant select on public.analytics_reperes to service_role;

drop policy if exists analytics_reperes_admins on public.analytics_reperes;
create policy analytics_reperes_admins on public.analytics_reperes
  for all to authenticated
  using (public.est_admin())
  with check (public.est_admin());
