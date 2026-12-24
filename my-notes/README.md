# Weather

The dashboard uses Open-Meteo for weather and Vercel functions for Audius and YouTube search. Audius queries go to `/api/audius`. The browser sends YouTube queries and optional page tokens to `/api/search`. The server supplies the credential and returns titles, channel names, IDs and pagination data. Successful search pages are cached for five minutes. Eligible public-domain recordings play in the official YouTube player below Locations. YouTube manages the controls and links within its frame.

## Vercel deployment

The [live dashboard](https://weather-dashboard-seven-sandy.vercel.app/) deploys from the `main` branch of [weather-dashboard](https://github.com/newsgurukul27-debug/weather-dashboard). Keep Vercel’s Root Directory at the repository root so it detects `api/search.js`. Choose **Other** as the framework, leave Build Command empty and use `my-notes` as Output Directory. The repository’s `vercel.json` sets the static output.

### Set up search once as the site owner

1. In [Google Cloud](https://console.cloud.google.com/), choose your project. Under **APIs & Services → Library**, open **YouTube Data API v3** and select **Enable**.
2. Go to **APIs & Services → Credentials → Create credentials → API key**. Create a dedicated server key. Select **API restrictions → Restrict key → YouTube Data API v3**. Website referrer restrictions prevent server requests. For Vercel with dynamic outbound addresses, choose **None** under application restrictions.
3. In [Vercel Environment Variables](https://vercel.com/reresearchcoai/weather-dashboard/settings/environment-variables), add `YOUTUBE_API_KEY`, paste the value, choose **Production**, enable **Sensitive** and save. Keep credentials out of source files, public environment variables and Git.
4. Go to **Deployments**, open the latest production deployment’s **…** menu and select **Redeploy**. A new push to main also picks up environment changes.
5. Test **Search city**. The dashboard clears keys stored by its earlier browser-only version when it loads.

## Run on a Mac mini

1. Install Node.js LTS. Download and extract the full GitHub repository.
2. Open Terminal, type `cd ` with a trailing space, drag the extracted repository folder into Terminal and press Return.
3. Run `npx vercel dev`, sign in and link the existing project. To enable local search, set `YOUTUBE_API_KEY` for the Development environment in Vercel before starting. Open the local URL shown in Terminal.
4. Press Control + C to stop the server.

## Audio sources

**Search city** starts on **YouTube** unless you saved a different choice. Select **Audius** or **YouTube** and enter a title or artist. If Audius returns no matches, the dashboard tries the same search on YouTube and labels the results. The next search still uses your selected source. **Change location** looks up weather locations and offers a shortcut to the main search when no city matches.

Search preserves your exact text, including spaces, up to 180 characters. Editing the box clears the list and cancels the previous request. The server caches each full YouTube query and page token separately. YouTube ranks embeddable videos for India across all categories. It may return related titles, and its API results can differ from your personalized feed.

Audius uses the [official API](https://docs.audius.co/docs/api) to show the title and artist. The HTML audio player supports Play, Pause, seeking, Next and Upcoming. Direct Audius playback requires a streamable, ungated track explicitly marked CC0 or public domain. The server rechecks that license before redirecting the audio element to the official stream.

For results marked **Use local file**, click the title or plus button and select a copy you have on your device. The browser pairs it with the result for this tab session. The file stays on your device. **Next** advances to the next queued item. **Esc** pauses the active player. YouTube retains its visible player below Locations.

## Dashboard controls

- Open-Meteo supplies the weather without a key. Allow browser location access or start in Bengaluru. Choose **Change location** to look up a city or return to your current location. A city you choose is remembered in this browser. Current conditions, hourly temperatures and the seven-day outlook refresh every 15 minutes. Times use the selected location’s time zone. Switch between °C and °F or use the moon or sun button to change the theme.
- Press **/** or click **Search city** and submit a query. YouTube search shows embeddable videos in YouTube's relevance order for India across all categories. **More locations** shows the next six results when available. The last page can contain fewer rows. **First locations** returns to the first page.
- Click a YouTube result to review its title and channel inside the dashboard. Once you confirm public-domain status for both the work and recording, it opens below Locations. **Close** stops playback. Confirmations persist on this browser.
- Select the bookmark beside a result to add it to a collection under **Saved cities**. Use **+** beside Saved cities to create one. Open a collection and choose **Add all to Upcoming** to queue the saved items.
- Select **+** beside a result to add it to **Upcoming**. Select its first queued item to start. The next item opens automatically when the current one ends. Browser autoplay rules may require a click. Embedding can also depend on region, age or uploader settings.
- Select **+** beside Upcoming to add local files. These files stay on your device. Select them again after a refresh. Saved cities, remote queue entries, units and theme persist in this browser. Clearing site data removes them.
- Press **Esc** to pause and display a seven-day forecast. Press **Esc** again or click **Back to locations** to return. Resume manually. Click the page outside the embedded frame first if the player has keyboard focus. The browser may handle Esc itself in full screen.

## Run the search tests

1. Open Terminal in the repository root. Use Node.js 24 and run `node --test` for the server tests. These use simulated provider responses and need no API key.
2. For the browser tests on your Mac, run `npm install --no-save --package-lock=false playwright`, then `npx playwright install chromium`. These tools are only for testing.
3. Run `node e2e/dashboard.cjs https://weather-dashboard-seven-sandy.vercel.app/`. You can replace that address with the URL from `vercel dev`. The browser checks the interface in a temporary profile with simulated weather, search and player responses. It leaves your saved cities alone.
4. To also compare real search results with the displayed list, add ` --live` to the end of that command. This makes four YouTube metadata searches and can use the site's daily quota. It does not play recordings.

## Troubleshooting

- **Server setup** — check that the server key is enabled for YouTube Data API v3 in the correct Vercel environment and redeploy after changes. Static-only hosting lacks the required function.
- **Search quota used up** — check **Google Cloud → APIs & Services → YouTube Data API v3 → Quotas**. Wait for the applicable quota reset.
- **No results** — try fewer words. Only embeddable videos available in India appear.

DM Sans is bundled under the included SIL Open Font License.

Photos from Unsplash are included locally.

- [Day](https://images.unsplash.com/photo-1506905925346-21bda4d32df4)
- [Night](https://images.unsplash.com/photo-1519681393784-d120267933ba)
- [London](https://images.unsplash.com/photo-1513635269975-59663e0ac1ad)
- [Kyoto](https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e)
- [Paris](https://images.unsplash.com/photo-1502602898657-3e91760cbb34)
