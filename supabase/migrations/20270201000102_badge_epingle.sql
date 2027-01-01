-- =====================================================================
-- data-dz · Badge épinglé sur la photo de profil
-- Appliquée à la fusion (workflow Migrations Supabase). Relançable sans erreur.
--
-- Un membre choisit un de ses badges, posé en bas de sa photo (profil et page publique). Une ligne par membre, visible
-- de tous, écrite seulement par epingler_badge(). Les badges se calculent dans le navigateur à partir de données
-- publiques (src/lib/badges.ts) : le site n'affiche un badge épinglé que s'il est vraiment obtenu.
-- =====================================================================
create table if not exists public.membres_badges (
  membre_id     uuid primary key references public.profils (id) on delete cascade,
  badge         text not null check (badge in ('premiereDonnee', 'cinqDonnees', 'premierProjet', 'participantDefi',
                                               'laureatDefi', 'premierCommentaire', 'dixCommentaires', 'unAn')),
  mis_a_jour_le timestamptz not null default now()
);
alter table public.membres_badges enable row level security;
revoke all on public.membres_badges from anon, authenticated;
grant select (membre_id, badge) on public.membres_badges to anon, authenticated;

drop policy if exists "Badge épinglé : lisible par tous" on public.membres_badges;
create policy "Badge épinglé : lisible par tous" on public.membres_badges for select using (true);

-- null : plus aucun badge épinglé.
create or replace function public.epingler_badge(p_badge text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  moi uuid := (select auth.uid());
begin
  if moi is null then
    raise exception 'Connexion requise' using errcode = '42501';
  end if;
  if p_badge is null then
    delete from public.membres_badges where membre_id = moi;
    return;
  end if;
  insert into public.membres_badges (membre_id, badge) values (moi, p_badge)
  on conflict (membre_id) do update set badge = excluded.badge, mis_a_jour_le = now();
end;
$$;
revoke all on function public.epingler_badge(text) from public, anon;
grant execute on function public.epingler_badge(text) to authenticated;
