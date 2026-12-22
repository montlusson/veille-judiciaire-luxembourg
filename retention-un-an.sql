-- Feuilles d'audience déposées à la main : conservation portée de 6 mois à 1 an.
-- Les correspondances whoswho suivent, sinon elles seraient purgées puis renvoyées « à vérifier ».
-- À exécuter une fois dans Supabase (SQL Editor). Rejouable sans risque.

ALTER TABLE feuilles_penales ALTER COLUMN expires_at SET DEFAULT NOW() + INTERVAL '1 year';
ALTER TABLE veille_matches   ALTER COLUMN expires_at SET DEFAULT NOW() + INTERVAL '1 year';

ALTER POLICY "Reporter write feuilles_penales" ON feuilles_penales
  WITH CHECK (is_reporter() AND lower(uploaded_by) = jwt_email() AND expires_at <= NOW() + INTERVAL '1 year 1 day');
ALTER POLICY "Reporter write veille_matches" ON veille_matches
  WITH CHECK (is_reporter() AND lower(created_by) = jwt_email() AND expires_at <= NOW() + INTERVAL '1 year 1 day');

-- Lignes existantes : un an à compter de leur dépôt.
UPDATE feuilles_penales SET expires_at = LEAST(created_at, NOW()) + INTERVAL '1 year' WHERE expires_at < LEAST(created_at, NOW()) + INTERVAL '1 year';
UPDATE veille_matches   SET expires_at = LEAST(created_at, NOW()) + INTERVAL '1 year' WHERE expires_at < LEAST(created_at, NOW()) + INTERVAL '1 year';

SELECT 'Conservation portée à 1 an ✓' AS status, count(*) AS feuilles, min(expires_at) AS premiere_echeance FROM feuilles_penales;
