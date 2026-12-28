-- =====================================================================
-- /moderation/reuses : l'équipe peut modifier un projet, même publié ou refusé
-- =====================================================================
-- Avant, seul l'auteur pouvait modifier son projet, et seulement avant la publication : une faute de frappe, une
-- mauvaise école ou un lien cassé sur un projet publié ne se corrigeaient plus que dans le SQL Editor.
-- 1. modifier_reutilisation_equipe(...) : contenu et données liées, d'un seul coup ; le statut ne change pas. Un
--    modérateur ne corrige pas ainsi son propre projet (un admin le peut), comme pour les décisions.
-- 2. L'auteur est prévenu dans la cloche (jamais par email), une fois tant qu'il n'a pas lu la précédente.
-- 3. Journal de l'équipe (/admin/activity) : modification et suppression d'un projet par l'équipe.
-- 4. Captures : l'équipe les dépose dans le dossier de l'auteur, pour qu'elles partent avec son compte.
-- Aucune nouvelle donnée personnelle. Relançable sans erreur.

-- ---------------------------------------------------------------------
-- 1. Contrôle : seule une correction de l'auteur renvoie le projet en relecture
-- ---------------------------------------------------------------------
create or replace function public.controler_reutilisation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.titre := btrim(new.titre);
  new.description := btrim(new.description);
  new.url_code := btrim(new.url_code);
  new.url_demo := nullif(btrim(coalesce(new.url_demo, '')), '');
  new.auteurs := nullif(btrim(coalesce(new.auteurs, '')), '');
  new.etablissement_autre := nullif(btrim(coalesce(new.etablissement_autre, '')), '');
  if new.etablissement_id is not null then
    new.etablissement_autre := null;
  end if;

  if tg_op = 'INSERT' then
    new.auteur_id := (select auth.uid());
    new.statut := 'en_attente';
    new.commentaire_moderation := null;
    new.revue_par := null;
    new.revue_le := null;
    new.publie_le := null;
    if (select count(*) from public.reutilisations
        where auteur_id = new.auteur_id and statut in ('en_attente', 'modifications_demandees')) >= 5 then
      raise exception 'Tu as déjà 5 projets en attente de validation' using errcode = 'P0001';
    end if;
  elsif (new.titre, new.description, new.type, new.url_code, new.url_demo, new.etablissement_id,
         new.etablissement_autre, new.auteurs, new.image_url)
        is distinct from
        (old.titre, old.description, old.type, old.url_code, old.url_demo, old.etablissement_id,
         old.etablissement_autre, old.auteurs, old.image_url)
        and old.statut = 'modifications_demandees'
        and old.auteur_id = (select auth.uid()) then
    new.statut := 'en_attente';
  end if;

  new.mis_a_jour_le := now();
  return new;
end;
$$;
revoke execute on function public.controler_reutilisation() from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 2. Journal : deux actions de plus
-- ---------------------------------------------------------------------
alter table public.journal_equipe drop constraint if exists journal_equipe_action_check;
alter table public.journal_equipe add constraint journal_equipe_action_check
  check (action in ('role', 'blocage', 'deblocage', 'commentaire_masque', 'commentaire_affiche', 'projet_decision',
                    'projet_modification', 'projet_suppression'));

create or replace function public.journaliser_suppression_projet()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and auth.uid() <> old.auteur_id then
    insert into public.journal_equipe (acteur_id, action, membre_id, objet_id, details)
    -- Compte supprimé (cascade) : son profil n'existe déjà plus, on ne le référence pas.
    values (auth.uid(), 'projet_suppression', (select p.id from public.profils p where p.id = old.auteur_id), old.id,
            jsonb_build_object('titre', old.titre, 'statut', old.statut));
  end if;
  return old;
end;
$$;
drop trigger if exists journaliser_suppression_projet on public.reutilisations;
create trigger journaliser_suppression_projet after delete on public.reutilisations
  for each row execute function public.journaliser_suppression_projet();
revoke all on function public.journaliser_suppression_projet() from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 3. Modification par l'équipe
-- ---------------------------------------------------------------------
create or replace function public.modifier_reutilisation_equipe(p_reutilisation_id uuid, p_contenu jsonb, p_donnees uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  avant public.reutilisations;
  apres public.reutilisations;
  donnees_avant uuid[];
  donnees_apres uuid[];
  champs text[];
begin
  if not public.est_moderateur() then
    raise exception 'Réservé à l''équipe de modération' using errcode = '42501';
  end if;
  select * into avant from public.reutilisations where id = p_reutilisation_id for update;
  if not found then
    raise exception 'Projet introuvable' using errcode = 'P0002';
  end if;
  if avant.auteur_id = (select auth.uid()) and not public.est_admin() then
    raise exception 'Tu ne peux pas modifier ainsi ton propre projet' using errcode = '42501';
  end if;

  donnees_apres := array(select distinct u.id from unnest(coalesce(p_donnees, '{}')) as u(id) where u.id is not null order by 1);
  if cardinality(donnees_apres) not between 1 and 10 then
    raise exception 'Un projet utilise de 1 à 10 données' using errcode = '22023';
  end if;
  donnees_avant := array(select rd.dataset_id from public.reutilisation_donnees rd where rd.reutilisation_id = avant.id order by 1);

  -- Les contraintes de la table et ses triggers contrôlent chaque champ ; le défi n'est touché que s'il est envoyé.
  update public.reutilisations
     set titre = p_contenu ->> 'titre',
         description = p_contenu ->> 'description',
         type = p_contenu ->> 'type',
         url_code = p_contenu ->> 'url_code',
         url_demo = p_contenu ->> 'url_demo',
         etablissement_id = (p_contenu ->> 'etablissement_id')::uuid,
         etablissement_autre = p_contenu ->> 'etablissement_autre',
         auteurs = p_contenu ->> 'auteurs',
         image_url = p_contenu ->> 'image_url',
         defi_id = case when p_contenu ? 'defi_id' then (p_contenu ->> 'defi_id')::uuid else avant.defi_id end
   where id = avant.id
  returning * into apres;

  delete from public.reutilisation_donnees rd where rd.reutilisation_id = avant.id and rd.dataset_id <> all (donnees_apres);
  insert into public.reutilisation_donnees (reutilisation_id, dataset_id)
  select avant.id, u.id from unnest(donnees_apres) as u(id)
  on conflict do nothing;

  champs := array_remove(array[
    case when apres.titre is distinct from avant.titre then 'titre' end,
    case when apres.description is distinct from avant.description then 'description' end,
    case when apres.type is distinct from avant.type then 'type' end,
    case when apres.url_code is distinct from avant.url_code then 'code' end,
    case when apres.url_demo is distinct from avant.url_demo then 'demo' end,
    case when (apres.etablissement_id, apres.etablissement_autre) is distinct from (avant.etablissement_id, avant.etablissement_autre) then 'etablissement' end,
    case when apres.auteurs is distinct from avant.auteurs then 'auteurs' end,
    case when apres.image_url is distinct from avant.image_url then 'capture' end,
    case when apres.defi_id is distinct from avant.defi_id then 'defi' end,
    case when donnees_apres is distinct from donnees_avant then 'donnees' end
  ], null);
  if cardinality(champs) = 0 or avant.auteur_id = (select auth.uid()) then
    return;
  end if;

  insert into public.journal_equipe (acteur_id, action, membre_id, objet_id, details)
  values ((select auth.uid()), 'projet_modification', avant.auteur_id, avant.id,
          jsonb_build_object('titre', apres.titre, 'champs', to_jsonb(champs)));

  if not exists (
    select 1 from public.notifications n
    where n.utilisateur_id = avant.auteur_id and n.type = 'reutilisation' and not n.lue
      and n.donnees ->> 'decision' = 'modification' and n.donnees ->> 'reutilisation_id' = avant.id::text
  ) then
    insert into public.notifications (utilisateur_id, type, donnees, lien)
    values (avant.auteur_id, 'reutilisation',
            jsonb_build_object('titre', apres.titre, 'decision', 'modification', 'reutilisation_id', avant.id),
            case when avant.statut = 'publiee' then '/reuses' else '/my-reuses' end);
  end if;
end;
$$;
revoke execute on function public.modifier_reutilisation_equipe(uuid, jsonb, uuid[]) from public, anon;
grant  execute on function public.modifier_reutilisation_equipe(uuid, jsonb, uuid[]) to authenticated;


-- ---------------------------------------------------------------------
-- 4. Captures déposées par l'équipe dans le dossier de l'auteur
-- ---------------------------------------------------------------------
drop policy if exists "Réutilisations : l'équipe remplace une capture" on storage.objects;
create policy "Réutilisations : l'équipe remplace une capture"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'reutilisations'
              and public.est_moderateur()
              and exists (select 1 from public.reutilisations r where r.auteur_id::text = (storage.foldername(name))[1]));
