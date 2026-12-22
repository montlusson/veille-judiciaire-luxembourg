-- Ajoute le texte intégral des décisions administratives (PDF déposés à la main).
-- À exécuter une fois dans Supabase, éditeur SQL. Les règles d'accès existantes s'appliquent.
ALTER TABLE decisions_admin ADD COLUMN IF NOT EXISTS texte TEXT;
ALTER TABLE decisions_admin DROP CONSTRAINT IF EXISTS decisions_admin_texte;
ALTER TABLE decisions_admin ADD CONSTRAINT decisions_admin_texte CHECK (texte IS NULL OR length(texte) <= 400000);
