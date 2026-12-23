-- DjazAI : réponses partagées par un lien public (/djazai/answers/<id>).
-- Relançable. L'API seule écrit et lit (service_role), après avoir vérifié que la réponse vient bien d'elle (signature).
-- Aucun compte n'est enregistré avec un partage ; l'équipe peut retirer une page.

create table if not exists public.djazai_partages (
  id text primary key check (id ~ '^[a-z2-7]{12}$'),
  question text not null check (char_length(question) between 1 and 300),
  reponse text not null check (char_length(reponse) between 1 and 20000),
  slugs text[] not null default '{}' check (cardinality(slugs) between 1 and 10),
  zone text check (zone is null or zone ~ '^\d{2}$'),
  langue text not null check (langue in ('fr', 'en', 'ar')),
  ia boolean not null default false,
  cree_le timestamptz not null default now(),
  retire_le timestamptz
);

comment on table public.djazai_partages is
  'Réponses de DjazAI partagées par un lien public : question, réponse, données citées. Aucun compte. retire_le : page retirée par l''équipe.';

alter table public.djazai_partages enable row level security;
revoke all on table public.djazai_partages from public, anon, authenticated;
grant select, insert, update, delete on table public.djazai_partages to service_role;

-- Retirer une page : la ligne reste, pour que la même réponse ne puisse pas être partagée à nouveau, mais son texte est effacé.
create or replace function public.retirer_partage_djazai(p_id text)
returns void
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  if not coalesce(public.est_moderateur(), false) then
    raise exception 'réservé à l''équipe de modération' using errcode = '42501';
  end if;

  update public.djazai_partages as partage
  set retire_le = coalesce(partage.retire_le, now()), question = '—', reponse = '—'
  where partage.id = p_id;

  if not found then
    raise exception 'partage introuvable' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.retirer_partage_djazai(text) from public, anon, authenticated;
grant execute on function public.retirer_partage_djazai(text) to authenticated;
