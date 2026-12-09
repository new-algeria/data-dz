-- =====================================================================
-- /admin/users : mode d'inscription et école des membres
-- =====================================================================
-- 1. etablissements.domaines : domaines d'email de chaque école (ensia.edu.dz…). Un email d'un sous-domaine
--    (g.enp.edu.dz, fgei.ummto.dz) est rattaché au domaine parent.
-- 2. UMMTO et Batna 2 ajoutées avec leur logo.
-- 3. rpc("comptes_membres", { p_ids }) : email et modes de connexion (google, github, facebook, email) des membres
--    affichés dans /admin/users, réservée aux admins et à la permission membres.gerer. L'email ne sort jamais
--    ailleurs (ni page publique, ni API).
-- Relançable sans erreur.

alter table public.etablissements add column if not exists domaines text[] not null default '{}';

alter table public.etablissements drop constraint if exists etablissements_domaines_check;
alter table public.etablissements
  add constraint etablissements_domaines_check check (
    cardinality(domaines) <= 10
    and array_to_string(domaines, ',') ~ '^([a-z0-9-]+(\.[a-z0-9-]+)+(,[a-z0-9-]+(\.[a-z0-9-]+)+)*)?$');

grant insert (nom, sigle, ville, actif, logo_url, famille, codes_mesrs, domaines) on public.etablissements to authenticated;
grant update (nom, sigle, ville, actif, logo_url, famille, codes_mesrs, domaines) on public.etablissements to authenticated;

insert into public.etablissements (nom, sigle, ville, famille, logo_url) values
  ('Université Mouloud Mammeri de Tizi Ouzou', 'UMMTO', 'Tizi Ouzou', 'universite', 'https://www.data-dz.com/etablissements/ummto.webp'),
  ('Université de Batna 2 Mostefa Ben Boulaïd', 'Batna 2', 'Batna', 'universite', 'https://www.data-dz.com/etablissements/batna2.webp')
on conflict (nom) do nothing;

-- Domaines, seulement là où aucun n'a encore été saisi dans /admin/schools.
update public.etablissements e set domaines = v.domaines
from (values
  ('ENSIA', 'Alger', array['ensia.edu.dz']),
  ('ESI', 'Alger', array['esi.dz']),
  ('ESI-SBA', 'Sidi Bel Abbès', array['esi-sba.dz']),
  ('ESTIN', 'Béjaïa', array['estin.dz']),
  ('ENP', 'Alger', array['enp.edu.dz']),
  ('EPAU', 'Alger', array['epau-alger.edu.dz']),
  ('USTHB', 'Alger', array['usthb.dz']),
  ('UMBB', 'Boumerdès', array['univ-boumerdes.dz']),
  ('UMMTO', 'Tizi Ouzou', array['ummto.dz']),
  ('Batna 2', 'Batna', array['univ-batna2.dz'])
) as v (sigle, ville, domaines)
where e.sigle = v.sigle and coalesce(e.ville, v.ville) = v.ville and cardinality(e.domaines) = 0;


-- ---------------------------------------------------------------------
-- Email et modes de connexion (admins, membres.gerer)
-- ---------------------------------------------------------------------
create or replace function public.comptes_membres(p_ids uuid[])
returns table (id uuid, email text, fournisseurs text[])
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (public.est_admin() or public.a_permission('membres.gerer')) then
    raise exception 'Réservé aux administrateurs' using errcode = '42501';
  end if;
  if cardinality(p_ids) > 100 then
    raise exception '100 membres au plus' using errcode = '22023';
  end if;
  return query
    select u.id, u.email::text,
           coalesce((select array_agg(distinct i.provider order by i.provider) from auth.identities i where i.user_id = u.id), '{}')
    from auth.users u
    where u.id = any (p_ids);
end;
$$;

revoke all on function public.comptes_membres(uuid[]) from public, anon;
grant execute on function public.comptes_membres(uuid[]) to authenticated;


-- Vérification
select sigle, domaines from public.etablissements where cardinality(domaines) > 0 order by sigle;
