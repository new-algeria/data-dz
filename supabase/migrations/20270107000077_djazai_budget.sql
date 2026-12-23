-- DjazAI : budget mensuel et mémoire commune des réponses.
-- Relançable. Lecture et écriture par l'API seulement (service_role) : rien n'est exposé au site.

-- ------------------------------------------------------------ Dépense par mois civil (heure d'Alger)
create table if not exists public.djazai_usage_mensuel (
  mois date primary key,
  depense_usd numeric(12, 6) not null default 0 check (depense_usd >= 0),
  reponses_ia integer not null default 0,
  reponses_directes integer not null default 0,
  reponses_memoire integer not null default 0
);

comment on table public.djazai_usage_mensuel is
  'Dépense de DjazAI chez le fournisseur d''IA et nombre de réponses par mois (premier jour du mois, heure d''Alger). Aucun compte.';

alter table public.djazai_usage_mensuel enable row level security;
revoke all on table public.djazai_usage_mensuel from public, anon, authenticated;
grant all on table public.djazai_usage_mensuel to service_role;

create or replace function public.djazai_mois_courant()
returns date
language sql
stable
set search_path = pg_catalog
as $$
  select date_trunc('month', statement_timestamp() at time zone 'Africa/Algiers')::date;
$$;

revoke all on function public.djazai_mois_courant() from public, anon, authenticated;
grant execute on function public.djazai_mois_courant() to service_role;

-- Réserve le coût maximal d'une question avant l'appel payant. Une seule instruction : deux questions simultanées
-- ne peuvent pas dépasser ensemble le plafond.
create or replace function public.djazai_reserver_budget(p_montant numeric, p_plafond numeric)
returns table (autorise boolean, mois date, reprise timestamptz)
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_mois date := public.djazai_mois_courant();
  v_autorise boolean;
begin
  if p_montant is null or p_montant <= 0 or p_plafond is null then
    raise exception 'montant et plafond requis' using errcode = '22023';
  end if;

  insert into public.djazai_usage_mensuel as usage (mois) values (v_mois) on conflict do nothing;

  update public.djazai_usage_mensuel as usage
  set depense_usd = usage.depense_usd + p_montant
  where usage.mois = v_mois
    and usage.depense_usd + p_montant <= p_plafond;
  v_autorise := found;

  return query select v_autorise, v_mois, (v_mois + interval '1 month') at time zone 'Africa/Algiers';
end;
$$;

-- Corrige la réservation avec le coût réel (p_ecart = réel − réservé) et compte la réponse selon son mode.
create or replace function public.djazai_solder_budget(p_mois date, p_ecart numeric, p_mode text)
returns void
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  insert into public.djazai_usage_mensuel as usage (mois, reponses_ia, reponses_directes, reponses_memoire, depense_usd)
  values (
    coalesce(p_mois, public.djazai_mois_courant()),
    (p_mode is not distinct from 'modele')::int,
    (p_mode is not distinct from 'directe')::int,
    (p_mode is not distinct from 'memoire')::int,
    greatest(0, coalesce(p_ecart, 0))
  )
  on conflict (mois) do update
  set depense_usd = greatest(0, usage.depense_usd + coalesce(p_ecart, 0)),
      reponses_ia = usage.reponses_ia + excluded.reponses_ia,
      reponses_directes = usage.reponses_directes + excluded.reponses_directes,
      reponses_memoire = usage.reponses_memoire + excluded.reponses_memoire;
end;
$$;

create or replace function public.djazai_depense_du_mois()
returns numeric
language sql
stable
security definer
set search_path = pg_catalog
as $$
  select coalesce((select usage.depense_usd from public.djazai_usage_mensuel as usage where usage.mois = public.djazai_mois_courant()), 0);
$$;

revoke all on function public.djazai_reserver_budget(numeric, numeric) from public, anon, authenticated;
revoke all on function public.djazai_solder_budget(date, numeric, text) from public, anon, authenticated;
revoke all on function public.djazai_depense_du_mois() from public, anon, authenticated;
grant execute on function public.djazai_reserver_budget(numeric, numeric) to service_role;
grant execute on function public.djazai_solder_budget(date, numeric, text) to service_role;
grant execute on function public.djazai_depense_du_mois() to service_role;

-- ------------------------------------------------------------ Mémoire commune
-- Une réponse déjà payée ressert 7 jours, tant que les données citées n'ont pas changé. Ni le texte de la question
-- (seulement une empreinte), ni le compte qui l'a posée.
create table if not exists public.djazai_reponses (
  cle text primary key check (cle ~ '^[0-9a-f]{64}$'),
  reponse jsonb not null,
  versions jsonb not null default '{}'::jsonb,
  cree_le timestamptz not null default now(),
  expire_le timestamptz not null
);

comment on table public.djazai_reponses is
  'Réponses de DjazAI gardées 7 jours : empreinte de la question, réponse, date de mise à jour des données citées. Aucun compte.';

create index if not exists djazai_reponses_expire_idx on public.djazai_reponses (expire_le);

alter table public.djazai_reponses enable row level security;
revoke all on table public.djazai_reponses from public, anon, authenticated;
grant all on table public.djazai_reponses to service_role;
