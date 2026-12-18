# Side hustle builder

A free website where anyone fills in one sentence: "I have [money], [hours] hours a day. Build me a [target]/month side business from this." They get a plan back, with what to sell, the prices, the sums, a first week and a straight answer on timing.

- **Any country.** Visitors pick their currency, and plans use local prices.
- **No account needed.** Visitors don't sign in to anything.
- **Personal log.** Each visitor's plans are saved in their own browser, and the next plan builds on them.
- **Help box.** A chat in the corner answers questions about the site and the plan.
- **Free to run.** Cloudflare Pages hosts it, and Google Gemini's free tier writes the plans.

## Go live (about 10 minutes, no installs)

1. **Get a Gemini key.** Go to https://aistudio.google.com, sign in with Google, open **Get API key**, choose **Create API key** and copy it. Keep it private and never paste it into chats.
2. **Connect to Cloudflare.** Sign up free at https://dash.cloudflare.com. Then open **Workers & Pages**, choose **Create**, then **Pages**, then **Connect to Git**. Pick this repository.
   - Framework preset: **None**
   - Build command: leave empty
   - Build output directory: `/`
3. **Add the key.** Before or after the first deploy, go to **Settings**, then **Variables and secrets**, then **Add**:
   - Type: **Secret**, Name: `GEMINI_API_KEY`, Value: your key
   - Optional: `GEMINI_MODEL`, for a different model ID copied from AI Studio. The default is `gemini-flash-latest`.
4. **Deploy.** Choose **Deployments**, then **Retry deployment**. The site is now at `https://<project-name>.pages.dev`.

## Files

- `index.html` is the whole page: the cheque form, the plan, the log and the help box.
- `functions/api/plan.js` holds the key prompt that builds the plan.
- `functions/api/help.js` runs the help box.
- `functions/api/_gemini.js` handles calling Gemini.

## Limits to know

- **Busy times.** The Gemini free tier allows only a few requests a minute. When it's busy, visitors are asked to try again in a minute.
- **Privacy.** On the free tier, Google may use what visitors type to improve its products. The page warns people not to enter private details.
- **Log storage.** The log lives in each visitor's browser, so clearing browser data deletes it.
