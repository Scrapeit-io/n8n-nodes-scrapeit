# n8n-nodes-scrapeit

The [ScrapeIt](https://scrapeit.io) community node for [n8n](https://n8n.io): scrape web pages, Google Search, Google Maps and Amazon, and crawl whole websites from your workflows. No proxies, browsers or CAPTCHAs on your side - ScrapeIt runs them, and a request that fails on its side (proxy, browser, timeout) is not charged.

[Installation](#installation) · [Credentials](#credentials) · [Operations](#operations) · [Compatibility](#compatibility) · [Resources](#resources)

[Dashboard](https://app.scrapeit.io) · [API keys](https://app.scrapeit.io/app/settings/api-keys) · [Playground](https://app.scrapeit.io/app/playground) · [API quickstart](https://docs.scrapeit.io/guide/quickstart) · [API reference](https://docs.scrapeit.io/reference/openapi)

## Installation

Follow the n8n [community nodes installation guide](https://docs.n8n.io/integrations/community-nodes/installation/): **Settings → Community nodes → Install**, package name `n8n-nodes-scrapeit`.

## Credentials

1. In the ScrapeIt dashboard open **Workspace → API Keys** and create a key with the scopes of the operations you use: `scrape:web` (scraping, Google, Amazon), `scrapers:run` (start a crawl), `scrapers:read` (crawl status, jobs) and `usage:read` (the credential test, which spends no credits).
2. In n8n create a **ScrapeIt API** credential and paste the key. Keep **Base URL** at `https://api.scrapeit.io`.

## Operations

| Resource      | Operation     | ScrapeIt endpoint                       |
| ------------- | ------------- | --------------------------------------- |
| Web Scraping  | Scrape URL    | `POST /api/v1/scrape/web`               |
| Google Search | Search        | `GET /api/v1/scrape/google/search`      |
| Google Maps   | Search Places | `GET /api/v1/scrape/google/maps/search` |
| Google Maps   | Get Place     | `GET /api/v1/scrape/google/maps/place`  |
| Amazon        | Search        | `GET /api/v1/scrape/amazon/search`      |
| Amazon        | Get Product   | `GET /api/v1/scrape/amazon/product`     |
| Crawler       | Start Crawl   | `POST /api/v1/scrapers/crawler/jobs`    |
| Crawler       | Get Status    | `GET /api/v1/scrapers/jobs/{jobId}`     |
| Job           | Get           | `GET /api/v1/jobs/{jobId}`              |

Parameter names match the [API reference](https://docs.scrapeit.io). Each output item is the `data` object of the API response. The node is usable as an AI agent tool.

Start Crawl generates one key per execution, node iteration and item. For a full workflow replay, map a unique source event ID to **Options > Idempotency Key**. Include a step or item suffix when one event starts multiple crawls. The same key and input recover the original job for 24 hours.

When you add **Page Limit** to Start Crawl, the input starts at 50 pages. Saved limits remain unchanged. If you leave this option out, the API applies its default.

## Import a workflow

For Allegro, [rank five offers by delivered price](examples/README.md#allegro-offers-by-ean) with a separate HTTP Request workflow. It uses a Header Auth credential in n8n.

The [Google and Amazon workflows](examples/README.md) start manually and use one ScrapeIt API request per run. Install the [verified node for n8n Cloud or self-hosted n8n](https://n8n.io/integrations/scrapeit/) and select your own credential after import.

| What to check | Workflow JSON | What you can do with the result |
| --- | --- | --- |
| Google rankings and AI Overview citations | [Export one search](examples/google-citations.json) | Open the file in the [citation checker](https://www.scrapeit.io/tools/ai-overview-citations.html?utm_source=github&utm_medium=referral&utm_campaign=api_launch&utm_content=n8n_citations) to compare a URL's organic rank with its citations. |
| Amazon price and availability | [Check a price ceiling](examples/amazon-price.json) | Check an offer against your budget. Keep missing prices and currency mismatches separate from offers within your limit. |

For Markdown export, organic ranking rows and Google Maps listings, see [three more workflow templates](https://docs.scrapeit.io/products/integrations#workflow-templates).

## Example workflow

Connect a Manual Trigger to ScrapeIt. Choose **Web Scraping** and **Scrape URL**, set the URL to `https://example.com`, select your credential, and execute the node. Inspect the returned item before connecting the next step. See the [request options](https://docs.scrapeit.io/products/web-scraping-api) and [credit costs](https://docs.scrapeit.io/guide/billing-and-credits).

## Compatibility

Developed against `n8n-workflow` 2.x (n8n 2.x). Older n8n 1.x releases whose `n8n-workflow` has no `NodeConnectionTypes` export are not supported.

The published node uses the workflow runtime supplied by n8n. For local builds and CI the workspace pins its development host to `n8n-workflow@2.16.0` with Zod 4.6.7. Its pnpm patch keeps validation of omitted `$fromAI` parameter defaults. Remove the patch and override together when the host supports a fixed Zod version and the defaults test passes.

## Resources

- [ScrapeIt integrations guide](https://docs.scrapeit.io/products/integrations)
- [ScrapeIt API documentation](https://docs.scrapeit.io)
- [n8n community nodes](https://docs.n8n.io/integrations/#community-nodes)
