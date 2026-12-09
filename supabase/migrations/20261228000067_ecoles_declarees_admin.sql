-- =====================================================================
-- /admin/users et /admin/schools : l'école déclarée compte aussi
-- =====================================================================
-- Jusqu'ici, l'école d'un membre (filtre, bandeau « Écoles », pastille de la liste) venait seulement du domaine
-- de son email (ecole_de_email, migration 20261225000064). Elle vient désormais :
--   1. du domaine de l'email s'il est reconnu (vérifié par la confirmation de l'email) ;
--   2. sinon de l'école choisie dans la liste par le membre (membres_ecoles, statut « renseignee »,
--      migration 20261227000066), qu'elle soit publique ou non (réservé aux admins et à membres.gerer).
-- Une école « Autre » (texte libre) n'a pas d'identifiant : elle n'entre dans aucun filtre.
-- Aucune nouvelle donnée collectée. Relançable sans erreur.

-- École d'un membre et d'où elle vient (« email » ou « declaree »). Interne : appelée par les fonctions admin.
create or replace function public.ecole_du_membre(p_id uuid, p_email text)
returns table (ecole uuid, source text)
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(e.ecole, d.etablissement_id),
         case when e.ecole is not null then 'email' when d.etablissement_id is not null then 'declaree' end
  from (select public.ecole_de_email(p_email) as ecole) e
  left join public.membres_ecoles d
    on d.utilisateur_id = p_id and d.statut = 'renseignee' and d.etablissement_id is not null
$$;


-- ---------------------------------------------------------------------
-- 1. Liste (nouvelle colonne ecole_source)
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
  etablissement_id uuid, ecole_source text, bloque_motif text, bloque_le timestamptz, total bigint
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
           x.ecole as etablissement_id, x.source as ecole_source,
           b.motif::text as bloque_motif, b.bloque_le
    from public.profils p
    left join auth.users u on u.id = p.id
    left join public.membres_bloques b on b.utilisateur_id = p.id
    left join lateral public.ecole_du_membre(p.id, u.email::text) x on true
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
         f.fournisseurs, f.derniere_connexion, f.nb, f.dernier, f.jour, f.etablissement_id, f.ecole_source, f.bloque_motif, f.bloque_le,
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
-- 2. Membres par école : par l'email ou déclarés (colonne declares)
-- ---------------------------------------------------------------------
drop function if exists public.admin_membres_par_ecole();
create or replace function public.admin_membres_par_ecole()
returns table (etablissement_id uuid, membres bigint, nouveaux_30j bigint, declares bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.admin_verifier_membres();
  return query
    select x.ecole, count(*), count(*) filter (where p.cree_le >= now() - interval '30 days'),
           count(*) filter (where x.source = 'declaree')
    from public.profils p
    left join auth.users u on u.id = p.id
    cross join lateral public.ecole_du_membre(p.id, u.email::text) x
    where x.ecole is not null
    group by x.ecole
    order by count(*) desc;
end;
$$;


revoke all on function public.ecole_du_membre(uuid, text) from public, anon, authenticated;
revoke all on function public.admin_membres(text, text, text, timestamptz, timestamptz, text, text, text, text, boolean, integer, integer) from public, anon;
revoke all on function public.admin_membres_par_ecole() from public, anon;
grant execute on function public.admin_membres(text, text, text, timestamptz, timestamptz, text, text, text, text, boolean, integer, integer) to authenticated;
grant execute on function public.admin_membres_par_ecole() to authenticated;
