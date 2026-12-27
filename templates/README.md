# ScrapeIt workflows for n8n

Import a JSON file in a new workflow. These templates use [n8n-nodes-scrapeit](https://n8n.io/integrations/scrapeit/). An administrator can [install the verified package](https://docs.n8n.io/integrations/community-nodes/installation/verified-install/). Use an n8n credential for your ScrapeIt key with the `scrape:web` and `usage:read` scopes. Keep credentials out of workflow exports.

## Prepare a reader and an index for a knowledge base

[Markdown workflow](markdown-reader.json) · [Diagram](markdown-reader.png)

Paste a few public documentation URLs into **Choose pages**, one per line. You can try the same URL with two different section fragments. That makes a single request. Ten unique URLs is the limit, at 4 credits per standard fetch.

Use **Download index and report** to see a source for each section. The JSON file contains a single summary object inside an array. A source marked `duplicate` points to the first URL with the same normalized text. Check the URL and permissions before retrying a failed request. The workflow never retries automatically. A successful response may contain a consent screen or other unwanted text. Read `reader.md` before using it. The reader only appears if at least one source passed.

Open **Save review tasks** for `markdown-tasks.csv`. Match `source` to `compare_with` for repeated sections. A matching heading with different text is a reason to compare the answers, not proof of an error. Empty headings, failed requests and duplicate pages are listed separately. This export does not edit your source files.

## Track one URL and compare cited pages with organic results

[Google workflow](google-source-review.json) · [Diagram](google-source-review.png)

Configure the search, target URL, SMTP credential and Data Tables before the first run. Start manually. A search costs 30 base credits. The workflow stores a baseline in the local n8n project. Each change of query, market, language or target gets a separate history.

Check the two exports from the same observation. In `source-review.csv`, filter by `inspect_citation_only` to find AI Overview sources outside the organic links returned. Use `google-search.json` to inspect the evidence. A missing link prevents a conclusive negative match. Neither a missing overview nor a partial reference list proves a lost citation.

Email alerts are off by default. Supply sender and recipient addresses before enabling them. A manual run can also send mail. Avoid overlapping runs. If SMTP fails, check delivery before retrying. Keep an eye on Data Table retention. Publish only after checking the project time zone and the daily schedule.

Start with `google-tasks.csv`. The first row describes the tracked page. The next rows show a maximum of five cited domains with one page per domain. An alternate URL on your own domain comes first. If the results have incomplete links, the workflow requests a manual check and skips the shortlist. Use `source-review.csv` for the full comparison.

## Reproducing the checks

Tested with the self-hosted n8n 2.50.14 engine, package 0.1.2 and simulated API responses. The Markdown test included repeated URLs, matching content, HTTP 404, an empty body and a failed request. The Google test used a local trigger in place of manual clicks, local SMTP capture and a simulated move from rank 2 to rank 8 and a lost citation. Two executions produced two observations and one captured message. No live target data or credentials are bundled.
