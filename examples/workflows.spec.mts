import { readFileSync } from 'node:fs';
import { Expression } from 'n8n-workflow';
import { describe, expect, it, vi } from 'vitest';

import { Scrapeit } from '../nodes/Scrapeit/Scrapeit.node';

import type { IExecuteFunctions, IWorkflowDataProxyData } from 'n8n-workflow';

const expression = new Expression('UTC');
const instant = '2026-12-20T08:30:00Z';

function resolve(value: unknown, data: object, settings: object = {}): unknown {
  if (typeof value === 'string') {
    return expression.resolveSimpleParameterValue(value, {
      $json: data,
      $: (name: string) => {
        expect(name).toBe('asin' in settings ? 'Product settings' : 'Search settings');
        return { first: () => ({ json: settings }) };
      },
      $now: { toUTC: () => ({ toISO: () => instant }) },
    } as unknown as IWorkflowDataProxyData);
  }
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, resolve(v, data, settings)]));
  }
  return value;
}

async function runExample(file: string, data: object, url: string, qs: object) {
  const definition = JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
  expect(definition.active).toBe(false);
  expect(definition.pinData).toBeUndefined();
  const guides = definition.nodes.filter((n: { type: string; parameters: { color?: number } }) =>
    n.type === 'n8n-nodes-base.stickyNote' && n.parameters.color === 1);
  expect(guides).toHaveLength(1);
  const words = guides[0].parameters.content.trim().split(/\s+/).length;
  expect(words).toBeGreaterThanOrEqual(100);
  expect(words).toBeLessThanOrEqual(300);
  const nodes = definition.nodes.filter((n: { type: string }) => n.type !== 'n8n-nodes-base.stickyNote');
  expect(nodes.map((n: { type: string }) => n.type)).toEqual([
    'n8n-nodes-base.manualTrigger', 'n8n-nodes-base.set', 'n8n-nodes-scrapeit.scrapeit',
    'n8n-nodes-base.set', 'n8n-nodes-base.convertToFile',
  ]);
  expect(Object.keys(definition.connections)).toHaveLength(4);
  for (const [i, node] of nodes.entries()) {
    expect(node.credentials).toBeUndefined();
    if (i < 4) {
      expect(definition.connections[node.name]).toEqual({
        main: [[{ node: nodes[i + 1].name, type: 'main', index: 0 }]],
      });
    }
  }
  const assign = (index: number, input: object, settings: object = {}) => Object.fromEntries(
    nodes[index].parameters.assignments.assignments.map(
      (a: {name: string; value: string}) => [a.name, resolve(a.value, input, settings)],
    ),
  );
  const settings = assign(1, {});
  const params = resolve(nodes[2].parameters, settings) as Record<string, unknown>;
  const send = vi.fn(async () => ({ statusCode: 200, headers: {}, body: { data } }));
  const context = {
    getInputData: () => [{ json: {} }],
    getCredentials: async () => ({ baseUrl: 'https://api.scrapeit.io' }),
    getNodeParameter: (key: string) => params[key],
    getNode: () => nodes[2],
    continueOnFail: () => false,
    helpers: { httpRequestWithAuthentication: send },
  } as unknown as IExecuteFunctions;
  const [results] = await new Scrapeit().execute.call(context);
  expect(send).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ method: 'GET', url, qs }));
  expect(nodes[4].parameters).toMatchObject({ operation: 'toJson', mode: 'once' });
  return assign(3, results![0]!.json, settings);
}

describe('Importable workflows with mocked HTTP responses', () => {
  it.each([
    [null, 0, 0, 'no_overview'],
    [{ references: [] }, 0, 0, 'no_references'],
    [{ references: [{ link: null }] }, 1, 0, 'unresolved'],
    [{ references: [{ link: null }, { link: 'https://example.com' }] }, 2, 1, 'unresolved'],
    [{ references: [{ link: 'https://example.com/grinders?alt=1' }] }, 1, 1, 'not_cited'],
    [{ references: [{ link: null }, { link: 'https://example.com/grinders#coffee' }] }, 2, 1, 'cited'],
  ])('preserves the SERP envelope with overview %j', async (overview, total, resolved, status) => {
    const data = { organic_results: [{ position: 2, link: 'https://example.com/grinders' }], ai_overview: overview };
    const result = await runExample('./google-citations.json', data, '/api/v1/scrape/google/search',
      { q: 'coffee grinder', gl: 'us', hl: 'en', page: 1, resolve_links: true });
    expect(result).toEqual({
      data, overview_present: overview !== null, references_total: total, resolved_references: resolved,
      target_url: 'https://example.com/grinders', organic_rank: '2', citation_status: status,
    });
  });
  it.each([
    [12.99, 'USD', 'within_limit'], [15, 'USD', 'within_limit'], [20, 'USD', 'above_limit'],
    [0, 'USD', 'within_limit'], [null, 'USD', 'missing_price'], [12, 'EUR', 'check_currency'],
    [12, null, 'check_currency'],
  ])('checks price %j with currency %j', async (price, currency, status) => {
    const qs = { asin: 'B004YAVF8I', domain: 'amazon.com' };
    const data = { ...qs, title: 'Sample', url: 'https://example.com/item', currency, price, availability: null };
    const result = await runExample('./amazon-price.json', data, '/api/v1/scrape/amazon/product', qs);
    expect(result).toEqual({
      captured_at_utc: instant, product: data, target_currency: 'USD', max_price: 15, price_check: status,
      budget_balance: typeof price === 'number' && currency === 'USD' ? (15 - price).toFixed(2) : 'unavailable',
    });
  });
});
