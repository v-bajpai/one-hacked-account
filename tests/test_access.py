import json
import shutil
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from access import average_exposure, damage, load, spread, unneeded

SMALL = {
    "systems": [
        {"id": "files", "name": "Files", "records": 10},
        {"id": "reset", "name": "Resets", "records": 1, "opens": ["b"]},
    ],
    "accounts": [{"id": "a", "name": "A"}, {"id": "b", "name": "B"}],
    "grants": [
        {"id": 0, "who": "a", "system": "reset", "level": "use", "needed": True},
        {"id": 1, "who": "a", "system": "reset", "level": "admin", "needed": False},
        {"id": 2, "who": "b", "system": "files", "level": "use", "needed": True},
    ],
}
SCRIPT = """
const { readFileSync } = await import("node:fs");
const code = readFileSync("docs/access.js").toString("base64");
const { spread } = await import("data:text/javascript;base64," + code);
const company = JSON.parse(readFileSync("docs/company.json", "utf8"));
const extra = new Set(company.grants.filter((g) => !g.needed).map((g) => g.id));
console.log(JSON.stringify(company.accounts.map((a) => [spread(company, a.id), spread(company, a.id, extra)])));
"""


class AccessTest(unittest.TestCase):
    def test_admin_access_hands_over_accounts(self):
        self.assertEqual(spread(SMALL, "a"), [("a", "reset"), ("reset", "b"), ("b", "files")])
        self.assertEqual(damage(SMALL, "a"), (11, 1))

    def test_removing_admin_stops_it(self):
        self.assertEqual(spread(SMALL, "a", {1}), [("a", "reset")])
        self.assertEqual(damage(SMALL, "a", {1}), (1, 0))

    def test_company_data_is_consistent(self):
        company = load()
        accounts = {a["id"] for a in company["accounts"]}
        systems = {s["id"] for s in company["systems"]}
        self.assertEqual([g["id"] for g in company["grants"]], list(range(len(company["grants"]))))
        for g in company["grants"]:
            self.assertIn(g["who"], accounts)
            self.assertIn(g["system"], systems)
        for s in company["systems"]:
            self.assertLessEqual(set(s.get("opens", [])), accounts)

    def test_the_review_list_shows_every_unneeded_permission(self):
        for g in load()["grants"]:
            if not g["needed"]:
                self.assertGreater(g["unused"], 60)

    def test_review_shrinks_the_damage(self):
        company = load()
        extra = unneeded(company)
        self.assertLess(average_exposure(company, extra), average_exposure(company) / 2)
        for a in company["accounts"]:
            self.assertLessEqual(damage(company, a["id"], extra), damage(company, a["id"]))

    @unittest.skipUnless(shutil.which("node"), "needs Node.js")
    def test_page_uses_the_same_rules(self):
        out = subprocess.run(["node", "--input-type=module", "-e", SCRIPT], cwd=ROOT,
                             capture_output=True, text=True, check=True, timeout=30).stdout
        company = load()
        extra = unneeded(company)
        python = [[spread(company, a["id"]), spread(company, a["id"], extra)] for a in company["accounts"]]
        self.assertEqual(json.loads(out), json.loads(json.dumps(python)))


if __name__ == "__main__":
    unittest.main()
