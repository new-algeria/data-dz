-- =====================================================================
-- Photos de membres avec le logo de leur école (accueil de New Algeria)
-- =====================================================================
-- Quelques membres tirés au hasard : photo et école, jamais de nom, de pseudo ni de lien.
-- Règles (loi 18-07) :
--   * seulement une école choisie par le membre et laissée « Visible sur ma page publique »
--     (membres_ecoles.publique) ; jamais une école déduite de l'adresse email ;
--   * mêmes exclusions que accueil_communaute() : membre bloqué, « Apparaître sur l'accueil » décoché,
--     photo retirée par l'équipe ; et jamais une école « Ne jamais afficher sur l'accueil » ;
--   * les admins n'y sont pas : l'équipe est déjà présentée au-dessus.
-- Relançable sans erreur.

create or replace function public.visages_ecoles()
returns jsonb
language sql
volatile
security definer
set search_path = ''
as $$
  with candidats as (
    select p.avatar_url, e.sigle, e.nom, e.logo_url,
           -- Variété : un membre de chaque école d'abord, puis un deuxième…
           row_number() over (partition by e.id order by random()) as rang
    from public.profils p
    join public.membres_ecoles m on m.utilisateur_id = p.id and m.statut = 'renseignee' and m.publique
    join public.etablissements e on e.id = m.etablissement_id
    left join public.membres_accueil a on a.utilisateur_id = p.id
    where p.avatar_url like 'https://%'
      and p.role::text <> 'admin'
      and e.actif and not e.masque_accueil and e.logo_url like 'https://%'
      and not coalesce(a.masque_par_membre, false)
      and not coalesce(a.masque_par_admin, false)
      and not exists (select 1 from public.membres_bloques b where b.utilisateur_id = p.id)
  ),
  choisis as (
    select * from candidats order by rang, random() limit 6
  )
  select coalesce(
    jsonb_agg(jsonb_build_object('avatar_url', avatar_url, 'sigle', sigle, 'nom', nom, 'logo_url', logo_url)),
    '[]'::jsonb
  )
  from choisis
$$;

comment on function public.visages_ecoles() is
  'Accueil de New Algeria : 6 photos de membres au plus avec leur école déclarée et publique, sans nom ni lien.';

revoke all on function public.visages_ecoles() from public;
grant execute on function public.visages_ecoles() to anon, authenticated;
