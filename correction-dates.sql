-- Dates « AAAA-JJ-MM » : nom de fichier source avec jour et mois inversés.
-- Ne touche que les lignes dont le « mois » dépasse 12. À exécuter dans Supabase (SQL Editor) ; rejouable.
UPDATE decisions
SET date = substr(date, 1, 4) || '-' || substr(date, 9, 2) || '-' || substr(date, 6, 2)
WHERE date ~ '^\d{4}-(1[3-9]|2\d|3[01])-(0[1-9]|1[0-2])$'
RETURNING ref, date;
