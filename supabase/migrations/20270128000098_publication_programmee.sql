-- Publication d'une donnée : la présenter ou non comme une nouveauté, et choisir sa date.
-- Appliquée à la fusion de la PR (workflow des migrations), AVANT de déployer l'API. Relançable.
--   * `mise_en_avant` : badge « Nouveau », « Nouveau sur data-dz » (accueil) et tête du catalogue. Vrai par défaut ;
--     remplace la liste écrite dans le code du site.
--   * `publication_prevue` : la donnée reste invisible (brouillon), puis la base la publie toute seule à cette date.
--     Une tâche pg_cron regarde chaque minute : rien ne dépend d'un serveur ni d'un navigateur ouvert.

alter table public.datasets
  add column if not exists mise_en_avant boolean not null default true,
  add column if not exists publication_prevue timestamptz;

comment on column public.datasets.mise_en_avant is 'Présentée comme une nouveauté après sa publication (badge, accueil, tête du catalogue)';
comment on column public.datasets.publication_prevue is 'Publication automatique à cette date (null : aucune)';

create index if not exists datasets_publication_prevue_idx on public.datasets (publication_prevue)
  where publication_prevue is not null;

-- Choix du responsable : publiée sans être mise en avant.
update public.datasets set mise_en_avant = false where slug = 'arrets-et-lignes-de-transport-d-oran';

-- Une donnée publiée, ou dont on change le statut, n'est plus programmée : sinon une donnée masquée se republierait seule.
create or replace function public.annuler_publication_prevue()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.statut = 'publie'
     or (tg_op = 'UPDATE' and new.statut is distinct from old.statut and new.publication_prevue is not distinct from old.publication_prevue)
  then
    new.publication_prevue := null;
  end if;
  return new;
end;
$$;

drop trigger if exists annuler_publication_prevue on public.datasets;
create trigger annuler_publication_prevue
  before insert or update of statut, publication_prevue on public.datasets
  for each row execute function public.annuler_publication_prevue();

-- Publie les données dont la date est passée. Une donnée encore sans fichier attend (jamais de fiche vide en ligne).
-- Si elle vient d'une proposition, celle-ci passe en « publiée » : son auteur est prévenu à ce moment-là, pas avant.
create or replace function public.publier_donnees_programmees()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  donnee record;
  nombre integer := 0;
begin
  for donnee in
    select id, infos_source ->> 'soumission_id' as soumission_id
    from public.datasets
    where publication_prevue <= now() and statut <> 'publie' and version_courante_id is not null
    order by publication_prevue
    for update skip locked
  loop
    update public.datasets
    set statut = 'publie', publie_le = coalesce(publie_le, now()), mis_a_jour_le = now()
    where id = donnee.id;
    nombre := nombre + 1;

    begin
      update public.soumissions
      set statut = 'publiee', dataset_publie_id = donnee.id
      where id::text = donnee.soumission_id and type = 'nouvelle_donnee' and statut = 'acceptee';
    exception when others then
      -- La donnée est en ligne : un problème sur la proposition ne doit pas annuler sa publication.
      raise warning 'Proposition % non terminée : %', donnee.soumission_id, sqlerrm;
    end;
  end loop;
  return nombre;
end;
$$;

revoke execute on function public.publier_donnees_programmees() from public, anon, authenticated;
grant execute on function public.publier_donnees_programmees() to service_role;

create extension if not exists pg_cron with schema pg_catalog;

-- `cron.schedule` avec un nom remplace la tâche du même nom.
select cron.schedule('publier-donnees-programmees', '* * * * *', 'select public.publier_donnees_programmees()');
-- pg_cron garde une ligne par passage : on ne conserve que les trois derniers jours.
select cron.schedule('nettoyer-journal-cron', '17 3 * * *', $$delete from cron.job_run_details where end_time < now() - interval '3 days'$$);

-- Vérification : les deux tâches, et la donnée d'Oran sans mise en avant.
select jobname, schedule, active from cron.job where jobname in ('publier-donnees-programmees', 'nettoyer-journal-cron');
