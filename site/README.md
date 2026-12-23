# Global Debt Reset website

A static page with no build step. To run it: `python3 -m http.server -d site`, then open http://localhost:8000.

**Publish:** in the repository's Settings, under Pages, set Source to "GitHub Actions". Each push to `master` that changes the site publishes it. It also republishes daily with fresh data.

## Open the petition

Until this is done the page runs in preview mode, says so, and sends nothing.

1. Create a [Supabase](https://supabase.com) project and run `backend/supabase.sql` in its SQL editor.
2. Under Authentication, URL Configuration, set the site URL and add the published address of this page as a redirect URL.
3. Under Authentication, Providers, turn on Google and follow its steps to create a Google sign-in client.
4. Put the project URL and the public anon key in `js/config.js`. Never use the service key.

People can now sign with Google. To add codes by email, connect an email provider under Authentication, SMTP (Supabase's own service only sends to your team). Add `{{ .Token }}` to the Magic Link and Confirm Signup templates so the email shows the code, then set `emailCodes: true`.

Before promoting the petition widely, create a Cloudflare Turnstile widget, turn on CAPTCHA protection in Supabase with its secret key, and put the site key in `turnstileSiteKey`.

## What counts as a signature

One confirmed Google account or email address, a full name, a postal code, a country, a signed statement that these are true, the date, and the version of the wording signed. If you change the petition wording, change the `statement` default in the SQL too.

## Check officials

Someone who says they're an official is counted as a citizen until you check them. Contact them through an address on their government's own website, never one they give you. Then set `verified` to true on their row in the `signatures` table. Their name, office and choice then appear on the page, their nation's level updates, and whoever referred them gets the bonus.

## Keep the data current

`python scripts/refresh_data.py` updates everything below, and the daily publish runs it. Add `--check` to see what is out of date without changing anything.

| File | What it holds |
|---|---|
| `data/us-debt.json` | US debt, from the Treasury |
| `data/congress.json` | Members of the US Congress and their contact pages |
| `data/officials.json` | Heads of state and government, from Wikidata, and finance ministers, by hand |
| `data/population.json` | Populations, used for the signature targets |

The script replaces a head of state or government only when Wikidata shows someone who recently took office. It prints `check by hand` for anything it isn't sure about, and those lines appear in the publish log. Finance ministers have no reliable open source, so check them by hand every couple of months.

Country debt is in `js/countries.js` and the world total is in `index.html` and `js/main.js`; update those by hand. Points are in `js/config.js` and `backend/supabase.sql`, which must match, and so must the level rules.
