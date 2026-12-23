"""Refresh the two data files that go stale: US debt (daily) and members of Congress.

Each source is independent. If one is down, its last committed file is kept and the deploy goes on.
Usage: python scripts/refresh_data.py   (needs PyYAML)
"""
import json
import urllib.request
from datetime import date
from pathlib import Path

import yaml

DATA = Path(__file__).resolve().parent.parent / "site" / "data"
CONGRESS = "https://raw.githubusercontent.com/unitedstates/congress-legislators/main/legislators-current.yaml"
TREASURY = ("https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/debt_to_penny"
            "?fields=record_date,tot_pub_debt_out_amt&sort=-record_date&page%5Bsize%5D=250")


def get(url):
    with urllib.request.urlopen(url, timeout=60) as response:
        return response.read()


def congress():
    members = []
    for person in yaml.load(get(CONGRESS), Loader=getattr(yaml, "CSafeLoader", yaml.SafeLoader)):
        term = person["terms"][-1]
        members.append({
            "name": person["name"].get("official_full") or f"{person['name']['first']} {person['name']['last']}",
            "last": person["name"]["last"],
            "state": term["state"],
            "district": term.get("district") if term["type"] == "rep" else None,
            "form": term.get("contact_form") or term.get("url") or "",
            "phone": term.get("phone", ""),
        })
    if len(members) < 400:
        raise ValueError(f"only {len(members)} members found")
    return members


def us_debt():
    rows = json.loads(get(TREASURY))["data"]
    new, old = rows[0], rows[-1]
    total, before = float(new["tot_pub_debt_out_amt"]), float(old["tot_pub_debt_out_amt"])
    days = (date.fromisoformat(new["record_date"]) - date.fromisoformat(old["record_date"])).days
    return {"date": new["record_date"], "total": round(total), "perSecond": round((total - before) / days / 86400)}


for name, load in {"congress.json": congress, "us-debt.json": us_debt}.items():
    try:
        (DATA / name).write_text(json.dumps(load(), ensure_ascii=False, separators=(",", ":")) + "\n")
        print("updated", name)
    except Exception as error:  # keep the committed copy
        print(f"kept the existing {name}: {error}")
