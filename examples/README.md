# Two workflows you can import into n8n

Start each workflow manually. Each run sends one request with the example settings. Neither file includes a key, a schedule or pinned customer data.

| Task | Import from URL | Output |
| --- | --- | --- |
| Check whether a ranking page appears in an AI Overview | [Google Search JSON](https://raw.githubusercontent.com/Scrapeit-io/n8n-nodes-scrapeit/main/examples/google-citations.json) | `google-search.json` with the original ranking and citation lists |
| Record a listing for a price comparison | [Amazon product snapshot](https://raw.githubusercontent.com/Scrapeit-io/n8n-nodes-scrapeit/main/examples/amazon-price.json) | `amazon-price.json` with one dated product record |

## First run

1. Install the [verified ScrapeIt node](https://n8n.io/integrations/scrapeit/) on n8n Cloud or self-hosted n8n. An owner or admin can install it.
2. In a new workflow, use **Import from URL** with a link above, or download the JSON and choose **Import from File**. See [n8n's import guide](https://docs.n8n.io/workflows/export-import/).
3. [Create a ScrapeIt key](https://app.scrapeit.io/app/settings/api-keys) with `scrape:web` and `usage:read`. Create a **ScrapeIt API** credential in n8n and select it inside the ScrapeIt node. Keep the key out of workflow fields and shared JSON.
4. Review the inputs, [check the credit rate](https://www.scrapeit.io/web-scraping-api-pricing#request-rates) and run once. Download the file from the last node's **Binary** output.

## Google Search and AI Overview citations

Set the keyword, country and language in **Search settings**. The example runs a US English search for `coffee grinder` on page 1. Link resolution is enabled. The base cost is 30 credits.

The ScrapeIt node returns the API's inner `data` object. **Wrap search response** restores the outer field so the [browser citation checker](https://www.scrapeit.io/tools/ai-overview-citations.html?utm_source=github&utm_medium=referral&utm_campaign=api_launch&utm_content=n8n_citations) can read the file. Enter a target page URL in the checker, then choose **Open JSON files**. You can compare several searches together.

Check `overview_present` first. If it is true, compare `resolved_references` with `references_total`. For example, 3 links out of 5 references leave 2 sources that you cannot match to a page by URL. Compare the same market, language and page number across runs. For a free test without a live call, use the checker's fictional sample.

[Google SERP response fields](https://docs.scrapeit.io/products/google-serp-api) · [Citation rate walkthrough](https://dev.to/scrapeit/how-to-check-google-ai-overview-citations-separately-from-organic-rankings-20ee)

## Amazon price and availability

Set the ASIN, marketplace, target currency and maximum price in **Product settings**. The example uses `B004YAVF8I` on `amazon.com` with a ceiling of 15 USD. A product lookup costs 15 credits before extras.

Read `price_check` alongside availability. A USD offer at $15 qualifies as `within_limit`. At $15.01 it returns `above_limit`. A missing price gives `missing_price`. A missing or different currency gives `check_currency`. The workflow does no currency conversion. A zero or negative ceiling returns `invalid_limit`.

The exported record keeps the returned ASIN, marketplace, URL, title, observed price, currency, availability and the time when n8n created the row in UTC. The workflow preserves missing prices as JSON null. A missing offer does not mean the product is free. Before comparing two runs, check that the ASIN, marketplace, variant and currency match. Shipping and discounts can change the total at checkout.

[Amazon product fields](https://docs.scrapeit.io/products/amazon-scraper) · [More examples for Markdown, rankings and Maps](https://docs.scrapeit.io/products/integrations#workflow-templates)
