-- =====================================================================
-- Accueil : ENP, ENSIA, ESI et USTHB toujours affichées
-- =====================================================================
-- Demande du responsable (décembre 2026) : ces 4 écoles sont épinglées dans cet ordre sur la ligne
-- « Rejoins N membres venus de … » du hero, et une école épinglée s'affiche toujours, même si aucun membre
-- n'y est encore rattaché (domaine d'email ou école déclarée). Les autres places (5 logos au plus) restent
-- aux écoles d'au moins 5 membres, 2 par famille au plus. Les écoles épinglées se changent dans /admin/schools
-- (« Ordre sur l'accueil »), « Ne jamais afficher sur l'accueil » l'emporte toujours.
-- Relançable sans erreur.

update public.etablissements e set ordre_accueil = v.ordre
from (values ('ENP', 1), ('ENSIA', 2), ('ESI', 3), ('USTHB', 4)) as v (sigle, ordre)
where e.sigle = v.sigle and e.ordre_accueil is distinct from v.ordre;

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
    'ecoles', v_ecoles
  );
end;
$$;

revoke all on function public.accueil_communaute() from public;
grant execute on function public.accueil_communaute() to anon, authenticated;
