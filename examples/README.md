# Web Scraping API, Google, Amazon and Allegro workflows for n8n

Start each workflow manually. Each run sends one request with the example settings. None of the five files includes a key, a schedule or pinned customer data.

| Task | Import from URL | Output |
| --- | --- | --- |
| Check whether a ranking page appears in an AI Overview | [Google Search JSON](https://raw.githubusercontent.com/Scrapeit-io/n8n-nodes-scrapeit/main/examples/google-citations.json) | `google-search.json` with the original ranking and citation lists |
| Record a listing for a price comparison | [Amazon product snapshot](https://raw.githubusercontent.com/Scrapeit-io/n8n-nodes-scrapeit/main/examples/amazon-price.json) | `amazon-price.json` with one dated product record |

## Prepare Markdown for a knowledge base

[Import the Markdown reader](https://raw.githubusercontent.com/Scrapeit-io/n8n-nodes-scrapeit/main/examples/markdown-reader.json). Select your ScrapeIt credential in **Read page as Markdown** and enter up to ten public HTTPS URLs in **Choose pages**, one per line. A standard fetch costs 4 credits per unique URL. Repeated links and fragments are removed before fetching.

Check `index.json` for failed URLs, duplicate pages and the source of each section. Download `reader.md` if any pages passed. Review the text before adding it to your index.

## Check a page before storing text

[Import the page check](https://raw.githubusercontent.com/Scrapeit-io/n8n-nodes-scrapeit/main/examples/web-page-check.json) into n8n. In **Fetch example.com**, choose a Header Auth credential with header name `x-api-key` and your ScrapeIt key with the `scrape:web` scope. Run manually and download `page-check.json`. One standard request costs 4 credits.

A 404 from the target can still cost credits. The workflow keeps the status and charge but sets `usable` to false and leaves the preview empty. A 2xx target response with nonempty text passes this basic check. Inspect the first 300 characters before importing a new source.

[Compare rendering costs](https://www.scrapeit.io/web-scraping-api?utm_source=github&utm_medium=referral&utm_campaign=web_scraping_api&utm_content=n8n_page_check)

## Allegro offers by EAN

[Import the Allegro workflow](https://raw.githubusercontent.com/Scrapeit-io/n8n-nodes-scrapeit/main/examples/allegro-offers.json) into a new workflow. It uses n8n's built-in HTTP Request and Code nodes. Select a Header Auth credential with header name `x-api-key` and your ScrapeIt key as its value. Use the `scrape:web` scope. The credential stays in n8n.

Replace `makita ddf484` in Product settings with a barcode as text to keep leading zeros. Execute once for 40 base credits. Download `allegro-offers.json` from the last node. Check each offer ID against the exact product and pack size before using it.

An item at PLN 90 plus PLN 15 delivery ranks behind an item at PLN 99 with free delivery. The workflow keeps the five lowest known PLN totals from this page, one per offer ID. It skips missing delivery totals, so an empty array can still mean the search returned products.

[Allegro request fields](https://docs.scrapeit.io/products/allegro-scraper?utm_source=github&utm_medium=referral&utm_campaign=api_examples&utm_content=n8n_allegro) · [Try the listing in Playground](https://app.scrapeit.io/app/playground/allegro_listing?example=first)

## First run for Google and Amazon

1. Install the [verified ScrapeIt node](https://n8n.io/integrations/scrapeit/) on n8n Cloud or self-hosted n8n. An owner or admin can install it.
2. In a new workflow, use **Import from URL** with a link above, or download the JSON and choose **Import from File**. See [n8n's import guide](https://docs.n8n.io/workflows/export-import/).
3. [Create a ScrapeIt key](https://app.scrapeit.io/app/settings/api-keys) with `scrape:web` and `usage:read`. Create a **ScrapeIt API** credential in n8n and select it inside the ScrapeIt node. Keep the key out of workflow fields and shared JSON.
4. Review the inputs, [check the credit rate](https://www.scrapeit.io/web-scraping-api-pricing#request-rates) and run once. Download the file from the last node's **Binary** output.

## Google Search and AI Overview citations

![Google ranking and AI Overview citation workflow](google-citations.png)

Set the keyword, country, language and target URL in **Search settings**. Replace the sample URL with a page you want to check. The example runs a US English search for `coffee grinder` on page 1. Link resolution is enabled. The base cost is 30 credits.

Read `organic_rank` and `citation_status` together. A page at position 4 can also be `cited`. If a link is missing and none of the known URLs match, the status is `unresolved`. An absent overview returns `no_overview`. A summary with no references returns `no_references`. Only a complete list without a match gives `not_cited`. This comparison ignores URL fragments and keeps the query string and trailing slash.

The ScrapeIt node returns the API's inner `data` object. **Wrap search response** restores the outer field so the [browser citation checker](https://www.scrapeit.io/tools/ai-overview-citations.html?utm_source=github&utm_medium=referral&utm_campaign=api_launch&utm_content=n8n_citations) can read the file. Enter a target page URL in the checker, then choose **Open JSON files**. You can compare several searches together.

Check `overview_present` first. If it is true, compare `resolved_references` with `references_total`. For example, 3 links out of 5 references leave 2 sources that you cannot match to a page by URL. Compare the same market, language and page number across runs. For a free test without a live call, use the checker's fictional sample.

[Google SERP response fields](https://docs.scrapeit.io/products/google-serp-api) · [Citation rate walkthrough](https://dev.to/scrapeit/how-to-check-google-ai-overview-citations-separately-from-organic-rankings-20ee)

## Amazon price and availability

![Amazon price and currency workflow](amazon-price.png)

Set the ASIN, marketplace, target currency and maximum price in **Product settings**. The example uses `B004YAVF8I` on `amazon.com` with a ceiling of 15 USD. A product lookup costs 15 credits before extras.

Read `price_check` alongside availability. A USD offer at $15 qualifies as `within_limit`. At $15.01 it returns `above_limit`. A missing price gives `missing_price`. A missing or different currency gives `check_currency`. The workflow does no currency conversion. A zero or negative ceiling returns `invalid_limit`.

With a 15 USD limit and a 14.25 USD offer, `budget_balance` is `0.75`. A negative amount shows how far the offer exceeds the limit. The record includes the returned ASIN, marketplace, URL, title, price, currency, availability and UTC capture time. Missing prices stay null. Before comparing two runs, check that the ASIN, marketplace, variant and currency match. Shipping and discounts can change the total at checkout.

[Amazon product fields](https://docs.scrapeit.io/products/amazon-scraper) · [More examples for Markdown, rankings and Maps](https://docs.scrapeit.io/products/integrations#workflow-templates)
