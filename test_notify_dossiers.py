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
        r = nd.dossiers_touches([{"role_num": "54533C"}], AFFAIRES)
        self.assertEqual([a["num"] for a in r], ["54533C"])

    def test_tribunal_et_cour_sont_deux_dossiers(self):
        self.assertEqual(nd.dossiers_touches([{"role_num": "54533"}], AFFAIRES), [])
        self.assertEqual(nd.dossiers_touches([{"role_num": "99999"}], AFFAIRES), [])

    def test_lettre_de_refere(self):
        r = nd.dossiers_touches([{"role_num": "77777R"}], AFFAIRES)
        self.assertEqual([a["num"] for a in r], ["77777"])

    def test_pas_de_doublon(self):
        r = nd.dossiers_touches([{"role_num": "54533C"}, {"role_num": "54533C"}], AFFAIRES)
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


class EnvoiDossiers(unittest.TestCase):
    def test_une_decision_collee_part_une_fois(self):
        from datetime import timedelta
        from unittest import mock
        import notify_signal as ns
        rows = [{"role_num": "54533C", "date_audience": None, "created_at": "2026-12-21T08:00:00+00:00"}]
        with mock.patch.object(ns, "read_last", return_value="2026-12-21T00:00:00+00:00"), \
             mock.patch.object(ns, "write_last") as ecrit, mock.patch.object(ns, "send_signal") as envoi, \
             mock.patch.object(nd, "fetch_admin", return_value=rows), \
             mock.patch.object(nd, "fetch_affaires", return_value=AFFAIRES):
            rc = ns.signaler_dossiers("u", "k", ("a", "s", "g", ""), "", timedelta(0), False)
        self.assertEqual(rc, 0)
        self.assertIn("54533C", envoi.call_args[0][3])
        self.assertEqual(ecrit.call_args[0][2], rows[0]["created_at"])

    def test_date_future_ou_illisible_ignoree(self):
        import notify_signal as ns
        rows = [{"created_at": "2999-01-01T00:00:00+00:00"}, {"created_at": "n'importe"},
                {}, {"created_at": "2026-01-01T00:00:00+00:00"}]
        self.assertEqual(ns._horodatees(rows), [rows[3]])


if __name__ == "__main__":
    unittest.main()
