-- =====================================================================
-- data-dz · Vues des pages qui ne sont pas une donnée du catalogue
-- Appliquée à la fusion (workflow Migrations Supabase). Relançable sans erreur.
--
-- Les vues d'une fiche sont comptées dans `datasets` et `evenements_donnees`. « Où nettoyer en premier ? » (/cleanup)
-- n'est pas une donnée : ses vues sont comptées ici, un nombre par page et par jour (heure d'Alger), sans compte ni
-- adresse IP. Écrit et lu par l'API seulement (service_role).
-- =====================================================================
create table if not exists public.vues_pages (
  page    text not null check (page in ('cleanup')),
  jour    date not null,
  nb_vues bigint not null default 0 check (nb_vues >= 0),
  primary key (page, jour)
);
alter table public.vues_pages enable row level security;
revoke all on public.vues_pages from anon, authenticated;

-- Total des vues d'une page, 0 si elle n'a jamais été vue.
create or replace function public.vues_page(p_page text)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(nb_vues), 0)::bigint from public.vues_pages where page = p_page;
$$;

-- Compte une vue et renvoie le nouveau total.
create or replace function public.compter_vue_page(p_page text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.vues_pages (page, jour, nb_vues)
  values (p_page, (now() at time zone 'Africa/Algiers')::date, 1)
  on conflict (page, jour) do update set nb_vues = public.vues_pages.nb_vues + 1;
  return public.vues_page(p_page);
end;
$$;

revoke all on function public.vues_page(text) from public, anon, authenticated;
revoke all on function public.compter_vue_page(text) from public, anon, authenticated;
grant execute on function public.vues_page(text) to service_role;
grant execute on function public.compter_vue_page(text) to service_role;
