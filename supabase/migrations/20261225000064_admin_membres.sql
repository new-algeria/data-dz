-- =====================================================================
-- /admin/users : liste filtrée et triée côté base, fiche d'un membre, membres par école
-- =====================================================================
-- Réservé aux admins et à la permission membres.gerer (security definer : lit auth.users, auth.identities et
-- evenements_donnees). Aucune nouvelle donnée collectée : seulement des lectures pour l'administration.
--   1. admin_membres(...)            : une page de membres, filtres (recherche, rôle, bloqués, inscription,
--                                      mode de connexion, école, activité) et tri (inscription, réputation,
--                                      téléchargements, dernière connexion), avec le total.
--   2. admin_membre_detail(p_id)     : fiche d'un membre (compte, téléchargements, contributions, blocage).
--   3. admin_membres_par_ecole()     : nombre de membres par école (domaine de l'email), dont les 30 derniers jours.
-- Actif = connexion ou téléchargement depuis 7 jours ; dormant = ni l'un ni l'autre depuis 90 jours.
-- Relançable sans erreur.

create or replace function public.admin_verifier_membres()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.est_admin() or public.a_permission('membres.gerer')) then
    raise exception 'Réservé aux administrateurs' using errcode = '42501';
  end if;
end;
$$;

-- École d'un email : domaine exact ou sous-domaine, le domaine le plus long gagne.
create or replace function public.ecole_de_email(p_email text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select e.id
  from public.etablissements e, unnest(e.domaines) as d(domaine)
  where lower(split_part(p_email, '@', 2)) = d.domaine or lower(split_part(p_email, '@', 2)) like '%.' || d.domaine
  order by char_length(d.domaine) desc
  limit 1
$$;


-- ---------------------------------------------------------------------
-- 1. Liste
-- ---------------------------------------------------------------------
drop function if exists public.admin_membres(text, text, text, timestamptz, timestamptz, text, text, text, text, boolean, integer, integer);
create or replace function public.admin_membres(
  p_terme        text default null,
  p_role         text default null,
  p_statut       text default 'tous',          -- tous | bloques
  p_depuis       timestamptz default null,
  p_avant        timestamptz default null,
  p_fournisseur  text default null,            -- google | github | facebook | email (sans compte social)
  p_ecole        text default null,            -- id d'un établissement | _ecoles (toutes) | _sans (aucune)
  p_activite     text default null,            -- actifs | dormants | jamais (jamais téléchargé)
  p_tri          text default 'inscription',   -- inscription | reputation | telechargements | connexion
  p_croissant    boolean default false,
  p_page         integer default 0,
  p_taille       integer default 25
)
returns table (
  id uuid, pseudo text, nom_affiche text, avatar_url text, role text, role_code text, reputation integer,
  cree_le timestamptz, email text, fournisseurs text[], derniere_connexion timestamptz,
  nb_telechargements bigint, dernier_telechargement timestamptz, telechargements_jour bigint,
  etablissement_id uuid, bloque_motif text, bloque_le timestamptz, total bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_minuit timestamptz := (date_trunc('day', now() at time zone 'Africa/Algiers')) at time zone 'Africa/Algiers';
  v_terme text := nullif(btrim(coalesce(p_terme, '')), '');
begin
  perform public.admin_verifier_membres();
  p_taille := least(greatest(coalesce(p_taille, 25), 1), 100);

  return query
  with base as (
    select p.id, p.pseudo::text, p.nom_affiche::text, p.avatar_url::text, p.role::text, p.role_code::text,
           p.reputation::integer, p.cree_le,
           u.email::text as email, u.last_sign_in_at as derniere_connexion,
           coalesce((select array_agg(distinct i.provider::text order by i.provider::text) from auth.identities i where i.user_id = p.id), '{}') as fournisseurs,
           t.nb, t.dernier, t.jour,
           public.ecole_de_email(u.email::text) as etablissement_id,
           b.motif::text as bloque_motif, b.bloque_le
    from public.profils p
    left join auth.users u on u.id = p.id
    left join public.membres_bloques b on b.utilisateur_id = p.id
    left join lateral (
      select count(*) as nb, max(e.cree_le) as dernier, count(*) filter (where e.cree_le >= v_minuit) as jour
      from public.evenements_donnees e
      where e.utilisateur_id = p.id and e.type = 'telechargement'
    ) t on true
    where (v_terme is null or p.pseudo ilike '%' || v_terme || '%' or p.nom_affiche ilike '%' || v_terme || '%'
           or u.email ilike '%' || v_terme || '%')
      and (p_role is null or coalesce(p.role_code, p.role::text) = p_role)
      and (p_statut is distinct from 'bloques' or b.utilisateur_id is not null)
      and (p_depuis is null or p.cree_le >= p_depuis)
      and (p_avant is null or p.cree_le < p_avant)
  ),
  filtree as (
    select * from base
    where (p_fournisseur is null
           or (p_fournisseur = 'email' and not (base.fournisseurs && array['google', 'github', 'facebook']))
           or (p_fournisseur <> 'email' and p_fournisseur = any (base.fournisseurs)))
      and (p_ecole is null
           or (p_ecole = '_ecoles' and base.etablissement_id is not null)
           or (p_ecole = '_sans' and base.etablissement_id is null)
           or (p_ecole !~ '^_' and base.etablissement_id::text = p_ecole))
      and (p_activite is null
           or (p_activite = 'actifs' and (base.derniere_connexion >= now() - interval '7 days' or base.dernier >= now() - interval '7 days'))
           or (p_activite = 'dormants' and coalesce(base.derniere_connexion, base.cree_le) < now() - interval '90 days'
               and (base.dernier is null or base.dernier < now() - interval '90 days'))
           or (p_activite = 'jamais' and base.nb = 0))
  )
  select f.id, f.pseudo, f.nom_affiche, f.avatar_url, f.role, f.role_code, f.reputation, f.cree_le, f.email,
         f.fournisseurs, f.derniere_connexion, f.nb, f.dernier, f.jour, f.etablissement_id, f.bloque_motif, f.bloque_le,
         count(*) over () as total
  from filtree f
  order by
    case when not p_croissant then case p_tri
      when 'reputation' then f.reputation::double precision
      when 'telechargements' then f.nb::double precision
      when 'connexion' then extract(epoch from f.derniere_connexion)
      else extract(epoch from f.cree_le) end end desc nulls last,
    case when p_croissant then case p_tri
      when 'reputation' then f.reputation::double precision
      when 'telechargements' then f.nb::double precision
      when 'connexion' then extract(epoch from f.derniere_connexion)
      else extract(epoch from f.cree_le) end end asc nulls last,
    f.cree_le desc
  offset greatest(coalesce(p_page, 0), 0) * p_taille
  limit p_taille;
end;
$$;


-- ---------------------------------------------------------------------
-- 2. Fiche d'un membre
-- ---------------------------------------------------------------------
create or replace function public.admin_membre_detail(p_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_minuit timestamptz := (date_trunc('day', now() at time zone 'Africa/Algiers')) at time zone 'Africa/Algiers';
  v_resultat jsonb;
begin
  perform public.admin_verifier_membres();

  select jsonb_build_object(
    'email', u.email,
    'email_confirme', u.email_confirmed_at is not null,
    'fournisseurs', coalesce((select jsonb_agg(distinct i.provider) from auth.identities i where i.user_id = p_id), '[]'::jsonb),
    'derniere_connexion', u.last_sign_in_at,
    'etablissement_id', public.ecole_de_email(u.email::text),
    'telechargements', jsonb_build_object(
      'total', (select count(*) from public.evenements_donnees e where e.utilisateur_id = p_id and e.type = 'telechargement'),
      'jour', (select count(*) from public.evenements_donnees e where e.utilisateur_id = p_id and e.type = 'telechargement' and e.cree_le >= v_minuit),
      'trente_jours', (select count(*) from public.evenements_donnees e where e.utilisateur_id = p_id and e.type = 'telechargement' and e.cree_le >= now() - interval '30 days'),
      'dernier', (select max(e.cree_le) from public.evenements_donnees e where e.utilisateur_id = p_id and e.type = 'telechargement'),
      'donnees', coalesce((
        select jsonb_agg(jsonb_build_object('slug', x.slug, 'titre', x.titre, 'nombre', x.nombre) order by x.nombre desc)
        from (
          select d.slug, d.titre, count(*) as nombre
          from public.evenements_donnees e join public.datasets d on d.id = e.dataset_id
          where e.utilisateur_id = p_id and e.type = 'telechargement'
          group by d.slug, d.titre order by count(*) desc limit 5
        ) x), '[]'::jsonb)
    ),
    'contributions', jsonb_build_object(
      'propositions', (select count(*) from public.soumissions s where s.soumis_par = p_id),
      'propositions_publiees', (select count(*) from public.soumissions s where s.soumis_par = p_id and s.statut = 'publiee'),
      'projets', (select count(*) from public.reutilisations r where r.auteur_id = p_id),
      'projets_publies', (select count(*) from public.reutilisations r where r.auteur_id = p_id and r.statut = 'publiee'),
      'commentaires', (select count(*) from public.commentaires c where c.auteur_id = p_id and not c.supprime),
      'favoris', (select count(*) from public.favoris f where f.utilisateur_id = p_id)
    ),
    'blocage', (select jsonb_build_object('motif', b.motif, 'bloque_le', b.bloque_le,
                                          'bloque_par', (select pp.pseudo from public.profils pp where pp.id = b.bloque_par))
                from public.membres_bloques b where b.utilisateur_id = p_id)
  )
  into v_resultat
  from auth.users u
  where u.id = p_id;

  return v_resultat;
end;
$$;


-- ---------------------------------------------------------------------
-- 3. Membres par école
-- ---------------------------------------------------------------------
create or replace function public.admin_membres_par_ecole()
returns table (etablissement_id uuid, membres bigint, nouveaux_30j bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.admin_verifier_membres();
  return query
    select x.ecole, count(*), count(*) filter (where x.cree_le >= now() - interval '30 days')
    from (
      select public.ecole_de_email(u.email::text) as ecole, p.cree_le
      from public.profils p join auth.users u on u.id = p.id
    ) x
    where x.ecole is not null
    group by x.ecole
    order by count(*) desc;
end;
$$;


revoke all on function public.admin_verifier_membres() from public, anon;
revoke all on function public.ecole_de_email(text) from public, anon, authenticated;
revoke all on function public.admin_membres(text, text, text, timestamptz, timestamptz, text, text, text, text, boolean, integer, integer) from public, anon;
revoke all on function public.admin_membre_detail(uuid) from public, anon;
revoke all on function public.admin_membres_par_ecole() from public, anon;
grant execute on function public.admin_verifier_membres() to authenticated;
grant execute on function public.admin_membres(text, text, text, timestamptz, timestamptz, text, text, text, text, boolean, integer, integer) to authenticated;
grant execute on function public.admin_membre_detail(uuid) to authenticated;
grant execute on function public.admin_membres_par_ecole() to authenticated;
