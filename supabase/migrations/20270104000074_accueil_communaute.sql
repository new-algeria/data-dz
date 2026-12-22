-- =====================================================================
-- Accueil : « Rejoins N membres venus de … » (photos de membres et logos d'écoles)
-- =====================================================================
-- Sous les boutons du hero : 5 photos de profil de membres tirées au hasard (sans nom ni lien), le nombre de
-- membres, puis les logos de quelques écoles des membres. Choix du responsable (décembre 2026), qui remplace
-- pour cette ligne la règle « jamais de logo d'école sur l'accueil » : le texte parle des membres, jamais de
-- « partenaires » ni de « ils nous font confiance ».
--
-- 1. membres_accueil : un membre peut ne pas apparaître sur l'accueil (case de /profile, cochée par défaut :
--    aucune ligne = visible) ; un admin ou membres.gerer peut retirer une photo de la sélection.
-- 2. etablissements.ordre_accueil (école épinglée, dans cet ordre) et masque_accueil (jamais sur l'accueil).
-- 3. accueil_communaute() : lecture publique, ne renvoie que des photos (URL d'avatar), des logos et des nombres.
--    Écoles : épinglées d'abord (au moins 1 membre), puis celles d'au moins 5 membres, de la plus fournie à la
--    moins fournie, 2 au plus par famille, avec un logo, 5 au total.
-- Aucune nouvelle donnée collectée. Relançable sans erreur. À appliquer avant de déployer le site.

-- ---------------------------------------------------------------------
-- 1. Membres sur l'accueil
-- ---------------------------------------------------------------------
create table if not exists public.membres_accueil (
  utilisateur_id    uuid primary key references public.profils (id) on delete cascade,
  masque_par_membre boolean not null default false,
  masque_par_admin  boolean not null default false,
  masque_admin_par  uuid references public.profils (id) on delete set null,
  mis_a_jour_le     timestamptz not null default now()
);

comment on table public.membres_accueil is
  'Apparition de la photo d''un membre sur l''accueil (aucune ligne = visible). Écriture par mon_accueil_visible et admin_accueil_membre seulement.';

alter table public.membres_accueil enable row level security;
revoke insert, update, delete on public.membres_accueil from anon, authenticated;
grant select on public.membres_accueil to authenticated;

drop policy if exists "membres_accueil lisibles" on public.membres_accueil;
create policy "membres_accueil lisibles" on public.membres_accueil
  for select using (
    utilisateur_id = (select auth.uid())
    or public.est_admin()
    or public.a_permission('membres.gerer')
  );

-- Case « Apparaître sur l'accueil » de /profile.
create or replace function public.mon_accueil_visible(p_visible boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := (select auth.uid());
begin
  if v_id is null then
    raise exception 'Connexion requise' using errcode = '42501';
  end if;
  insert into public.membres_accueil (utilisateur_id, masque_par_membre)
  values (v_id, not coalesce(p_visible, true))
  on conflict (utilisateur_id) do update
    set masque_par_membre = excluded.masque_par_membre, mis_a_jour_le = now();
end;
$$;

-- Retrait (ou retour) d'une photo par l'équipe.
create or replace function public.admin_accueil_membre(p_utilisateur_id uuid, p_masquer boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (public.est_admin() or public.a_permission('membres.gerer')) then
    raise exception 'Réservé à l''équipe' using errcode = '42501';
  end if;
  insert into public.membres_accueil (utilisateur_id, masque_par_admin, masque_admin_par)
  values (p_utilisateur_id, coalesce(p_masquer, true), (select auth.uid()))
  on conflict (utilisateur_id) do update
    set masque_par_admin = excluded.masque_par_admin,
        masque_admin_par = excluded.masque_admin_par,
        mis_a_jour_le = now();
end;
$$;

-- ---------------------------------------------------------------------
-- 2. Écoles sur l'accueil
-- ---------------------------------------------------------------------
alter table public.etablissements
  add column if not exists ordre_accueil  integer check (ordre_accueil is null or ordre_accueil between 1 and 99),
  add column if not exists masque_accueil boolean not null default false;

grant insert (ordre_accueil, masque_accueil) on public.etablissements to authenticated;
grant update (ordre_accueil, masque_accueil) on public.etablissements to authenticated;

-- ENP épinglée en premier (demande du responsable), si elle n'a pas déjà un ordre choisi dans l'admin.
update public.etablissements set ordre_accueil = 1
where sigle = 'ENP' and ordre_accueil is null
  and not exists (select 1 from public.etablissements e where e.ordre_accueil is not null);

-- ---------------------------------------------------------------------
-- 3. Lecture publique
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
    from comptes c
    join public.etablissements e on e.id = c.ecole
    where e.actif and not e.masque_accueil and e.logo_url like 'https://%'
      and (e.ordre_accueil is not null or c.membres >= 5)
    order by e.ordre_accueil nulls last, c.membres desc, e.nom
  loop
    exit when v_n >= 5;
    -- Variété : 2 écoles par famille au plus (une école épinglée passe toujours).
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
    'ecoles', v_ecoles
  );
end;
$$;

revoke all on function public.mon_accueil_visible(boolean) from public, anon;
revoke all on function public.admin_accueil_membre(uuid, boolean) from public, anon;
revoke all on function public.accueil_communaute() from public;
grant execute on function public.mon_accueil_visible(boolean) to authenticated;
grant execute on function public.admin_accueil_membre(uuid, boolean) to authenticated;
grant execute on function public.accueil_communaute() to anon, authenticated;
