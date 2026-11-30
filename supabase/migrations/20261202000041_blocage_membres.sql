-- =====================================================================
-- Blocage d'un membre : il ne peut plus télécharger depuis le site.
-- À appliquer AVANT de déployer l'API puis le site (relançable sans erreur).
--
-- Table à part (et non une colonne de profils, lisible par tous) : seuls le membre concerné,
-- les admins et les gestionnaires des membres (permission membres.gerer) voient un blocage.
-- Écriture uniquement par rpc("bloquer_membre"), qui vérifie les droits.
-- L'API vérifie rpc("est_bloque") avec la session du membre avant de donner un lien de téléchargement.
-- =====================================================================

create table if not exists public.membres_bloques (
  utilisateur_id uuid primary key references public.profils (id) on delete cascade,
  motif text check (motif is null or char_length(motif) <= 300),
  bloque_par uuid references public.profils (id) on delete set null,
  bloque_le timestamptz not null default now()
);

alter table public.membres_bloques enable row level security;

drop policy if exists "membres_bloques_lecture" on public.membres_bloques;
create policy "membres_bloques_lecture" on public.membres_bloques
  for select to authenticated
  using (utilisateur_id = (select auth.uid()) or public.est_admin() or public.a_permission('membres.gerer'));

-- Aucune écriture directe : tout passe par bloquer_membre().
revoke insert, update, delete on public.membres_bloques from anon, authenticated;
grant select on public.membres_bloques to authenticated;

-- ---------------------------------------------------------------------
-- Bloquer ou débloquer (admin, ou permission membres.gerer)
-- ---------------------------------------------------------------------
create or replace function public.bloquer_membre(p_utilisateur_id uuid, p_bloquer boolean, p_motif text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  admin boolean := public.est_admin();
  role_cible public.role_utilisateur;
  permissions_cible text[];
begin
  if not admin and not public.a_permission('membres.gerer') then
    raise exception 'Réservé aux administrateurs' using errcode = '42501';
  end if;
  if p_utilisateur_id = (select auth.uid()) then
    raise exception 'Impossible de se bloquer soi-même' using errcode = '42501';
  end if;

  select p.role, coalesce(r.permissions, '{}') into role_cible, permissions_cible
  from public.profils p left join public.roles r on r.code = p.role_code
  where p.id = p_utilisateur_id;
  if not found then
    raise exception 'Membre introuvable' using errcode = 'P0002';
  end if;
  if role_cible = 'admin' then
    raise exception 'Un administrateur ne peut pas être bloqué' using errcode = '42501';
  end if;
  -- Comme pour les rôles : sans être admin, on ne touche pas aux membres qui ont des permissions.
  if not admin and cardinality(permissions_cible) > 0 then
    raise exception 'Seul un administrateur peut bloquer ce membre' using errcode = '42501';
  end if;

  if p_bloquer then
    insert into public.membres_bloques (utilisateur_id, motif, bloque_par)
    values (p_utilisateur_id, nullif(btrim(p_motif), ''), (select auth.uid()))
    on conflict (utilisateur_id) do update
      set motif = excluded.motif, bloque_par = excluded.bloque_par, bloque_le = now();
  else
    delete from public.membres_bloques where utilisateur_id = p_utilisateur_id;
  end if;
end;
$$;

revoke execute on function public.bloquer_membre(uuid, boolean, text) from public, anon;
grant  execute on function public.bloquer_membre(uuid, boolean, text) to authenticated;

-- ---------------------------------------------------------------------
-- Le membre connecté est-il bloqué ? (lu par l'API avec la session du membre)
-- ---------------------------------------------------------------------
create or replace function public.est_bloque()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.membres_bloques where utilisateur_id = (select auth.uid()));
$$;

revoke execute on function public.est_bloque() from public, anon;
grant  execute on function public.est_bloque() to authenticated;

-- Vérification : 2 lignes attendues (bloquer_membre et est_bloque, prosecdef = true).
select proname, prosecdef from pg_proc where proname in ('bloquer_membre', 'est_bloque');
