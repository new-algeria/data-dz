-- =====================================================================
-- Accueil : entreprises et organismes des membres, à côté des écoles
-- =====================================================================
-- Demande du responsable (janvier 2027) : sous le hero, les 4 cases « Rejoins N membres venus de … » montrent
-- d'abord les écoles, puis tournent avec les entreprises et organismes des membres.
--   * Seulement des organismes d'où vient vraiment un membre : domaine d'un email CONFIRMÉ, rangé « organisme » dans
--     domaines_email, avec un logo. Jamais « ils nous utilisent » ni « partenaires ».
--   * domaines_email.sur_accueil : null = automatique (à partir de 3 membres, pour qu'on ne devine l'employeur de
--     personne), true = dès le premier membre (choix d'un admin), false = jamais.
--   * La fonction publique ne renvoie que le nom et le logo : ni domaine, ni nombre de membres.
-- New Algeria lit la même fonction : rien ne change pour lui (champ ajouté). Relançable sans erreur.

alter table public.domaines_email add column if not exists sur_accueil boolean;

-- Yassir et CRAAG, choisis par le responsable. Logo de Yassir en toutes lettres, sauf s'il a été changé dans l'admin.
update public.domaines_email set sur_accueil = true
where domaine in ('yassir.com', 'craag.dz') and sur_accueil is null;
update public.domaines_email set logo_url = 'https://www.data-dz.com/organismes/yassir-lettres.webp'
where domaine = 'yassir.com' and logo_url = 'https://www.data-dz.com/organismes/yassir.webp';


-- ---------------------------------------------------------------------
-- 1. Organismes à montrer (interne)
-- ---------------------------------------------------------------------
create or replace function public.organismes_accueil()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with domaines as (
    -- Un email par domaine suffit à le classer : bien moins de travail que membre par membre.
    select min(u.email::text) as exemple, count(*) as membres
    from public.profils p
    join auth.users u on u.id = p.id
    where u.email_confirmed_at is not null
      and not exists (select 1 from public.membres_bloques b where b.utilisateur_id = p.id)
    group by lower(split_part(btrim(u.email::text), '@', 2))
  ),
  organismes as (
    select e.nom, e.logo_url, e.sur_accueil, sum(d.membres) as membres
    from domaines d
    cross join lateral public.classement_email(d.exemple) g
    join public.domaines_email e on e.domaine = g.domaine
    where g.genre = 'organisme' and g.classe
      and e.nom is not null and e.logo_url like 'https://%'
      and e.sur_accueil is distinct from false
    group by e.domaine, e.nom, e.logo_url, e.sur_accueil
    having e.sur_accueil or sum(d.membres) >= 3
    order by coalesce(e.sur_accueil, false) desc, sum(d.membres) desc, e.nom
    limit 8
  )
  select coalesce(
    -- « CRAAG (astronomie, astrophysique et géophysique) » → sigle « CRAAG ».
    jsonb_agg(jsonb_build_object('sigle', btrim(regexp_replace(o.nom, '\s*\(.*$', '')), 'nom', o.nom, 'logo_url', o.logo_url)
              order by coalesce(o.sur_accueil, false) desc, o.membres desc, o.nom),
    '[]'::jsonb)
  from organismes o
$$;


-- ---------------------------------------------------------------------
-- 2. Lecture publique : champ « organismes » ajouté
-- ---------------------------------------------------------------------
create or replace function public.accueil_communaute()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_visages jsonb;
  v_ecoles  jsonb := '[]'::jsonb;
  v_familles jsonb := '{}'::jsonb;
  v_n integer := 0;
  r record;
begin
  -- 5 photos : membres venus ou inscrits depuis 30 jours d'abord, au hasard ; jamais un membre bloqué ou masqué.
  select coalesce(jsonb_agg(x.avatar_url), '[]'::jsonb) into v_visages
  from (
    select p.avatar_url
    from public.profils p
    left join auth.users u on u.id = p.id
    left join public.membres_accueil a on a.utilisateur_id = p.id
    where p.avatar_url like 'https://%'
      and not coalesce(a.masque_par_membre, false)
      and not coalesce(a.masque_par_admin, false)
      and not exists (select 1 from public.membres_bloques b where b.utilisateur_id = p.id)
    order by (greatest(u.last_sign_in_at, p.cree_le) >= now() - interval '30 days') desc, random()
    limit 5
  ) x;

  for r in
    with comptes as (
      select x.ecole, count(*) as membres
      from public.profils p
      left join auth.users u on u.id = p.id
      cross join lateral public.ecole_du_membre(p.id, u.email::text) x
      where x.ecole is not null
      group by x.ecole
    )
    select e.sigle, e.nom, e.logo_url, coalesce(e.famille, 'autre') as famille, e.ordre_accueil, c.membres
    from public.etablissements e
    left join comptes c on c.ecole = e.id
    where e.actif and not e.masque_accueil and e.logo_url like 'https://%'
      and (e.ordre_accueil is not null or coalesce(c.membres, 0) >= 5)
    order by e.ordre_accueil nulls last, c.membres desc nulls last, e.nom
  loop
    exit when v_n >= 5;
    -- Variété : 2 écoles par famille au plus (une école épinglée passe toujours, même sans membre).
    if r.ordre_accueil is null and coalesce((v_familles ->> r.famille)::integer, 0) >= 2 then
      continue;
    end if;
    v_familles := v_familles || jsonb_build_object(r.famille, coalesce((v_familles ->> r.famille)::integer, 0) + 1);
    v_ecoles := v_ecoles || jsonb_build_array(jsonb_build_object('sigle', r.sigle, 'nom', r.nom, 'logo_url', r.logo_url));
    v_n := v_n + 1;
  end loop;

  return jsonb_build_object(
    'nb_membres', (select count(*) from public.profils),
    'visages', v_visages,
    'ecoles', v_ecoles,
    'organismes', public.organismes_accueil()
  );
end;
$$;

revoke all on function public.accueil_communaute() from public;
grant execute on function public.accueil_communaute() to anon, authenticated;


-- ---------------------------------------------------------------------
-- 3. Admin : réglage de chaque organisme
-- ---------------------------------------------------------------------
-- La colonne ajoutée change le type de retour : la fonction est recréée à l'identique.
drop function if exists public.admin_domaines_email();
create function public.admin_domaines_email()
returns table (domaine text, genre text, nom text, classe boolean, membres bigint, nouveaux_30j bigint, logo_url text, sur_accueil boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.admin_verifier_membres();
  return query
    select g.domaine, g.genre, g.nom, g.classe, count(*),
           count(*) filter (where p.cree_le >= now() - interval '30 days'),
           (select d.logo_url from public.domaines_email d where d.domaine = g.domaine),
           (select d.sur_accueil from public.domaines_email d where d.domaine = g.domaine)
    from public.profils p
    join auth.users u on u.id = p.id
    cross join lateral public.classement_email(u.email::text) g
    where g.genre in ('organisme', 'academique') or (g.genre = 'personnel' and g.classe)
    group by g.domaine, g.genre, g.nom, g.classe
    order by count(*) desc, max(p.cree_le) desc;
end;
$$;

-- p_visible : null = automatique, true = toujours, false = jamais. Le domaine doit déjà être rangé « organisme ».
create or replace function public.admin_accueil_organisme(p_domaine text, p_visible boolean default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.est_admin() then
    raise exception 'Réservé aux admins' using errcode = '42501';
  end if;
  update public.domaines_email d
  set sur_accueil = p_visible, modifie_par = auth.uid(), modifie_le = now()
  where d.domaine = lower(btrim(coalesce(p_domaine, ''))) and d.genre = 'organisme';
  if not found then
    raise exception 'Organisme inconnu' using errcode = '22023';
  end if;
end;
$$;

revoke all on function public.organismes_accueil() from public, anon, authenticated;
revoke all on function public.admin_domaines_email() from public, anon;
revoke all on function public.admin_accueil_organisme(text, boolean) from public, anon;
grant execute on function public.admin_domaines_email() to authenticated;
grant execute on function public.admin_accueil_organisme(text, boolean) to authenticated;
