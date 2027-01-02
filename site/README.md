# Global Debt Reset website

A static page with no build step. To run it: `python3 -m http.server -d site`, then open http://localhost:8000.

**Publish:** in the repository's Settings, under Pages, set Source to "GitHub Actions". Each push to `master` that changes the site publishes it. It also republishes daily with fresh data.

**Cloudflare:** the same workflow publishes to https://jubilee.tetra.earth, using `wrangler.jsonc`. It needs two repository secrets under Settings > Secrets and variables > Actions: `CLOUDFLARE_ACCOUNT_ID`, and `CLOUDFLARE_API_TOKEN` made from the "Edit Cloudflare Workers" template. Without them it skips Cloudflare and leaves a warning on the run. A workflow's own commits don't start this one, so any workflow that commits to `site/` should finish with `gh workflow run pages.yml --ref master`.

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
| `data/trade.json` | The tariffs, bans and embargoes under "Specific examples"; see the daily news check |

The script replaces a head of state or government only when Wikidata shows someone who recently took office. It prints `check by hand` for anything it isn't sure about, and those lines appear in the publish log. Finance ministers have no reliable open source, so check them by hand every couple of months.

The script doesn't touch `data/trade.json`. The daily news check does, and is described below. The interest figures in it are each nation's [holdings of US debt](https://ticdata.treasury.gov/resource-center/data-chart-center/tic/Documents/slt_table5.html) times the average rate on Treasury debt.

Country debt is in `js/countries.js` and the world total is in `index.html` and `js/main.js`; update those by hand. Points are in `js/config.js` and `backend/Code.gs`, which must match, and so must the level rules.

## The daily news check

Every day, `.github/workflows/trade-news.yml` runs `scripts/check_trade.py`. It reads each example's sources and the latest trade stories from news and government feeds, then asks Gemini once whether each example is still true. If one isn't, the workflow opens a pull request with the new text, the reason and a quote from the source. Merging it publishes the change. Closing it turns the change down, and it isn't suggested again for 60 days unless something new happens.

A change is thrown out if its quote isn't on the page it cites, or if it lists a source that wasn't read. That catches invented facts, but not a misleading page, so read the quote before you merge.

It makes one call a day to `gemini-4-hydrogen`, which is [free of charge](https://ai.google.dev/gemini-api/docs/pricing) on Gemini's free tier. Google may use what's sent on the free tier to improve its products. Only public news and the examples are sent.

To turn it on:

1. Create a key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey), in a Google project that has no billing account. Google charges for the same calls in a project that has one.
2. In the repository, open Settings > Secrets and variables > Actions, choose New repository secret, name it `GEMINI_API_KEY` and paste the key.
3. In Settings > Actions > General, under Workflow permissions, tick "Allow GitHub Actions to create and approve pull requests".
4. Under Actions > Check trade news, choose Run workflow to try it.

Until the key is added, the workflow does nothing. To stop it, disable it on that same page. To run the check on your own computer, put `GEMINI_API_KEY=` and the key in a file named `.env` at the top of the repository, which git ignores, then run `python3 scripts/check_trade.py summary.md`. The news sites it reads are listed in `FEEDS` in the script.

## Art and motion

`art/fractals/` holds 1200px copies of Douglas's fractals, shown at 20% opacity on a few colorful sections: the opening, War, the reset and the closing question. Keep it to a few, and never put them on two sections in a row. Their black or white backgrounds are made transparent so the section's own color shows through. Change the strength for the whole site in the `.tex` rule in `css/motion.css`.

"Fun" holds in place and, after two thirds of its scroll, stacks into Financial, Unifying, Network. `js/fun.js` draws it from letter outlines taken from the page's own font, so changing those words means extracting new outlines.

`art/` holds round crops of four of Douglas's Illustrator patterns, tinted to match each section. `css/motion.css` places and animates them using the page's scroll position, with no library. With reduced motion turned on, or in a browser without scroll-driven animation, the page shows the finished state.
