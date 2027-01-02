# Global Debt Reset website

A static page with no build step. To run it: `python3 -m http.server -d site`, then open http://localhost:8000.

**Publish:** in the repository's Settings, under Pages, set Source to "GitHub Actions". Each push to `master` that changes the site publishes it. It also republishes daily with fresh data.

## The petition

If `backendUrl` in `js/config.js` is empty, the page runs in preview mode, says so, and sends nothing. Signatures are saved in a private Google Sheet. [`backend/README.md`](../backend/README.md) has the setup steps, and how to check officials and remove signatures.

## What counts as a signature

One confirmed Google account or email address, a full name, a postal code, a country, a signed statement that these are true, the date, and the version of the wording signed.

## Donors and sponsors

The names at the bottom of the page come from `js/donors.js`. The amounts are in `index.html` and the sponsor packages in `js/support.js`. The support pop-up takes no payments yet: every choice ends at a page that says so.

## Keep the data current

`python scripts/refresh_data.py` updates everything below, and the daily publish runs it. Add `--check` to see what is out of date without changing anything.

| File | What it holds |
|---|---|
| `data/us-debt.json` | US debt, from the Treasury |
| `data/congress.json` | Members of the US Congress and their contact pages |
| `data/officials.json` | Heads of state and government, from Wikidata, and finance ministers, by hand |
| `data/population.json` | Populations, used for the signature targets |
| `data/trade.json` | The tariffs, bans and embargoes under "Specific examples", by hand |

The script replaces a head of state or government only when Wikidata shows someone who recently took office. It prints `check by hand` for anything it isn't sure about, and those lines appear in the publish log. Finance ministers have no reliable open source, so check them by hand every couple of months.

The script doesn't touch `data/trade.json`. Trade rules can change within days, so check each measure against its sources every couple of weeks, then set `checked` to that day, which the page shows. The interest figures there are each nation's [holdings of US debt](https://ticdata.treasury.gov/resource-center/data-chart-center/tic/Documents/slt_table5.html) times the average rate on Treasury debt.

Country debt is in `js/countries.js` and the world total is in `index.html` and `js/main.js`; update those by hand. Points are in `js/config.js` and `backend/Code.gs`, which must match, and so must the level rules.

## Art and motion

`art/fractals/` holds 1200px copies of Douglas's fractals, shown at 20% opacity on a few colorful sections: the opening, War, the reset and the closing question. Keep it to a few, and never put them on two sections in a row. Their black or white backgrounds are made transparent so the section's own color shows through. Change the strength for the whole site in the `.tex` rule in `css/motion.css`.

`art/` holds round crops of four of Douglas's Illustrator patterns, tinted to match each section. `css/motion.css` places and animates them using the page's scroll position, with no library. With reduced motion turned on, or in a browser without scroll-driven animation, the page shows the finished state.
