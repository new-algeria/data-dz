-- =====================================================================
-- Logos, familles et codes MESRS des établissements
-- =====================================================================
-- 1. etablissements.logo_url : logo déposé par un admin dans /admin/schools (bucket public logos-etablissements).
--    Le logo sert seulement à reconnaître l'établissement ; le site rappelle qu'il n'indique aucun partenariat.
-- 2. etablissements.famille : regroupe à l'affichage des écoles distinctes (ESI Alger et ESI Sidi Bel Abbès
--    restent deux lignes, rangées ensemble sous « Informatique »).
-- 3. etablissements.codes_mesrs : codes d'établissement des listes d'orientation du MESRS (P04 = ESI Alger…),
--    pour relier les séries de moyennes-min-orientation-bac-2026 (colonne code_etablissement) aux établissements.
-- 4. Les écoles des « séries phares » du BAC ajoutées à la liste.
-- 5. Premiers logos (choisis par le responsable, fichiers dans public/etablissements/ du site), posés seulement
--    là où aucun logo n'a encore été déposé dans /admin/schools.
-- Relançable sans erreur.

alter table public.etablissements
  add column if not exists logo_url    text,
  add column if not exists famille     text,
  add column if not exists codes_mesrs text[] not null default '{}';

alter table public.etablissements drop constraint if exists etablissements_logo_url_check;
alter table public.etablissements
  add constraint etablissements_logo_url_check check (logo_url is null or (logo_url ~ '^https://' and char_length(logo_url) <= 500));

alter table public.etablissements drop constraint if exists etablissements_famille_check;
alter table public.etablissements
  add constraint etablissements_famille_check check (famille is null or famille in (
    'informatique', 'polytechnique', 'ingenierie', 'sciences', 'sante', 'architecture', 'commerce', 'universite', 'autre'));

alter table public.etablissements drop constraint if exists etablissements_codes_mesrs_check;
alter table public.etablissements
  add constraint etablissements_codes_mesrs_check check (
    cardinality(codes_mesrs) <= 10 and array_to_string(codes_mesrs, ',') ~ '^([A-Z0-9]{2,4}(,[A-Z0-9]{2,4})*)?$');

grant insert (nom, sigle, ville, actif, logo_url, famille, codes_mesrs) on public.etablissements to authenticated;
grant update (nom, sigle, ville, actif, logo_url, famille, codes_mesrs) on public.etablissements to authenticated;


-- ---------------------------------------------------------------------
-- Écoles déjà présentes (repérées par leur sigle, au cas où le nom aurait été changé)
-- ---------------------------------------------------------------------
update public.etablissements e set famille = coalesce(e.famille, v.famille),
                                   codes_mesrs = case when cardinality(e.codes_mesrs) = 0 then v.codes else e.codes_mesrs end
from (values
  ('ENSIA', 'informatique', array['P07']),
  ('ESI',   'informatique', array['P04']),
  ('USTHB', 'universite',   array['C01']),
  ('ENP',   'polytechnique', array['C05'])
) as v (sigle, famille, codes)
where e.sigle = v.sigle and coalesce(e.ville, 'Alger') = 'Alger';


-- ---------------------------------------------------------------------
-- Écoles des séries phares du BAC
-- ---------------------------------------------------------------------
insert into public.etablissements (nom, sigle, ville, famille, codes_mesrs) values
  ('École supérieure en informatique de Sidi Bel Abbès', 'ESI-SBA', 'Sidi Bel Abbès', 'informatique', array['P42']),
  ('École supérieure en sciences et technologies de l''informatique et du numérique', 'ESTIN', 'Béjaïa', 'informatique', array['W93']),
  ('École nationale supérieure des technologies avancées', 'ENSTA', 'Alger', 'ingenierie', array['P05']),
  ('École nationale supérieure des systèmes autonomes', 'ENSSA', 'Alger', 'ingenierie', array['P09']),
  ('École nationale supérieure des nanosciences et nanotechnologies', 'ENSNN', 'Alger', 'ingenierie', array['P10']),
  ('École nationale supérieure de mathématiques', 'ENSM', 'Alger', 'sciences', array['P08']),
  ('École nationale polytechnique d''Oran', 'ENPO', 'Oran', 'polytechnique', array['P27']),
  ('École nationale supérieure polytechnique de Constantine', 'ENSPC', 'Constantine', 'polytechnique', array['E37']),
  ('École polytechnique d''architecture et d''urbanisme', 'EPAU', 'Alger', 'architecture', array['P03']),
  ('École des hautes études commerciales', 'EHEC', 'Koléa', 'commerce', array['C04']),
  ('Université M''Hamed Bougara de Boumerdès', 'UMBB', 'Boumerdès', 'universite', array['C27'])
on conflict (nom) do update
  set famille = coalesce(public.etablissements.famille, excluded.famille),
      codes_mesrs = case when cardinality(public.etablissements.codes_mesrs) = 0 then excluded.codes_mesrs
                         else public.etablissements.codes_mesrs end;


-- ---------------------------------------------------------------------
-- Premiers logos (servis par le site)
-- ---------------------------------------------------------------------
update public.etablissements e set logo_url = 'https://www.data-dz.com/etablissements/' || v.fichier
from (values
  ('ENSIA', 'Alger', 'ensia.webp'),
  ('ESI', 'Alger', 'esi.webp'),
  ('ESTIN', 'Béjaïa', 'estin.webp'),
  ('ENSTA', 'Alger', 'ensta.webp'),
  ('ENSNN', 'Alger', 'ensnn.webp'),
  ('UMBB', 'Boumerdès', 'umbb.webp'),
  ('ESI-SBA', 'Sidi Bel Abbès', 'esi-sba.webp'),
  ('ENP', 'Alger', 'enp.webp'),
  ('ENPO', 'Oran', 'enpo.webp'),
  ('ENSPC', 'Constantine', 'enspc.webp'),
  ('EPAU', 'Alger', 'epau.webp'),
  ('EHEC', 'Koléa', 'ehec.webp'),
  ('USTHB', 'Alger', 'usthb.webp')
) as v (sigle, ville, fichier)
where e.sigle = v.sigle and coalesce(e.ville, v.ville) = v.ville and e.logo_url is null;


-- ---------------------------------------------------------------------
-- Stockage des logos : logos-etablissements/<id de l'établissement>/<fichier>, écriture réservée aux admins.
-- Pas de SVG (un SVG peut porter du script) : PNG, JPEG ou WebP, 512 Ko.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos-etablissements', 'logos-etablissements', true, 524288, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Logos des établissements : lecture publique" on storage.objects;
create policy "Logos des établissements : lecture publique"
  on storage.objects for select
  using (bucket_id = 'logos-etablissements');

drop policy if exists "Logos des établissements : déposés par les admins" on storage.objects;
create policy "Logos des établissements : déposés par les admins"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'logos-etablissements' and public.est_admin());

drop policy if exists "Logos des établissements : supprimés par les admins" on storage.objects;
create policy "Logos des établissements : supprimés par les admins"
  on storage.objects for delete to authenticated
  using (bucket_id = 'logos-etablissements' and public.est_admin());


-- Vérification
select sigle, ville, famille, codes_mesrs, logo_url is not null as a_un_logo
from public.etablissements order by famille nulls last, nom;
