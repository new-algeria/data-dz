-- =====================================================================
-- /admin/users : domaines d'email à découvrir (organismes, entreprises)
-- =====================================================================
-- Le domaine d'un email dit parfois d'où vient un membre. Il est rangé dans un genre :
--   etablissement : école de la table etablissements (ecole_de_email), toujours prioritaire ;
--   sinon le choix de l'équipe (table domaines_email, sous-domaines compris) ;
--   sinon automatiquement : personnel (gmail, free.fr…), academique (.edu, univ-…), organisme (le reste).
-- L'école DÉCLARÉE par un membre n'entre pas ici : inscrit avec l'email de son entreprise et ancien d'une école,
-- il est compté des deux côtés.
-- Réservé aux admins et à membres.gerer. Aucune nouvelle donnée collectée. Relançable sans erreur.

create table if not exists public.domaines_email (
  domaine     text primary key check (domaine ~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$' and length(domaine) <= 253),
  genre       text not null check (genre in ('organisme', 'academique', 'personnel')),
  nom         text check (length(btrim(nom)) between 1 and 80),
  modifie_par uuid references public.profils (id) on delete set null,
  modifie_le  timestamptz not null default now()
);

-- Aucun accès direct : lecture et écriture par les fonctions ci-dessous.
alter table public.domaines_email enable row level security;
revoke all on table public.domaines_email from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 1. Classement d'un email (interne)
-- ---------------------------------------------------------------------
-- Les deux motifs sont les mêmes que dans src/lib/comptes.ts (un test le vérifie).
create or replace function public.classement_email(p_email text)
returns table (domaine text, genre text, nom text, classe boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(c.domaine, d.domaine),
         case
           when public.ecole_de_email(p_email) is not null then 'etablissement'
           when c.genre is not null then c.genre
           when d.domaine ~ '^((gmail|googlemail|yahoo|ymail|rocketmail|hotmail|outlook|live|msn|icloud|aol|proton|protonmail|gmx|yandex|zoho|tutanota|tuta|yopmail|mailinator)\.([a-z]{2,4}|(co|com)\.[a-z]{2})|(me|mac|mail|email|duck|fastmail|hey|qq|163|126|naver|rediffmail|caramail)\.com|(mail|list|bk|inbox|rambler)\.ru|(free|orange|wanadoo|laposte|sfr|neuf|bbox|numericable|aliceadsl|club-internet|cegetel|voila|noos|9online)\.(fr|net)|pm\.me|privaterelay\.appleid\.com|(web|t-online|freenet)\.de|(libero|virgilio|tiscali)\.it|(skynet|telenet)\.be|(videotron|sympatico)\.ca|bluewin\.ch|(btinternet|sky)\.com|djaweb\.dz)$' then 'personnel'
           when d.domaine ~ '(^|\.)(edu|ac)(\.|$)|(^|[.-])univ(ersi|[.-]|$)' then 'academique'
           else 'organisme'
         end,
         c.nom,
         c.domaine is not null
  from (select lower(split_part(btrim(p_email), '@', 2)) as domaine) d
  left join lateral (
    select e.domaine, e.genre, e.nom
    from public.domaines_email e
    where d.domaine = e.domaine or right(d.domaine, length(e.domaine) + 1) = '.' || e.domaine
    order by length(e.domaine) desc
    limit 1
  ) c on true
  where d.domaine ~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$'
$$;


-- ---------------------------------------------------------------------
-- 2. Domaines des membres (bandeau « Domaines à découvrir »)
-- ---------------------------------------------------------------------
-- Ni les écoles connues, ni les messageries reconnues d'office ; celles que l'équipe a ignorées restent
-- renvoyées (genre personnel, classe = true) pour pouvoir revenir en arrière.
create or replace function public.admin_domaines_email()
returns table (domaine text, genre text, nom text, classe boolean, membres bigint, nouveaux_30j bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.admin_verifier_membres();
  return query
    select g.domaine, g.genre, g.nom, g.classe, count(*),
           count(*) filter (where p.cree_le >= now() - interval '30 days')
    from public.profils p
    join auth.users u on u.id = p.id
    cross join lateral public.classement_email(u.email::text) g
    where g.genre in ('organisme', 'academique') or (g.genre = 'personnel' and g.classe)
    group by g.domaine, g.genre, g.nom, g.classe
    order by count(*) desc, max(p.cree_le) desc;
end;
$$;


-- ---------------------------------------------------------------------
-- 3. Classer un domaine (p_genre null : retour au classement automatique)
-- ---------------------------------------------------------------------
create or replace function public.admin_classer_domaine(p_domaine text, p_genre text default null, p_nom text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_domaine text := lower(btrim(coalesce(p_domaine, '')));
begin
  perform public.admin_verifier_membres();
  if p_genre is null then
    delete from public.domaines_email d where d.domaine = v_domaine;
    return;
  end if;
  if p_genre not in ('organisme', 'academique', 'personnel') then
    raise exception 'Genre inconnu' using errcode = '22023';
  end if;
  -- Seulement un domaine qu'un membre utilise vraiment : « edu.dz » avalerait toutes les écoles.
  if not exists (select 1 from auth.users u where lower(split_part(btrim(u.email::text), '@', 2)) = v_domaine)
     and not exists (select 1 from public.domaines_email d where d.domaine = v_domaine) then
    raise exception 'Aucun membre avec ce domaine' using errcode = '22023';
  end if;
  insert into public.domaines_email as d (domaine, genre, nom, modifie_par, modifie_le)
  values (v_domaine, p_genre, nullif(left(btrim(coalesce(p_nom, '')), 80), ''), auth.uid(), now())
  on conflict on constraint domaines_email_pkey do update
    set genre = excluded.genre, nom = excluded.nom, modifie_par = excluded.modifie_par, modifie_le = now();
end;
$$;


-- ---------------------------------------------------------------------
-- 4. Liste : filtres p_genre_email et p_domaine, colonnes domaine, domaine_genre, domaine_nom
-- ---------------------------------------------------------------------
drop function if exists public.admin_membres(text, text, text, timestamptz, timestamptz, text, text, text, text, boolean, integer, integer);
drop function if exists public.admin_membres(text, text, text, timestamptz, timestamptz, text, text, text, text, boolean, integer, integer, text, text);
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
  p_taille       integer default 25,
  p_genre_email  text default null,            -- organisme | academique | etablissement | personnel
  p_domaine      text default null             -- domaine de regroupement (admin_domaines_email)
)
returns table (
  id uuid, pseudo text, nom_affiche text, avatar_url text, role text, role_code text, reputation integer,
  cree_le timestamptz, email text, fournisseurs text[], derniere_connexion timestamptz,
  nb_telechargements bigint, dernier_telechargement timestamptz, telechargements_jour bigint,
  etablissement_id uuid, ecole_source text, bloque_motif text, bloque_le timestamptz,
  domaine text, domaine_genre text, domaine_nom text, total bigint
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
           b.motif::text as bloque_motif, b.bloque_le,
           g.domaine, g.genre as domaine_genre, g.nom as domaine_nom
    from public.profils p
    left join auth.users u on u.id = p.id
    left join public.membres_bloques b on b.utilisateur_id = p.id
    left join lateral public.ecole_du_membre(p.id, u.email::text) x on true
    left join lateral public.classement_email(u.email::text) g on true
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
      and (p_genre_email is null or base.domaine_genre = p_genre_email)
      and (p_domaine is null or base.domaine = lower(p_domaine))
  )
  select f.id, f.pseudo, f.nom_affiche, f.avatar_url, f.role, f.role_code, f.reputation, f.cree_le, f.email,
         f.fournisseurs, f.derniere_connexion, f.nb, f.dernier, f.jour, f.etablissement_id, f.ecole_source, f.bloque_motif, f.bloque_le,
         f.domaine, f.domaine_genre, f.domaine_nom,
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


revoke all on function public.classement_email(text) from public, anon, authenticated;
revoke all on function public.admin_domaines_email() from public, anon;
revoke all on function public.admin_classer_domaine(text, text, text) from public, anon;
revoke all on function public.admin_membres(text, text, text, timestamptz, timestamptz, text, text, text, text, boolean, integer, integer, text, text) from public, anon;
grant execute on function public.admin_domaines_email() to authenticated;
grant execute on function public.admin_classer_domaine(text, text, text) to authenticated;
grant execute on function public.admin_membres(text, text, text, timestamptz, timestamptz, text, text, text, text, boolean, integer, integer, text, text) to authenticated;
