"""Keep the site's data current: US debt, members of Congress, national leaders and populations.

Each source is independent. If one is down, its committed file is kept and the publish goes on.

    python scripts/refresh_data.py           update every file (needs PyYAML and pycountry)
    python scripts/refresh_data.py --check   only report what is out of date; exit code 1 if anything is
"""
import csv
import io
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, timedelta
from pathlib import Path

import pycountry
import yaml

DATA = Path(__file__).resolve().parent.parent / "site" / "data"
CONGRESS = "https://raw.githubusercontent.com/unitedstates/congress-legislators/main/legislators-current.yaml"
TREASURY = ("https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/debt_to_penny"
            "?fields=record_date,tot_pub_debt_out_amt&sort=-record_date&page%5Bsize%5D=250")
POPULATION = "https://raw.githubusercontent.com/datasets/population/main/data/population.csv"
WIKIDATA = "https://query.wikidata.org/sparql?query="


def get(url, tries=3):
    request = urllib.request.Request(url, headers={"User-Agent": "global-debt-reset-refresh/1.0", "Accept": "application/json, */*"})
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(request, timeout=70) as response:
                return response.read()
        except urllib.error.HTTPError as error:
            if error.code not in (429, 500, 502, 503) or attempt == tries - 1:
                raise
            time.sleep(65)  # Wikidata asks busy clients to slow to one request a minute


def congress(_old):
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


def us_debt(_old):
    rows = json.loads(get(TREASURY))["data"]
    new, old = rows[0], rows[-1]
    total, before = float(new["tot_pub_debt_out_amt"]), float(old["tot_pub_debt_out_amt"])
    days = (date.fromisoformat(new["record_date"]) - date.fromisoformat(old["record_date"])).days
    return {"date": new["record_date"], "total": round(total), "perSecond": round((total - before) / days / 86400)}


def population(_old):
    latest = {}
    for row in csv.DictReader(io.StringIO(get(POPULATION).decode())):  # years are in order, so the last one wins
        latest[row["Country Code"]] = int(float(row["Value"]))
    people = {c.alpha_2: latest[c.alpha_3] for c in pycountry.countries if c.alpha_3 in latest}
    if "XKX" in latest:
        people["XK"] = latest["XKX"]
    if len(people) < 200:
        raise ValueError(f"only {len(people)} countries found")
    return dict(sorted(people.items()))


# ---- National leaders, from Wikidata

LEADERS = """SELECT ?iso ?kind ?p ?pLabel ?oLabel ?start ?site ?mail WHERE {
  VALUES ?iso { %s } ?c wdt:P297 ?iso.
  { BIND("gov" AS ?kind) ?c p:P6 ?s. ?s a wikibase:BestRank; ps:P6 ?p. OPTIONAL { ?c wdt:P1313 ?o } }
  UNION
  { BIND("state" AS ?kind) ?c p:P35 ?s. ?s a wikibase:BestRank; ps:P35 ?p. OPTIONAL { ?c wdt:P1906 ?o } }
  FILTER NOT EXISTS { ?s pq:P582 ?ended } OPTIONAL { ?s pq:P580 ?start }
  OPTIONAL { ?o wdt:P856 ?site } OPTIONAL { ?o wdt:P968 ?mail }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en,mul". } }"""
# Anyone can edit Wikidata, so a link or address is only published if it is on a government domain.
GOVERNMENT = re.compile(r"(^|[.@])((gov|gob|gouv|gub|go|govt|gc|gv|admin)\.[a-z]{2}|gov|(elysee|info\.gouv)\.fr|(governo|quirinale)\.it"
                        r"|(bundeskanzler|bundespraesident)\.de|(presidency|primeminister)\.gr|(regeringen)\.se|regjeringen\.no|premier\.be"
                        r"|president\.ie|presidenc(y|ia)\.(eg|pt)|prezydent\.pl|kremlin\.ru|presidenri\.go\.id|government\.nl)$")
MONARCH = re.compile(r"monarch|king|queen|emperor|sultan|agong|governor-general", re.I)


def official(link):
    host = link.split("@")[-1] if "@" in link else urllib.parse.urlsplit(link).hostname or ""
    return bool(GOVERNMENT.search(host.lower()))


def leaders(old):
    """Update who holds each office. A holder is replaced only by someone who took office later, because
    Wikidata sometimes keeps a former leader, and only if the change is recent, because an older one we
    missed is more likely a bad edit. Everything else is listed for a person to check. Finance ministers have no reliable open source, so their
    names are left alone and listed as due for a check by hand once they are 60 days old."""
    codes = " ".join(f'"{code}"' for code in old["nations"])
    rows = json.loads(get(WIKIDATA + urllib.parse.quote(LEADERS % codes)))["results"]["bindings"]
    if len(rows) < 80:
        raise ValueError(f"only {len(rows)} leaders found")
    found = {}
    for row in rows:
        row = {key: cell["value"] for key, cell in row.items()}
        person = found.setdefault((row["iso"], row["kind"]), {}).setdefault(row["p"].rsplit("/", 1)[-1], {
            "name": row["pLabel"], "office": row.get("oLabel", ""), "since": row.get("start", "")[:10], "sites": set(), "mails": set()})
        if row.get("site") and official(row["site"]):
            person["sites"].add(row["site"])
        mail = row.get("mail", "").removeprefix("mailto:")
        if mail and official(mail):
            person["mails"].add(mail)

    new = json.loads(json.dumps(old))
    for code, people in new["nations"].items():
        for entry in people:
            if entry["kind"] == "finance" or entry.get("until"):  # "until" marks a term with a fixed end
                if (date.today() - date.fromisoformat(entry["checked"])).days > 60 or entry.get("until", "9") < date.today().isoformat():
                    print(f"  check by hand: {code} {entry['title']} {entry['name']}, last checked {entry['checked']}")
                continue
            holders = found.get((code, entry["kind"]), {})
            if len(holders) != 1:
                print(f"  check by hand: {code} {entry['title']} has {len(holders)} holders on Wikidata")
                continue
            (key, holder), = holders.items()
            same = key == entry.get("id") or holder["name"] == entry["name"]
            recent = (date.fromisoformat(entry["checked"]) - timedelta(days=45)).isoformat()
            later = entry.get("since") and holder["since"] > max(entry["since"], recent)
            if not same and (not later or MONARCH.search(holder["office"]) or re.fullmatch(r"Q\d+", holder["name"])
                             or holder["since"] > date.today().isoformat()):
                if entry.get("since", "") <= holder["since"] or not holder["since"]:  # quiet when Wikidata is simply behind
                    print(f"  check by hand: {code} {entry['title']} is {entry['name']} here, {holder['name']} on Wikidata")
                continue
            if not same:
                print(f"  {code} {entry['title']}: {entry['name']} -> {holder['name']} (since {holder['since']})")
                entry["name"] = holder["name"]
                entry.pop("email", None)
            entry["id"] = key
            entry["checked"] = date.today().isoformat()
            if holder["since"]:
                entry["since"] = holder["since"]
            if holder["sites"] and not entry.get("site"):  # contact pages added by hand are kept
                entry["site"] = min(holder["sites"], key=lambda s: ("/en" not in s, len(s), s))
            if holder["mails"] and not entry.get("email"):
                entry["email"] = min(holder["mails"])
    new["updated"] = date.today().isoformat()
    return new


def strip_dates(value):
    if isinstance(value, dict):
        return {k: strip_dates(v) for k, v in value.items() if k not in ("updated", "checked")}
    return [strip_dates(v) for v in value] if isinstance(value, list) else value


def main():
    check, stale = "--check" in sys.argv, False
    for name, load in {"congress.json": congress, "us-debt.json": us_debt, "population.json": population, "officials.json": leaders}.items():
        path = DATA / name
        old = json.loads(path.read_text())
        try:
            new = load(old)
        except Exception as error:  # keep the committed copy
            print(f"kept the existing {name}: {error}")
            continue
        changed = strip_dates(new) != strip_dates(old)
        stale |= changed
        print(f"{name}: {('out of date' if check else 'updated') if changed else 'current'}")
        if not check:
            indent = 1 if name == "officials.json" else None
            path.write_text(json.dumps(new, ensure_ascii=False, indent=indent, separators=None if indent else (",", ":")) + "\n")
    if check and stale:
        sys.exit(1)


if __name__ == "__main__":
    main()
