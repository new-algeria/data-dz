-- =====================================================================
-- data-dz · Ornement zellige autour de la photo des membres
-- Appliquée à la fusion (workflow Migrations Supabase). Relançable sans erreur.
--
-- Une contribution validée par l'équipe = un carreau :
--   - une nouvelle donnée proposée, publiée et toujours en ligne ;
--   - une mise à jour publiée d'une donnée en ligne (une seule par donnée et par mois, heure d'Alger) ;
--   - un projet publié ;
--   - un prix « lauréat » dans un défi publié (en plus du carreau du projet).
-- Commentaires, votes, téléchargements et connexions ne comptent pas. Un contenu retiré ne compte plus.
--
--   1. carreaux_de()        : calcul pour un membre (interne, jamais exposée)
--   2. carreaux_membres()   : nombre de carreaux de quelques membres, par pseudo (public : un total, rien d'autre)
--   3. membres_ornements    : dernier niveau déjà annoncé au membre, pour ne fêter chaque niveau qu'une fois
--   4. mon_ornement(), noter_ornement_vu()
-- Les niveaux (1, 3, 5, 10 carreaux) sont dans src/lib/ornements.ts.
-- =====================================================================

-- 1. Calcul ------------------------------------------------------------
create or replace function public.carreaux_de(p_membre uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select (
    (select count(distinct s.dataset_publie_id)
       from public.soumissions s
       join public.datasets d on d.id = s.dataset_publie_id
      where s.soumis_par = p_membre
        and s.type = 'nouvelle_donnee'
        and s.statut = 'publiee'
        and d.statut = 'publie')
    +
    (select count(distinct (s.dataset_publie_id, date_trunc('month', s.mis_a_jour_le at time zone 'Africa/Algiers')))
       from public.soumissions s
       join public.datasets d on d.id = s.dataset_publie_id
      where s.soumis_par = p_membre
        and s.type = 'mise_a_jour'
        and s.statut = 'publiee'
        and d.statut = 'publie')
    +
    (select count(*) from public.reutilisations r where r.auteur_id = p_membre and r.statut = 'publiee')
    +
    (select count(*)
       from public.defis_laureats l
       join public.defis f on f.id = l.defi_id
       join public.reutilisations r on r.id = l.reutilisation_id
      where r.auteur_id = p_membre and r.statut = 'publiee' and l.prix = 'laureat' and f.publie)
  )::integer;
$$;
revoke all on function public.carreaux_de(uuid) from public, anon, authenticated;

-- 2. Lecture publique : 100 membres au plus par appel, ceux qui n'ont aucun carreau ne sont pas renvoyés --------
create or replace function public.carreaux_membres(p_pseudos text[])
returns table (pseudo text, carreaux integer)
language sql
stable
security definer
set search_path = ''
as $$
  select x.pseudo, x.carreaux
  from (
    select p.pseudo, public.carreaux_de(p.id) as carreaux
    from public.profils p
    where p.pseudo = any (select lower(u) from unnest(p_pseudos[1:100]) as u)
  ) x
  where x.carreaux > 0;
$$;
revoke all on function public.carreaux_membres(text[]) from public;
grant execute on function public.carreaux_membres(text[]) to anon, authenticated;

-- 3. Niveaux déjà annoncés : aucune règle RLS, donc lecture et écriture par les fonctions ci-dessous seulement ---
create table if not exists public.membres_ornements (
  membre_id     uuid primary key references public.profils (id) on delete cascade,
  niveau_vu     smallint not null default 0 check (niveau_vu between 0 and 4),
  mis_a_jour_le timestamptz not null default now()
);
alter table public.membres_ornements enable row level security;
revoke all on public.membres_ornements from anon, authenticated;

-- 4. Le membre connecté -------------------------------------------------
create or replace function public.mon_ornement()
returns table (carreaux integer, niveau_vu smallint)
language sql
stable
security definer
set search_path = ''
as $$
  select public.carreaux_de(p.id),
         coalesce((select o.niveau_vu from public.membres_ornements o where o.membre_id = p.id), 0::smallint)
  from public.profils p
  where p.id = (select auth.uid());
$$;

-- Le niveau noté ne redescend jamais : un niveau perdu puis regagné n'est pas fêté deux fois.
create or replace function public.noter_ornement_vu(p_niveau integer)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.membres_ornements as o (membre_id, niveau_vu)
  select p.id, least(greatest(p_niveau, 0), 4)::smallint
  from public.profils p
  where p.id = (select auth.uid()) and p_niveau is not null
  on conflict (membre_id) do update
    set niveau_vu = greatest(o.niveau_vu, excluded.niveau_vu), mis_a_jour_le = now();
$$;
revoke all on function public.mon_ornement() from public, anon;
revoke all on function public.noter_ornement_vu(integer) from public, anon;
grant execute on function public.mon_ornement() to authenticated;
grant execute on function public.noter_ornement_vu(integer) to authenticated;

comment on function public.carreaux_membres(text[]) is
  'Nombre de contributions validées (carreaux de zellige) de quelques membres, par pseudo : ornement de leur photo.';
