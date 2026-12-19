# Side hustle builder

A free website where anyone fills in one sentence: "I have [money], [hours] hours a day. Build me a [target]/month side business from this." They get a plan back, with what to sell, the prices, the sums, a first week and a straight answer on timing.

- **Any country.** Visitors pick their currency, and plans use local prices.
- **No account needed.** Visitors don't sign in to anything.
- **Personal log.** Each visitor's plans are saved in their own browser, and the next plan builds on them.
- **Help box.** A chat in the corner answers questions about the site and the plan.
- **Cheap to run.** Cloudflare Pages hosts it for free. Claude Haiku costs about 0.1p a plan, Gemini's free tier is the backup, and the built-in library is the last resort.

## Go live (about 15 minutes, no installs)

The site tries **Claude Haiku** first, then **Gemini** (free) if Claude fails or the credit runs out, then a **built-in library** of plans. It never breaks, even with no AI keys at all.

1. **Claude key.** Go to https://platform.claude.com, then **Billing**: add credit and set a monthly spend limit. Then go to **API keys**, choose **Create key** and copy it.
2. **Gemini key (free backup).** Go to https://aistudio.google.com, choose **Get API key**, then **Create API key**, and copy it.
3. **Cloudflare.** Go to https://dash.cloudflare.com and choose **Workers & Pages**, then **Create**, then **Pages**, then **Connect to Git**, and pick this repository. Framework preset: **None**. Build command: leave empty. Build output directory: `/`. Then **Save and Deploy**.
4. **Add the keys.** In the project, go to **Settings**, then **Variables and secrets**, then **Add**. Add both as type **Secret**:
   - `ANTHROPIC_API_KEY` with your Claude key
   - `GEMINI_API_KEY` with your Gemini key
5. **Deploy.** Go to **Deployments** and choose **Retry deployment**. The site is live at `https://<project-name>.pages.dev`.

Optional settings: `CLAUDE_MODEL` (default `claude-haiku-5-5`) and `GEMINI_MODEL` (default `gemini-flash-latest`).

## Files

- `index.html` is the whole page: the cheque form, the plan, the log and the help box.
- `functions/api/plan.js` holds the key prompt that builds the plan.
- `functions/api/help.js` runs the help box.
- `functions/api/_ai.js` calls Claude, then Gemini.
- `functions/api/_library.js` holds the built-in backup plans.

## Limits to know

- **Busy times.** If both AIs are busy or out of credit, visitors get a library plan with a note to try again later.
- **Privacy.** When the Gemini backup is used, Google may use what visitors type to improve its products. The page warns people not to enter private details.
- **Log storage.** The log lives in each visitor's browser, so clearing browser data deletes it.

## Paid "Build it for me" kit (Stripe)

- Price: £19.99 by default. Set `PRICE_PENCE` in Cloudflare to change it.
- Sales: set `SALE_PERCENT` (for example `50`) and `SALE_LABEL` (for example `Christmas sale`). Delete them to end the sale. You can also create promotion codes in the Stripe dashboard.
- Switch it on: add the `STRIPE_SECRET_KEY` secret in Cloudflare. Use `sk_test_...` for testing and `sk_live_...` to sell for real. Until a key is added, the site shows "coming soon".
- Each paid order can make its kit once. The kit is saved in the buyer's browser log.
- A buyer's opt-in to promotional emails is saved on their Stripe payment as `marketing_opt_in`.

Pages: `terms.html`, `privacy.html`, `contact.html`, `support.html` (the AI support agent), and `build.html` (shows the paid kit).
