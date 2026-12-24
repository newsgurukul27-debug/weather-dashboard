# Weather

A static weather-themed search page built with HTML, CSS and JavaScript. Search uses YouTube Data API v3. The corner viewer uses the official YouTube IFrame Player API for material you confirm is public domain, including both the work and the recording. Results include protected recordings, so check the source before confirming. For other items, use the source link or add local files you have permission to play. YouTube controls, branding and titles appear inside its own player.

## Vercel deployment

The [live dashboard](https://weather-dashboard-seven-sandy.vercel.app/) deploys from the `main` branch of [weather-dashboard](https://github.com/newsgurukul27-debug/weather-dashboard). In Vercel, open **Settings → Build and Deployment**. Keep Root Directory at the repository root, select **Other** as the framework, leave Build Command empty and use `my-notes` as Output Directory. The repository's `vercel.json` sets the static output. Keep `index.html`, `style.css`, `app.js`, the font and images together in that directory.

For the live dashboard, add `https://weather-dashboard-seven-sandy.vercel.app/*` to your API key's allowed websites. Enter the key in **Settings** in the browser where you want to search.

## Run on a Mac mini

1. Download the ZIP and double-click it in Finder. Open the extracted folder containing index.html.
2. Press Command + Space, type Terminal and press Return.
3. Type `cd ` including the space. Drag the extracted folder from Finder into Terminal. Press Return.
4. Type `python3 -m http.server 8080 --bind 127.0.0.1` and press Return. If Python is missing, install the macOS package from https://www.python.org/downloads/macos/ and reopen Terminal.
5. Open http://127.0.0.1:8080/ in Safari or Chrome. Leave Terminal running. Press Control + C in Terminal when done.

Opening index.html directly can prevent API restrictions and embedded previews from working. No packages or build step are needed.

## Get a search key

1. Go to https://console.cloud.google.com/ and sign in. Click the project selector at the top, then **New project**. Name it Weather and click **Create**. Select that project.
2. Open **APIs & Services → Library**. Search for **YouTube Data API v3**, select it and click **Enable**.
3. Go to **APIs & Services → Credentials → Create credentials → API key**. Copy the key. Open its settings.
4. Under **Application restrictions**, choose **Websites**. Add `http://127.0.0.1:8080/*`. For deployment, also add your exact site origin followed by `/*`, for example `https://YOURNAME.github.io/*` or `https://YOUR-SITE.netlify.app/*`. Use a dedicated origin when possible because every page on that origin shares storage. Avoid broad wildcard domains.
5. Under **API restrictions**, choose **Restrict key**, select **YouTube Data API v3**, then **Save**. Allow several minutes for changes to take effect.
6. Type a query in **Search city** and press Return. Paste the key into the first-search dialog and click **Save and search**. Use **Settings** to replace or remove it later.

The browser stores the key in localStorage and sends it to Google in the X-Goog-Api-Key header. A browser key is visible to people with access to that browser and scripts on the same origin. Never put it in source files or commit it. Each visitor supplies their own restricted key. Queries go to Google when submitted. Opening a remote preview loads YouTube's player.

## Dashboard controls

- Open-Meteo supplies the weather without a key. Allow browser location access or start in Bengaluru. Choose **Change location** to look up a city or return to your current location. A city you choose is remembered in this browser. Current conditions, hourly temperatures and the seven-day outlook refresh every 15 minutes. Times use the selected location’s time zone. Switch between °C and °F or use the moon or sun button to change the theme.
- Press **/** or click **Search city** and submit a query. Search uses YouTube category 10, with embedding enabled. **More locations** shows the next six results when available. The last page can contain fewer rows. **First locations** returns to the first page.
- Click a result to review its source. Once you confirm public-domain status for both the work and recording, it can open in the corner card. Confirmations persist on this browser.
- Select the bookmark beside a result to add it to a collection under **Saved cities**. Use **+** beside Saved cities to create one. Open a collection and choose **Add all to Upcoming** to queue the saved items.
- Select **+** beside a result to add it to **Upcoming**. Select its first queued item to start. The next item opens automatically when the current one ends. Browser autoplay rules may require a click. Embedding can also depend on region, age or uploader settings.
- Select **+** beside Upcoming to add local files. These files stay on your device. Select them again after a refresh. Saved cities, remote queue entries, units and theme persist in this browser. Clearing site data removes them.
- Press **Esc** to pause and display a seven-day forecast. Press **Esc** again or click **Back to locations** to return. Resume manually. Click the page outside the embedded frame first if the player has keyboard focus. The browser may handle Esc itself in full screen.

## GitHub Pages

1. Sign in to GitHub. Click **New repository**, name it weather, choose **Public**, then **Create repository**.
2. Choose **uploading an existing file** or **Add file → Upload files**. Drag the contents of the extracted folder into the upload area so index.html is at the repository root. Click **Commit changes**.
3. Open **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**, select **main** and **/(root)**, then **Save**.
4. When the deployment finishes, click **Visit site**. Add the site's origin to your key restrictions and enter your key in the deployed site.

## Netlify

1. Sign in at https://app.netlify.com/drop and drag the extracted folder containing index.html onto the page.
2. Open the assigned site URL. Add its origin to your key restrictions, then use **Search city** there. If you rename the site, update the allowed origin.

## Troubleshooting

- **Invalid API key** — copy the complete key again and replace it in Settings.
- **Access denied** — check the enabled API, exact allowed website and port. Some privacy tools suppress the referrer required by the API or player.
- **Search quota used up** — check **Google Cloud → APIs & Services → YouTube Data API v3 → Quotas**. Wait for the applicable quota reset.
- **No results** — try fewer words. Only embeddable videos within the requested category appear.

DM Sans is bundled under the included SIL Open Font License.

Photos from Unsplash are included locally.

- [Day](https://images.unsplash.com/photo-1506905925346-21bda4d32df4)
- [Night](https://images.unsplash.com/photo-1519681393784-d120267933ba)
- [London](https://images.unsplash.com/photo-1513635269975-59663e0ac1ad)
- [Kyoto](https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e)
- [Paris](https://images.unsplash.com/photo-1502602898657-3e91760cbb34)
