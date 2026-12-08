-- Invitation à montrer son projet : quelques jours après avoir téléchargé une donnée depuis le site, un membre reçoit
-- dans la cloche (jamais par email) « Merci d'avoir téléchargé … ! Tu en as fait quelque chose ? Montre ton projet ».
--
-- Pas de tâche planifiée : le site appelle rpc("inviter_a_montrer_projets") une fois par visite pour le membre connecté,
-- et la fonction ne travaille que sur ses propres téléchargements (auth.uid()).
-- Règles : téléchargement fait depuis le site il y a 3 à 30 jours, donnée toujours publiée, jamais deux invitations
-- pour la même donnée, aucune si le membre a déjà un projet avec cette donnée, au plus une invitation par 7 jours.
-- Le trigger des emails ne connaît pas ce type : aucune invitation n'est envoyée par email.
-- À appliquer avant de déployer le site (sans elle, le site ignore l'erreur). Réexécutable sans erreur.

create index if not exists notifications_invitation_idx
  on public.notifications (utilisateur_id, cree_le desc) where type = 'invitation_reutilisation';

create or replace function public.inviter_a_montrer_projets()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  moi    uuid := (select auth.uid());
  cible  record;
begin
  if moi is null then
    return 0;
  end if;

  -- Une invitation par semaine au plus.
  if exists (
    select 1 from public.notifications n
    where n.utilisateur_id = moi and n.type = 'invitation_reutilisation' and n.cree_le > now() - interval '7 days'
  ) then
    return 0;
  end if;

  select d.id, d.slug, d.titre, max(e.cree_le) as dernier
    into cible
    from public.evenements_donnees e
    join public.datasets d on d.id = e.dataset_id and d.statut = 'publie'
   where e.utilisateur_id = moi
     and e.type = 'telechargement'
     and e.origine = 'site'
     and e.cree_le between now() - interval '30 days' and now() - interval '3 days'
     and not exists (
       select 1 from public.notifications n
       where n.utilisateur_id = moi and n.type = 'invitation_reutilisation' and n.donnees ->> 'slug' = d.slug
     )
     and not exists (
       select 1 from public.reutilisations r
       join public.reutilisation_donnees rd on rd.reutilisation_id = r.id
       where r.auteur_id = moi and rd.dataset_id = d.id
     )
   group by d.id, d.slug, d.titre
   order by count(*) desc, max(e.cree_le) desc
   limit 1;

  if cible.id is null then
    return 0;
  end if;

  insert into public.notifications (utilisateur_id, type, donnees, lien)
  values (moi, 'invitation_reutilisation',
          jsonb_build_object('slug', cible.slug, 'titre', cible.titre),
          '/reuses/submit?dataset=' || cible.slug);
  return 1;
end;
$$;

revoke execute on function public.inviter_a_montrer_projets() from public, anon;
grant  execute on function public.inviter_a_montrer_projets() to authenticated;
