# Petition backend

Signatures are saved in a private Google Sheet. `Code.gs` is a script attached to that Sheet: the website sends it a signature, it checks who the person is, and it writes the row. Visitors never get access to the Sheet.

## Set it up

You need the Sheet with its five tabs (Overview, Signatures, Letters, Plan emails, Settings) and their column headings.

1. Open the Sheet, then **Extensions > Apps Script**. Delete what's in the editor, paste in all of [`Code.gs`](Code.gs), and save.
2. **Deploy > New deployment**. Click the gear and choose **Web app**. Set "Execute as" to **Me** and "Who has access" to **Anyone**, then **Deploy**.
3. Google asks you to authorize it. Because you wrote the app yourself, it warns that it isn't verified: choose **Advanced**, then **Go to (project name)**, then **Allow**. The script can use only this Sheet, send email as you, and connect to Google to check sign-ins.
4. Copy the web app address, which ends in `/exec`, into `backendUrl` in `site/js/config.js`.
5. Turn on at least one way to confirm a signature in the Sheet's Settings tab, below.

"Anyone" means anyone can use the website's sign-up. It doesn't share the Sheet.

**Google sign-in (recommended).** In [Google Cloud](https://console.cloud.google.com/auth/clients), create a project, fill in the app name and support email, and under **Audience** choose External and publish the app. Then create a client of type **Web application** with `https://jubilee.tetra.earth` and `https://dougbutner.github.io` as authorized JavaScript origins. Paste the client ID into the Settings tab.

**Email codes.** Tick the box in the Settings tab. Codes are sent from the Google account that owns the script, so people see that address, and a gmail.com account can send about 100 a day.

## Change the script later

Paste the new code, then **Deploy > Manage deployments**, the pencil, **Version: New version**, **Deploy**. This keeps the same address. A new deployment would change it.

## Run the petition

- **Officials:** someone who says they're an official counts as a citizen until you tick "Checked official" on their row. Contact them through an address on their government's own website first, never one they give you. The page then lists them, their nation's level updates, and whoever referred them gets the bonus. Edits in the Sheet show on the page within two minutes.
- **Remove a signature:** delete its row.
- **Plan for 2028:** everyone who asks for it is in the Plan emails tab. Nothing is sent automatically, and the addresses aren't confirmed, so send it through an email service that handles unsubscribes. The page promises people can unsubscribe.
- **Don't rename** the tabs or column headings. You can move columns and add your own.
- **Changed the petition wording?** Change `STATEMENT` at the top of the script too.

## Limits

Google allows a script [30 requests at the same moment](https://developers.google.com/apps-script/guides/services/quotas), and signatures are saved one at a time, so a very large burst of visitors would see "try again in a minute". If the petition grows to tens of thousands of signatures, move it to a database.
