-- ═══════════════════════════════════════════════════════════════
-- Recherche plein texte sans dépassement de délai
-- Supabase → SQL Editor → New query → Run (peut être relancé)
--
-- Avec les règles d'accès (RLS), Postgres n'utilise pas l'index plein
-- texte pour l'opérateur @@ et lit toute la table : la requête dépasse
-- le délai (erreur 500). Cette fonction contrôle le compte une seule
-- fois, puis interroge l'index. Elle ne renvoie que des identifiants.
-- ═══════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION recherche_fts(q TEXT, depuis TIMESTAMPTZ DEFAULT NULL)
RETURNS TABLE (id TEXT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT d.id FROM decisions d
  WHERE is_reporter()
    AND d.fts @@ websearch_to_tsquery('french', q)
    AND (depuis IS NULL OR d.created_at >= depuis);
$$;

REVOKE EXECUTE ON FUNCTION recherche_fts(TEXT, TIMESTAMPTZ) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION recherche_fts(TEXT, TIMESTAMPTZ) TO authenticated;

CREATE INDEX IF NOT EXISTS decisions_fts_idx ON decisions USING GIN (fts);
NOTIFY pgrst, 'reload schema';
SELECT 'Fonction recherche_fts créée' AS status;
