-- École déclarée par un membre (étudiant·e) : demandée UNE SEULE FOIS, au premier retour d'un autre jour que
-- l'inscription, et seulement si son école n'est pas déjà reconnue par le domaine de son email. Facultative :
-- un refus (ou une fenêtre fermée) ne la fait jamais revenir. En échange : badge de l'école sur son profil public
-- (s'il le veut) et 10 questions DjazAI par jour au lieu de 5.
-- Relançable. À appliquer avant de déployer le site.

-- ---------------------------------------------------------------------
-- 1. Table
-- ---------------------------------------------------------------------
create table if not exists public.membres_ecoles (
  utilisateur_id      uuid primary key references public.profils (id) on delete cascade,
  -- 'ignoree' : fenêtre vue sans réponse, refusée, ou école retirée ensuite ; 'renseignee' : école donnée.
  statut              text not null default 'ignoree' check (statut in ('ignoree', 'renseignee')),
  etablissement_id    uuid references public.etablissements (id) on delete set null,
  etablissement_autre text check (etablissement_autre is null or char_length(etablissement_autre) between 2 and 120),
  -- Badge sur la page publique (/members/:pseudo) ; décoché : l'école reste privée (membre et admins).
  publique            boolean not null default true,
  cree_le             timestamptz not null default now(),
  mis_a_jour_le       timestamptz not null default now()
);

comment on table public.membres_ecoles is
  'École déclarée par un membre (facultative, demandée une fois). Écriture par les fonctions mon_ecole_* seulement.';

alter table public.membres_ecoles enable row level security;
revoke insert, update, delete on public.membres_ecoles from anon, authenticated;
grant select on public.membres_ecoles to anon, authenticated;

drop policy if exists "membres_ecoles lisibles" on public.membres_ecoles;
create policy "membres_ecoles lisibles" on public.membres_ecoles
  for select using (
    (statut = 'renseignee' and publique)
    or utilisateur_id = (select auth.uid())
    or public.est_admin()
    or public.a_permission('membres.gerer')
  );

-- ---------------------------------------------------------------------
-- 2. Fonctions du membre
-- ---------------------------------------------------------------------
-- Faut-il montrer la fenêtre ? Jamais vue, compte créé un jour d'Alger antérieur, école inconnue par l'email.
create or replace function public.mon_ecole_a_demander()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and not exists (select 1 from public.membres_ecoles m where m.utilisateur_id = (select auth.uid()))
    and exists (
      select 1
      from auth.users u
      where u.id = (select auth.uid())
        and (u.created_at at time zone 'Africa/Algiers')::date < (now() at time zone 'Africa/Algiers')::date
        and public.ecole_de_email(u.email) is null
    )
$$;

-- Fenêtre affichée : notée tout de suite, pour qu'elle ne revienne jamais (même fermée sans réponse).
create or replace function public.mon_ecole_vue()
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.membres_ecoles (utilisateur_id)
  select (select auth.uid())
  where (select auth.uid()) is not null
  on conflict (utilisateur_id) do nothing
$$;

-- Donner, changer ou retirer son école (établissement et texte libre à null = retirer ; la fenêtre ne revient pas).
create or replace function public.mon_ecole_enregistrer(
  p_etablissement_id uuid default null,
  p_autre            text default null,
  p_publique         boolean default true
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := (select auth.uid());
  v_autre text := nullif(btrim(coalesce(p_autre, '')), '');
begin
  if v_uid is null then
    raise exception 'connexion requise' using errcode = '42501';
  end if;
  if p_etablissement_id is not null then
    v_autre := null;
    if not exists (select 1 from public.etablissements e where e.id = p_etablissement_id and e.actif) then
      raise exception 'établissement inconnu' using errcode = '22023';
    end if;
  end if;
  if v_autre is not null and char_length(v_autre) not between 2 and 120 then
    raise exception 'nom d''établissement invalide' using errcode = '23514';
  end if;

  insert into public.membres_ecoles as m (utilisateur_id, statut, etablissement_id, etablissement_autre, publique)
  values (v_uid,
          case when p_etablissement_id is null and v_autre is null then 'ignoree' else 'renseignee' end,
          p_etablissement_id, v_autre, coalesce(p_publique, true))
  on conflict (utilisateur_id) do update
    set statut = excluded.statut,
        etablissement_id = excluded.etablissement_id,
        etablissement_autre = excluded.etablissement_autre,
        publique = excluded.publique,
        mis_a_jour_le = now();
end;
$$;

revoke all on function public.mon_ecole_a_demander() from public, anon;
revoke all on function public.mon_ecole_vue() from public, anon;
revoke all on function public.mon_ecole_enregistrer(uuid, text, boolean) from public, anon;
grant execute on function public.mon_ecole_a_demander() to authenticated;
grant execute on function public.mon_ecole_vue() to authenticated;
grant execute on function public.mon_ecole_enregistrer(uuid, text, boolean) to authenticated;

-- ---------------------------------------------------------------------
-- 3. Bonus DjazAI : 10 questions par jour avec une école renseignée, 5 sinon
-- ---------------------------------------------------------------------
alter table public.djazai_quotas_journaliers drop constraint if exists djazai_quotas_journaliers_questions_check;
alter table public.djazai_quotas_journaliers add constraint djazai_quotas_journaliers_questions_check check (questions between 0 and 100);

create or replace function public.compter_quota_djazai(
  p_utilisateur_id uuid,
  p_consommer boolean default false
)
returns table (
  autorise boolean,
  limite integer,
  restantes integer,
  reinitialisation timestamptz
)
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_jour date := (statement_timestamp() at time zone 'Africa/Algiers')::date;
  v_questions integer;
  v_limite integer := 5;
begin
  if p_utilisateur_id is null then
    raise exception 'utilisateur_id requis' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.membres_ecoles m
    where m.utilisateur_id = p_utilisateur_id
      and m.statut = 'renseignee'
      and (m.etablissement_id is not null or m.etablissement_autre is not null)
  ) then
    v_limite := 10;
  end if;

  if p_consommer then
    insert into public.djazai_quotas_journaliers as quota (utilisateur_id, jour_algerie, questions)
    values (p_utilisateur_id, v_jour, 1)
    on conflict (utilisateur_id, jour_algerie)
    do update set questions = quota.questions + 1
    where quota.questions < v_limite
    returning quota.questions into v_questions;

    if not found then
      select quota.questions
      into v_questions
      from public.djazai_quotas_journaliers as quota
      where quota.utilisateur_id = p_utilisateur_id
        and quota.jour_algerie = v_jour;
      -- Ligne non modifiée : limite déjà atteinte, la question est refusée.
      v_questions := greatest(coalesce(v_questions, v_limite), v_limite) + 1;
    end if;
  else
    select quota.questions
    into v_questions
    from public.djazai_quotas_journaliers as quota
    where quota.utilisateur_id = p_utilisateur_id
      and quota.jour_algerie = v_jour;
    v_questions := coalesce(v_questions, 0);
  end if;

  return query
  select
    case when p_consommer then v_questions <= v_limite else v_questions < v_limite end,
    v_limite,
    greatest(0, v_limite - v_questions),
    (v_jour + 1)::timestamp at time zone 'Africa/Algiers';
end;
$$;

revoke all on function public.compter_quota_djazai(uuid, boolean) from public, anon, authenticated;
grant execute on function public.compter_quota_djazai(uuid, boolean) to service_role;
