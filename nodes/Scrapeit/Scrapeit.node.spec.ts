import { NodeApiError, NodeOperationError } from 'n8n-workflow';
import { describe, expect, it, vi } from 'vitest';

import { Scrapeit } from './Scrapeit.node';

import type { IExecuteFunctions } from 'n8n-workflow';

type FakeContextOptions = Readonly<{
  parameters: Readonly<Record<string, unknown>>;
  credentials?: Readonly<Record<string, unknown>>;
  response?: unknown;
  requestError?: Error;
  continueOnFail?: boolean;
  executionId?: string;
  runIndex?: number;
  itemCount?: number;
}>;

/** What n8n's HTTP helper resolves with under `returnFullResponse` and `ignoreHttpStatusErrors`. */
function fullResponse(statusCode: number, body: unknown, headers: Record<string, string> = {}) {
  return { statusCode, headers, body };
}

const TARGET_BLOCKED_BODY = {
  error: {
    code: 'TARGET_BLOCKED',
    message: 'Every proxy attempt was blocked.',
    details: { block_reason: 'captcha' },
    correlation_id: 'corr-123',
  },
};

function createContext(options: FakeContextOptions) {
  const httpRequestWithAuthentication = vi.fn(() =>
    options.requestError === undefined
      ? Promise.resolve(options.response)
      : Promise.reject(options.requestError),
  );
  const context = {
    getInputData: () => Array.from({ length: options.itemCount ?? 1 }, () => ({ json: {} })),
    getInstanceId: () => 'instance-1',
    getExecutionId: () => options.executionId ?? 'exec-1',
    evaluateExpression: (expression: string) => {
      expect(expression).toBe('{{ $runIndex }}');
      return options.runIndex ?? 0;
    },
    getCredentials: () =>
      Promise.resolve(
        options.credentials ?? { apiKey: 'test-key', baseUrl: 'https://api.scrapeit.io/' },
      ),
    getNodeParameter: (name: string, _itemIndex: number, fallback: unknown) =>
      name in options.parameters ? options.parameters[name] : fallback,
    getNode: () => ({
      id: 'node-1',
      name: 'ScrapeIt',
      type: 'n8n-nodes-scrapeit.scrapeit',
      typeVersion: 1,
    }),
    continueOnFail: () => options.continueOnFail ?? false,
    helpers: { httpRequestWithAuthentication },
  };

  return { context: context as unknown as IExecuteFunctions, httpRequestWithAuthentication };
}

describe('Scrapeit node execute', () => {
  it.each([null, {}, { id: ' ' }, { id: 42 }])(
    'rejects a Start Crawl success missing the job id %#',
    async (data) => {
      const parameters = { resource: 'crawler', operation: 'start', urls: 'https://example.com' };
      const response = fullResponse(201, { data });
      const { context } = createContext({ parameters, response });
      await expect(new Scrapeit().execute.call(context)).rejects.toThrow(/crawl job ID/u);
      const continued = createContext({ parameters, response, continueOnFail: true });
      const result = await new Scrapeit().execute.call(continued.context);
      expect(result[0]?.[0]?.json.error).toMatch(/crawl job ID/u);
    },
  );
  it('reuses crawl keys for a node retry and separates executions, loop runs and input items', async () => {
    async function keys(executionId: string, runIndex: number, idempotencyKey?: string) {
      const { context, httpRequestWithAuthentication } = createContext({
        parameters: {
          resource: 'crawler',
          operation: 'start',
          urls: 'https://example.com',
          options: { idempotencyKey },
        },
        executionId,
        runIndex,
        itemCount: 2,
        response: fullResponse(201, { data: { id: 'job-1' } }),
      });
      await new Scrapeit().execute.call(context);
      return (
        httpRequestWithAuthentication.mock.calls as unknown as [
          string,
          { headers: Record<string, string>; body: unknown },
        ][]
      ).map(([, request]) => {
        expect(request.body).toEqual({ urls: ['https://example.com'] });
        return request.headers['Idempotency-Key'];
      });
    }
    const first = await keys('exec-1', 0);
    expect(await keys('exec-1', 0)).toEqual(first);
    expect(
      new Set([...first, ...(await keys('exec-1', 1)), ...(await keys('exec-2', 0))]).size,
    ).toBe(6);
    expect((await keys('exec-1', 0, 'event-1'))[0]).toBe((await keys('exec-2', 0, 'event-1'))[0]);
  });

  it('should call the API through the ScrapeIt credentials and output the data payload', async () => {
    const { context, httpRequestWithAuthentication } = createContext({
      parameters: {
        resource: 'googleSearch',
        operation: 'search',
        q: 'web scraping api',
        options: { gl: 'de' },
      },
      response: fullResponse(200, { data: { organic_results: [{ position: 1 }] } }),
    });

    const output = await new Scrapeit().execute.call(context);

    expect(httpRequestWithAuthentication).toHaveBeenCalledWith('scrapeitApi', {
      method: 'GET',
      url: '/api/v1/scrape/google/search',
      qs: { q: 'web scraping api', gl: 'de' },
      baseURL: 'https://api.scrapeit.io',
      json: true,
      ignoreHttpStatusErrors: true,
      returnFullResponse: true,
    });
    expect(output).toEqual([
      [{ json: { organic_results: [{ position: 1 }] }, pairedItem: { item: 0 } }],
    ]);
  });

  it('should fall back to the public API when the credentials have no base URL', async () => {
    const { context, httpRequestWithAuthentication } = createContext({
      parameters: { resource: 'job', operation: 'get', jobId: 'job-1' },
      credentials: { apiKey: 'test-key', baseUrl: '' },
      response: fullResponse(200, { data: { id: 'job-1', status: 'success' } }),
    });

    await new Scrapeit().execute.call(context);

    expect(httpRequestWithAuthentication).toHaveBeenCalledWith(
      'scrapeitApi',
      expect.objectContaining({ baseURL: 'https://api.scrapeit.io', url: '/api/v1/jobs/job-1' }),
    );
  });

  it('should turn invalid parameters into a node error without calling the API', async () => {
    const { context, httpRequestWithAuthentication } = createContext({
      parameters: {
        resource: 'webScraping',
        operation: 'scrape',
        url: 'https://example.com',
        jsRendering: 'auto',
        options: { extractRules: 'not json' },
      },
    });

    await expect(new Scrapeit().execute.call(context)).rejects.toBeInstanceOf(NodeOperationError);
    expect(httpRequestWithAuthentication).not.toHaveBeenCalled();
  });

  it('should output the error message per item when the workflow continues on fail', async () => {
    const { context } = createContext({
      parameters: { resource: 'job', operation: 'get', jobId: 'job-1' },
      requestError: new Error('JOB_NOT_FOUND'),
      continueOnFail: true,
    });

    const output = await new Scrapeit().execute.call(context);

    expect(output).toEqual([[{ json: { error: 'JOB_NOT_FOUND' }, pairedItem: { item: 0 } }]]);
  });

  it('should fail with the API code, message and correlation id instead of n8n text by status', async () => {
    const { context } = createContext({
      parameters: { resource: 'amazon', operation: 'search', q: 'ssd' },
      response: fullResponse(424, TARGET_BLOCKED_BODY, { 'x-correlation-id': 'corr-123' }),
    });

    const error: unknown = await new Scrapeit().execute
      .call(context)
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(NodeApiError);
    expect(error).toMatchObject({
      message: 'TARGET_BLOCKED: Every proxy attempt was blocked.',
      httpCode: '424',
      description: expect.stringContaining('corr-123'),
    });
  });

  it('should output the code and correlation id per item when the workflow continues on fail', async () => {
    const { context } = createContext({
      parameters: { resource: 'job', operation: 'get', jobId: 'job-1' },
      // An error body without the id: the header every API answer carries fills it in.
      response: fullResponse(
        404,
        { error: { code: 'JOB_NOT_FOUND', message: 'Job not found.' } },
        { 'x-correlation-id': 'corr-404' },
      ),
      continueOnFail: true,
    });

    const output = await new Scrapeit().execute.call(context);

    expect(output).toEqual([
      [
        {
          json: {
            error: 'JOB_NOT_FOUND: Job not found.',
            code: 'JOB_NOT_FOUND',
            correlation_id: 'corr-404',
          },
          pairedItem: { item: 0 },
        },
      ],
    ]);
  });

  it('should name the HTTP status when a gateway answers without the API error body', async () => {
    const { context } = createContext({
      parameters: { resource: 'job', operation: 'get', jobId: 'job-1' },
      response: fullResponse(502, 'error code: 502'),
    });

    await expect(new Scrapeit().execute.call(context)).rejects.toMatchObject({
      message: 'HTTP_ERROR: ScrapeIt answered HTTP 502',
      httpCode: '502',
    });
  });
});
