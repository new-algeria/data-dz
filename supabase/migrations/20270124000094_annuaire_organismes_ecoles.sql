-- =====================================================================
-- /admin/users et /admin/schools : organismes avec logo, écoles manquantes, rattachement des membres
-- =====================================================================
-- 1. domaines_email.logo_url : logo d'un organisme (déposé par un admin, même bucket que les écoles). Il sert
--    seulement à le reconnaître dans l'admin : jamais sur une page publique, jamais « ils nous utilisent ».
-- 2. Annuaire de départ : grands organismes, adresses jetables. C'est une liste de référence, un domaine y figure
--    qu'un membre s'en serve ou non. Un domaine personnel (nom de famille…) n'a rien à faire dans ce dépôt public :
--    l'équipe l'ignore dans /admin/users.
-- 3. Écoles manquantes, puis membres qui les avaient tapées dans « Autre établissement » rattachés (demande du
--    responsable, décembre 2026 : avant, ils devaient choisir eux-mêmes leur école).
-- 4. admin_rattacher_ecole() : le même rattachement en un clic pour les prochaines.
-- Ne remplace rien de ce qui a été saisi dans l'admin. Relançable sans erreur.


-- ---------------------------------------------------------------------
-- 1. Logo d'un organisme
-- ---------------------------------------------------------------------
alter table public.domaines_email add column if not exists logo_url text;
alter table public.domaines_email drop constraint if exists domaines_email_logo_url_check;
alter table public.domaines_email
  add constraint domaines_email_logo_url_check check (logo_url is null or (logo_url ~ '^https://' and char_length(logo_url) <= 500));

drop function if exists public.admin_domaines_email();
create function public.admin_domaines_email()
returns table (domaine text, genre text, nom text, classe boolean, membres bigint, nouveaux_30j bigint, logo_url text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.admin_verifier_membres();
  return query
    select g.domaine, g.genre, g.nom, g.classe, count(*),
           count(*) filter (where p.cree_le >= now() - interval '30 days'),
           (select d.logo_url from public.domaines_email d where d.domaine = g.domaine)
    from public.profils p
    join auth.users u on u.id = p.id
    cross join lateral public.classement_email(u.email::text) g
    where g.genre in ('organisme', 'academique') or (g.genre = 'personnel' and g.classe)
    group by g.domaine, g.genre, g.nom, g.classe
    order by count(*) desc, max(p.cree_le) desc;
end;
$$;

-- p_logo_url remplace le logo (null : aucun logo).
drop function if exists public.admin_classer_domaine(text, text, text);
create or replace function public.admin_classer_domaine(
  p_domaine text, p_genre text default null, p_nom text default null, p_logo_url text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_domaine text := lower(btrim(coalesce(p_domaine, '')));
begin
  perform public.admin_verifier_membres();
  if p_genre is null then
    delete from public.domaines_email d where d.domaine = v_domaine;
    return;
  end if;
  if p_genre not in ('organisme', 'academique', 'personnel') then
    raise exception 'Genre inconnu' using errcode = '22023';
  end if;
  -- Seulement un domaine qu'un membre utilise vraiment : « edu.dz » avalerait toutes les écoles.
  if not exists (select 1 from auth.users u where lower(split_part(btrim(u.email::text), '@', 2)) = v_domaine)
     and not exists (select 1 from public.domaines_email d where d.domaine = v_domaine) then
    raise exception 'Aucun membre avec ce domaine' using errcode = '22023';
  end if;
  insert into public.domaines_email as d (domaine, genre, nom, logo_url, modifie_par, modifie_le)
  values (v_domaine, p_genre, nullif(left(btrim(coalesce(p_nom, '')), 80), ''), nullif(btrim(coalesce(p_logo_url, '')), ''), auth.uid(), now())
  on conflict on constraint domaines_email_pkey do update
    set genre = excluded.genre, nom = excluded.nom, logo_url = excluded.logo_url,
        modifie_par = excluded.modifie_par, modifie_le = now();
end;
$$;


-- ---------------------------------------------------------------------
-- 2. Annuaire de départ
-- ---------------------------------------------------------------------
insert into public.domaines_email as d (domaine, genre, nom, logo_url) values
  ('yassir.com',       'organisme', 'Yassir', 'https://www.data-dz.com/organismes/yassir.webp'),
  ('danone.com',       'organisme', 'Danone', 'https://www.data-dz.com/organismes/danone.webp'),
  ('zte.com.cn',       'organisme', 'ZTE', 'https://www.data-dz.com/organismes/zte.webp'),
  ('easyfairs.com',    'organisme', 'Easyfairs', null),
  ('profert-dz.com',   'organisme', 'Profert', null),
  ('asal.dz',          'organisme', 'ASAL (Agence spatiale algérienne)', 'https://www.data-dz.com/sources/asal.webp'),
  ('craag.dz',         'organisme', 'CRAAG (astronomie, astrophysique et géophysique)', 'https://www.data-dz.com/organismes/craag.webp'),
  ('ade.dz',           'organisme', 'ADE (Algérienne des eaux)', null),
  ('agire.dz',         'organisme', 'AGIRE (ressources en eau)', null),
  ('ons.dz',           'organisme', 'ONS (Office national des statistiques)', null),
  ('cerist.dz',        'organisme', 'CERIST', null),
  ('sonatrach.dz',     'organisme', 'Sonatrach', 'https://www.data-dz.com/organismes/sonatrach.webp'),
  ('sonelgaz.dz',      'organisme', 'Sonelgaz', null),
  ('algerietelecom.dz', 'organisme', 'Algérie Télécom', null),
  ('mobilis.dz',       'organisme', 'Mobilis', null),
  ('djezzy.dz',        'organisme', 'Djezzy', null),
  ('ooredoo.dz',       'organisme', 'Ooredoo', 'https://www.data-dz.com/organismes/ooredoo.webp'),
  -- Adresses jetables (listes publiques disposable-email-domains) et alias (SimpleLogin) : rien à en apprendre.
  ('gmail10p.com',     'personnel', null, null),
  ('jbsze.net',        'personnel', null, null),
  ('godog.lat',        'personnel', null, null),
  ('acebote.com',      'personnel', null, null),
  ('ertinc.com',       'personnel', null, null),
  ('slmail.me',        'personnel', null, null)
on conflict on constraint domaines_email_pkey do update
  set nom = coalesce(d.nom, excluded.nom), logo_url = coalesce(d.logo_url, excluded.logo_url)
  where d.genre = 'organisme';


-- ---------------------------------------------------------------------
-- 3. Écoles manquantes
-- ---------------------------------------------------------------------
-- Une école déjà ajoutée dans /admin/schools sous un autre nom (même domaine d'email) n'est pas créée en double.
insert into public.etablissements (nom, sigle, ville, famille, domaines)
select v.nom, v.sigle, v.ville, v.famille, v.domaines
from (values
  ('Université Abderrahmane Mira de Béjaïa', 'Univ. Béjaïa', 'Béjaïa', 'universite', array['univ-bejaia.dz']),
  ('Université Mohamed Boudiaf de M''Sila', 'Univ. M''Sila', 'M''Sila', 'universite', array['univ-msila.dz']),
  ('Université 20 Août 1955 de Skikda', 'Univ. Skikda', 'Skikda', 'universite', array['univ-skikda.dz']),
  ('Université Larbi Ben M''hidi d''Oum El Bouaghi', 'Univ. O. E. Bouaghi', 'Oum El Bouaghi', 'universite', array['univ-oeb.dz']),
  ('Université Akli Mohand Oulhadj de Bouira', 'Univ. Bouira', 'Bouira', 'universite', array['univ-bouira.dz']),
  ('Université Constantine 2 Abdelhamid Mehri', 'Constantine 2', 'Constantine', 'universite', array['univ-constantine2.dz']),
  ('Université Badji Mokhtar d''Annaba', 'UBMA', 'Annaba', 'universite', array['univ-annaba.dz', 'univ-annaba.org']),
  ('Université d''Alger 1 Benyoucef Benkhedda', 'Alger 1', 'Alger', 'universite', array['univ-alger.dz']),
  ('École normale supérieure de Bouzaréah', 'ENS Bouzaréah', 'Alger', 'autre', array['ensb.dz']),
  ('ESTACA, école d''ingénieurs (France)', 'ESTACA', 'Paris', 'ingenierie', array['estaca.fr']),
  ('ESSEC Business School (France)', 'ESSEC', 'Cergy', 'commerce', array['essec.edu'])
) as v (nom, sigle, ville, famille, domaines)
where not exists (select 1 from public.etablissements e where e.domaines && v.domaines)
on conflict (nom) do update
  set famille  = coalesce(public.etablissements.famille, excluded.famille),
      domaines = case when cardinality(public.etablissements.domaines) = 0 then excluded.domaines
                      else public.etablissements.domaines end;

-- École nationale supérieure de mathématiques (NHSM en anglais).
update public.etablissements e set domaines = array['nhsm.edu.dz']
where e.sigle = 'ENSM' and e.famille = 'sciences' and cardinality(e.domaines) = 0;


-- ---------------------------------------------------------------------
-- 4. Rattacher les membres qui avaient tapé leur école
-- ---------------------------------------------------------------------
-- Même clé que regrouperEcolesAutres() (src/lib/ecole-membre.ts) : sans accents, casse ni espaces en trop.
create or replace function public.cle_ecole(p_nom text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(regexp_replace(normalize(btrim(regexp_replace(coalesce(p_nom, ''), '\s+', ' ', 'g')), NFD), '[\u0300-\u036f]', '', 'g'))
$$;

update public.membres_ecoles m
set etablissement_id = e.id, etablissement_autre = null, mis_a_jour_le = now()
from (values
  ('\menssea\M', null, 'ENSSEA'),
  ('\minps\M', null, 'INPS'),
  ('\mestaca\M', 'estaca.fr', null),
  ('\mbouira\M', 'univ-bouira.dz', null),
  ('\mconstantine 2\M|\mabdelhamid mehri\M', 'univ-constantine2.dz', null),
  ('\mbadji mokhtar\M', 'univ-annaba.dz', null),
  -- La faculté de droit de Ben Aknoun dépend de l'université d'Alger 1.
  ('\mdroit\M.*\mben aknoun\M', 'univ-alger.dz', null)
) as v (motif, domaine, sigle)
join public.etablissements e on v.domaine = any (e.domaines) or e.sigle = v.sigle
where m.statut = 'renseignee' and m.etablissement_id is null and public.cle_ecole(m.etablissement_autre) ~ v.motif;

-- Un clic dans /admin/schools : tous les membres qui ont tapé ce nom rejoignent l'école choisie. Rend leur nombre.
create or replace function public.admin_rattacher_ecole(p_nom text, p_etablissement_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nombre integer;
begin
  if not public.est_admin() then
    raise exception 'Réservé aux admins' using errcode = '42501';
  end if;
  if public.cle_ecole(p_nom) = '' or not exists (select 1 from public.etablissements e where e.id = p_etablissement_id) then
    raise exception 'établissement inconnu' using errcode = '22023';
  end if;
  update public.membres_ecoles m
  set etablissement_id = p_etablissement_id, etablissement_autre = null, mis_a_jour_le = now()
  where m.statut = 'renseignee' and m.etablissement_id is null and public.cle_ecole(m.etablissement_autre) = public.cle_ecole(p_nom);
  get diagnostics v_nombre = row_count;
  return v_nombre;
end;
$$;


revoke all on function public.cle_ecole(text) from public, anon, authenticated;
revoke all on function public.admin_domaines_email() from public, anon;
revoke all on function public.admin_classer_domaine(text, text, text, text) from public, anon;
revoke all on function public.admin_rattacher_ecole(text, uuid) from public, anon;
grant execute on function public.admin_domaines_email() to authenticated;
grant execute on function public.admin_classer_domaine(text, text, text, text) to authenticated;
grant execute on function public.admin_rattacher_ecole(text, uuid) to authenticated;
