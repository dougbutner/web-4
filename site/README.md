# Global Debt Reset website

A static page with no build step. To run it: `python3 -m http.server -d site`, then open http://localhost:8000.

**Publish:** in the repository's Settings, under Pages, set Source to "GitHub Actions". Each push to `master` that changes the site publishes it, and it republishes daily with the latest US debt figure and Congress list.

**Open the petition:** until this is done the page runs in preview mode, says so, and sends nothing.

1. Create a Supabase project and run `backend/supabase.sql` in its SQL editor.
2. Put the project URL and the public anon key in `js/config.js`. Never use the service key.

**Check officials:** a signature from an official earns no bonus until you confirm the person and set `verified` to true on their row in the `signatures` table.

**Known limits:** email addresses aren't confirmed and there is no bot check, so add both before promoting the petition widely. "I sent it" is taken on trust.

**Update figures:** country debt is in `js/countries.js`. The world total is in `index.html` and `js/main.js`. Points are in `js/config.js` and `backend/supabase.sql`, which must match.
