-- ═══════════════════════════════════════════════════════════════
-- Notes signées, une par auteur et par décision
-- Supabase → SQL Editor → New query → Run (peut être relancé)
-- Lecture par toute la rédaction, écriture par le seul auteur.
-- Pas de suppression : une note retirée est vidée (les événements de
-- suppression Realtime ne sont pas filtrés par les règles d'accès).
-- ═══════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION is_reporter() RETURNS BOOLEAN LANGUAGE sql STABLE AS $$
  SELECT lower(coalesce(auth.jwt() ->> 'email', '')) ~ '^[^@[:space:]]+@reporter\.lu$';
$$;
CREATE OR REPLACE FUNCTION jwt_email() RETURNS TEXT LANGUAGE sql STABLE AS $$
  SELECT lower(auth.jwt() ->> 'email');
$$;

CREATE TABLE IF NOT EXISTS notes (
  decision_id TEXT NOT NULL,
  author      TEXT NOT NULL,
  body        TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (decision_id, author)
);
ALTER TABLE notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notes read" ON notes;
CREATE POLICY "notes read" ON notes FOR SELECT USING (is_reporter());
DROP POLICY IF EXISTS "notes insert own" ON notes;
CREATE POLICY "notes insert own" ON notes FOR INSERT
  WITH CHECK (is_reporter() AND author = jwt_email());
DROP POLICY IF EXISTS "notes update own" ON notes;
CREATE POLICY "notes update own" ON notes FOR UPDATE
  USING (is_reporter() AND author = jwt_email())
  WITH CHECK (is_reporter() AND author = jwt_email());

-- Reprise des notes existantes (la table annotations reste intacte)
INSERT INTO notes (decision_id, author, body, updated_at)
SELECT decision_id, lower(coalesce(nullif(updated_by, ''), created_by)), notes,
       coalesce(updated_at, NOW())
FROM annotations
WHERE coalesce(notes, '') <> ''
ON CONFLICT (decision_id, author) DO NOTHING;

-- Actualisation en direct
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE notes;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

SELECT count(*) AS notes_reprises FROM notes;
