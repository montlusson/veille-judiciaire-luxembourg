"""Tests de notify_dossiers : python3 -m unittest test_notify_dossiers"""
import unittest

import notify_dossiers as nd

AFFAIRES = [
    {"num": "54533C", "juridiction": "Trib. 1re ch.", "date_audience": "2026-02-10"},
    {"num": "77777", "juridiction": "Cour adm.", "date_audience": None},
    {"num": "2025", "juridiction": "faux"},
]


class LienParNumero(unittest.TestCase):
    def test_parse_role(self):
        self.assertEqual(nd.parse_role("54533C"), ("54533", "C"))
        self.assertEqual(nd.parse_role("n° 54533"), ("54533", ""))
        self.assertIsNone(nd.parse_role("abc"))

    def test_decision_liee_a_une_convocation(self):
        r = nd.dossiers_touches([{"ref": "Jugement n° 54533C du 3 mars"}], AFFAIRES)
        self.assertEqual([a["num"] for a in r], ["54533C"])

    def test_pas_de_faux_lien_sur_une_annee_ou_un_autre_numero(self):
        self.assertEqual(nd.dossiers_touches([{"ref": "Arrêt 99999 de 2025"}], AFFAIRES), [])

    def test_lettre_absente_cote_affaire(self):
        r = nd.dossiers_touches([{"ref": "N° 77777B"}], AFFAIRES)
        self.assertEqual([a["num"] for a in r], ["77777"])

    def test_pas_de_doublon(self):
        r = nd.dossiers_touches([{"ref": "54533C"}, {"ref": "Rôle 54533C bis"}], AFFAIRES)
        self.assertEqual(len(r), 1)

    def test_message_sans_nom_et_borne(self):
        txt = "\n".join(nd.lignes_message([AFFAIRES[0], AFFAIRES[1]]))
        self.assertIn("Décision publiée pour 2 dossiers déjà connus", txt)
        self.assertIn("• 54533C · Trib. 1re ch. · audience du 10/02/2026", txt)
        self.assertEqual(nd.lignes_message([]), [])
        beaucoup = [{"num": str(10000 + i)} for i in range(12)]
        self.assertIn("• 4 autres", "\n".join(nd.lignes_message(beaucoup)))


class Fraicheur(unittest.TestCase):
    def test_recente_ou_non(self):
        from datetime import datetime, timezone
        import notify_signal as ns
        now = datetime(2026, 12, 22, tzinfo=timezone.utc)
        self.assertTrue(ns.est_recente("2026-12-20", now))
        self.assertTrue(ns.est_recente("2026-09-30", now))      # septembre publié en décembre
        self.assertFalse(ns.est_recente("2024-05-14", now))     # archive : jamais nouvelle
        self.assertFalse(ns.est_recente("", now))
        self.assertFalse(ns.est_recente("2026-02-31", now))     # date impossible


if __name__ == "__main__":
    unittest.main()
