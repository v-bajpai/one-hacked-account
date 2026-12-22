"""Work out how far a hacker gets from one stolen account."""

import json
from pathlib import Path

COMPANY = Path(__file__).parent / "docs" / "company.json"


def load(path=COMPANY):
    return json.loads(Path(path).read_text())


def spread(company, start, removed=()):
    """Follow the access from one account, a step at a time.

    An account opens every system it has access to. Admin access to some
    systems also hands over other accounts, such as by resetting passwords.
    Returns the steps as (from, to) pairs, in the order they'd be reached.
    """
    systems = {s["id"]: s for s in company["systems"]}
    seen, queue, steps = {start}, [start], []
    while queue:
        account = queue.pop(0)
        for grant in company["grants"]:
            if grant["who"] != account or grant["id"] in removed:
                continue
            system = grant["system"]
            if system not in seen:
                seen.add(system)
                steps.append((account, system))
            if grant["level"] != "admin":
                continue
            for other in systems[system].get("opens", []):
                if other not in seen:
                    seen.add(other)
                    queue.append(other)
                    steps.append((system, other))
    return steps


def damage(company, start, removed=()):
    """Records and extra accounts exposed if this account is stolen."""
    reached = {to for _, to in spread(company, start, removed)}
    records = sum(s["records"] for s in company["systems"] if s["id"] in reached)
    accounts = sum(a["id"] in reached for a in company["accounts"])
    return records, accounts


def average_exposure(company, removed=()):
    """Share of all records exposed, averaged over every possible account."""
    total = sum(s["records"] for s in company["systems"])
    accounts = company["accounts"]
    return sum(damage(company, a["id"], removed)[0] for a in accounts) / total / len(accounts)


def unneeded(company):
    return [g["id"] for g in company["grants"] if not g["needed"]]


def main():
    company = load()
    extra = unneeded(company)
    print(f"{'If this account is stolen':<28}{'records now':>12}{'after review':>14}")
    for a in company["accounts"]:
        before, after = damage(company, a["id"])[0], damage(company, a["id"], extra)[0]
        print(f"{a['name']:<28}{before:>12,}{after:>14,}")
    print(f"\nAverage share of records exposed: {average_exposure(company):.0%} now, "
          f"{average_exposure(company, extra):.0%} after removing {len(extra)} unneeded permissions")


if __name__ == "__main__":
    main()
