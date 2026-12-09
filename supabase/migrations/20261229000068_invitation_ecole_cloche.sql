-- Rappel « Tu fais ou as fait des études ? » dans la cloche (jamais par email).
--
-- La fenêtre de la migration 20261227000066 ne s'affiche qu'une fois. Un membre qui l'a fermée sans répondre reçoit,
-- 3 jours plus tard, une seule notification « Ajoute ton école » ; un clic rouvre la fenêtre (/profile?declare-school=1).
-- Pas de tâche planifiée : le site appelle rpc("inviter_a_renseigner_ecole") une fois par visite pour le membre connecté.
-- Règles : ligne membres_ecoles « ignoree » jamais modifiée depuis la fenêtre (un membre qui a retiré son école
-- lui-même n'est pas relancé), vue il y a au moins 3 jours, école non reconnue par l'email, aucune notification de ce
-- type auparavant (une seule, pour toujours). Le trigger des emails ne connaît pas ce type.
-- À appliquer avant de déployer le site (sans elle, le site ignore l'erreur). Relançable sans erreur.

create or replace function public.inviter_a_renseigner_ecole()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  moi uuid := (select auth.uid());
begin
  if moi is null then
    return 0;
  end if;

  if not exists (
    select 1 from public.membres_ecoles m
    where m.utilisateur_id = moi
      and m.statut = 'ignoree'
      and m.mis_a_jour_le = m.cree_le
      and m.cree_le <= now() - interval '3 days'
  ) then
    return 0;
  end if;

  if exists (select 1 from public.notifications n where n.utilisateur_id = moi and n.type = 'invitation_ecole') then
    return 0;
  end if;

  if public.ecole_de_email((select u.email::text from auth.users u where u.id = moi)) is not null then
    return 0;
  end if;

  insert into public.notifications (utilisateur_id, type, donnees, lien)
  values (moi, 'invitation_ecole', '{}'::jsonb, '/profile?declare-school=1');
  return 1;
end;
$$;

revoke execute on function public.inviter_a_renseigner_ecole() from public, anon;
grant  execute on function public.inviter_a_renseigner_ecole() to authenticated;
