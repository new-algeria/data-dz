-- =====================================================================
-- Limite quotidienne des téléchargements du site (anti-aspiration).
-- À appliquer AVANT de déployer l'API (relançable sans erreur).
--
-- L'API (POST /v1/datasets/:slug/download-link) lit rpc("telechargements_du_jour") avec la session du membre :
-- au-delà de la limite (50 par jour, heure d'Alger, définie dans l'API), elle répond 429 `daily_download_limit`
-- et le site propose de faire une pause et de revenir demain. Les admins et la permission donnees.gerer
-- ne sont pas limités. L'API publique /download (sans compte) garde sa propre limite de débit.
-- =====================================================================

create or replace function public.telechargements_du_jour()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  debut timestamptz := date_trunc('day', now(), 'Africa/Algiers');
  nombre integer := 0;
begin
  if uid is null then
    return jsonb_build_object('nombre', 0, 'illimite', false, 'fin', debut + interval '1 day');
  end if;

  -- Index evenements_donnees_compte_idx (utilisateur_id, cree_le) : lecture rapide.
  select count(*) into nombre
  from public.evenements_donnees
  where utilisateur_id = uid
    and type = 'telechargement'
    and cree_le >= debut;

  return jsonb_build_object(
    'nombre', nombre,
    'illimite', public.est_admin() or public.a_permission('donnees.gerer'),
    'fin', debut + interval '1 day'
  );
end;
$$;

revoke execute on function public.telechargements_du_jour() from public, anon;
grant  execute on function public.telechargements_du_jour() to authenticated;

-- Vérification : 1 ligne attendue (telechargements_du_jour, prosecdef = true).
select proname, prosecdef from pg_proc where proname = 'telechargements_du_jour';
