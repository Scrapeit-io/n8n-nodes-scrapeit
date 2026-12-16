import { createHash } from 'node:crypto';

import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import {
  SCRAPEIT_CREDENTIAL_NAME,
  SCRAPEIT_DEFAULT_BASE_URL,
} from '../../credentials/ScrapeitApi.credentials';

import { findScrapeitOperation } from './operations';
import { buildScrapeitNodeProperties, OPTIONS_PARAMETER_NAME } from './properties';
import { buildScrapeitRequest } from './request';

import type { ScrapeitOperation } from './operations';
import type {
  IDataObject,
  IExecuteFunctions,
  IN8nHttpFullResponse,
  INode,
  INodeExecutionData,
  INodeType,
  INodeTypeDescription,
} from 'n8n-workflow';

/** A ScrapeIt answer with HTTP 4xx/5xx, as the workflow shows it and branches on. */
interface ScrapeitFailure {
  readonly status: number;
  readonly code: string;
  readonly message: string;
  readonly correlationId: string | null;
}

const FIRST_ERROR_STATUS = 400;
const CORRELATION_ID_HEADER = 'x-correlation-id';

export class Scrapeit implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'ScrapeIt',
    name: 'scrapeit',
    icon: { light: 'file:scrapeit.svg', dark: 'file:scrapeit.svg' },
    group: ['transform'],
    version: 1,
    subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
    description:
      'Scrape web pages, Google Search, Google Maps and Amazon, and crawl websites with ScrapeIt',
    defaults: { name: 'ScrapeIt' },
    usableAsTool: true,
    inputs: [NodeConnectionTypes.Main],
    outputs: [NodeConnectionTypes.Main],
    credentials: [{ name: SCRAPEIT_CREDENTIAL_NAME, required: true }],
    properties: buildScrapeitNodeProperties(),
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const items = this.getInputData();
    const credentials = await this.getCredentials(SCRAPEIT_CREDENTIAL_NAME);
    const baseUrl = toBaseUrl(credentials.baseUrl);
    const results: INodeExecutionData[] = [];

    for (let itemIndex = 0; itemIndex < items.length; itemIndex++) {
      try {
        const operation = findOperation(this, itemIndex);
        const { idempotencyKey, ...parameters } = readParameters(this, operation, itemIndex);
        const request = buildScrapeitRequest(operation, parameters);
        const startsCrawl = operation.resource === 'crawler' && operation.operation === 'start';
        const response: unknown = await this.helpers.httpRequestWithAuthentication.call(
          this,
          SCRAPEIT_CREDENTIAL_NAME,
          {
            ...request,
            ...(startsCrawl
              ? { headers: { 'Idempotency-Key': crawlKey(this, itemIndex, idempotencyKey) } }
              : {}),
            baseURL: baseUrl,
            json: true,
            // n8n's own error for a failed status replaces the API code with a generic text by status.
            ignoreHttpStatusErrors: true,
            returnFullResponse: true,
          },
        );

        if (!isFullResponse(response)) {
          throw new NodeOperationError(
            this.getNode(),
            'Unexpected answer from the n8n HTTP helper',
            {
              itemIndex,
            },
          );
        }

        const failure = readFailure(response);

        if (failure === undefined) {
          if (startsCrawl && !hasCrawlId(response.body)) {
            throw new NodeOperationError(
              this.getNode(),
              'Missing crawl job ID. Retry with the same idempotency key.',
              { itemIndex },
            );
          }
          results.push({ json: unwrapData(response.body), pairedItem: { item: itemIndex } });
        } else if (this.continueOnFail()) {
          results.push({
            json: {
              error: describeFailure(failure),
              code: failure.code,
              correlation_id: failure.correlationId,
            },
            pairedItem: { item: itemIndex },
          });
        } else {
          throw toNodeApiError(this.getNode(), failure, itemIndex);
        }
      } catch (error) {
        if (this.continueOnFail()) {
          const message = error instanceof Error ? error.message : String(error);
          results.push({ json: { error: message }, pairedItem: { item: itemIndex } });
          continue;
        }

        throw toOperationError(this, error, itemIndex);
      }
    }

    return [results];
  }
}

function toOperationError(
  context: IExecuteFunctions,
  error: unknown,
  itemIndex: number,
): NodeApiError | NodeOperationError {
  if (error instanceof NodeApiError || error instanceof NodeOperationError) return error;
  return new NodeOperationError(context.getNode(), error instanceof Error ? error : String(error), {
    itemIndex,
  });
}

function findOperation(context: IExecuteFunctions, itemIndex: number): ScrapeitOperation {
  const resource = context.getNodeParameter('resource', itemIndex);
  const operationName = context.getNodeParameter('operation', itemIndex);
  const operation = findScrapeitOperation(resource, operationName);

  if (operation === undefined) {
    throw new NodeOperationError(
      context.getNode(),
      `Unsupported operation "${operationName}" for resource "${resource}"`,
      { itemIndex },
    );
  }

  return operation;
}

function readParameters(
  context: IExecuteFunctions,
  operation: ScrapeitOperation,
  itemIndex: number,
): Record<string, unknown> {
  const parameters: Record<string, unknown> = {};

  for (const field of operation.fields) {
    parameters[field.name] = context.getNodeParameter(field.name, itemIndex, '');
  }

  if (operation.options.length > 0) {
    Object.assign(parameters, context.getNodeParameter(OPTIONS_PARAMETER_NAME, itemIndex, {}));
  }

  return parameters;
}

function toBaseUrl(value: unknown): string {
  const baseUrl =
    typeof value === 'string' && value.trim() !== '' ? value.trim() : SCRAPEIT_DEFAULT_BASE_URL;

  return baseUrl.replace(/\/+$/u, '');
}

function isDataObject(value: unknown): value is IDataObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function crawlKey(context: IExecuteFunctions, itemIndex: number, mappedKey: unknown): string {
  if (mappedKey !== undefined && mappedKey !== '') {
    if (typeof mappedKey !== 'string' || !/^[\x21-\x7e]{1,255}$/u.test(mappedKey)) {
      throw new NodeOperationError(
        context.getNode(),
        'Idempotency Key must be 1 to 255 printable ASCII characters without spaces.',
        { itemIndex },
      );
    }
    return mappedKey;
  }
  const identity = [
    context.getInstanceId(),
    context.getExecutionId(),
    context.getNode().id,
    context.evaluateExpression('{{ $runIndex }}', itemIndex),
    itemIndex,
  ];
  return 'n8n-' + createHash('sha256').update(JSON.stringify(identity)).digest('hex');
}

function hasCrawlId(body: unknown): boolean {
  return (
    isDataObject(body) &&
    isDataObject(body.data) &&
    typeof body.data.id === 'string' &&
    body.data.id.trim().length > 0
  );
}

function isFullResponse(value: unknown): value is IN8nHttpFullResponse {
  return isDataObject(value) && typeof value.statusCode === 'number' && isDataObject(value.headers);
}

function readFailure(response: IN8nHttpFullResponse): ScrapeitFailure | undefined {
  if (response.statusCode < FIRST_ERROR_STATUS) {
    return undefined;
  }

  const error =
    isDataObject(response.body) && isDataObject(response.body.error) ? response.body.error : {};
  // Every API answer carries the header; the error body repeats it (a gateway page has neither).
  const correlationHeader = response.headers[CORRELATION_ID_HEADER];
  const correlationId =
    typeof error.correlation_id === 'string'
      ? error.correlation_id
      : typeof correlationHeader === 'string'
        ? correlationHeader
        : null;

  return {
    status: response.statusCode,
    code: typeof error.code === 'string' ? error.code : 'HTTP_ERROR',
    message:
      typeof error.message === 'string'
        ? error.message
        : `ScrapeIt answered HTTP ${String(response.statusCode)}`,
    correlationId,
  };
}

function describeFailure(failure: ScrapeitFailure): string {
  return `${failure.code}: ${failure.message}`;
}

function toNodeApiError(node: INode, failure: ScrapeitFailure, itemIndex: number): NodeApiError {
  return new NodeApiError(
    node,
    { code: failure.code, message: failure.message, correlation_id: failure.correlationId },
    {
      message: describeFailure(failure),
      description:
        failure.correlationId === null
          ? `HTTP ${String(failure.status)}`
          : `HTTP ${String(failure.status)}, correlation id ${failure.correlationId} - quote it when you contact ScrapeIt support.`,
      httpCode: String(failure.status),
      itemIndex,
    },
  );
}

/** ScrapeIt answers `{ data, meta }`; the item gets the `data` payload. */
function unwrapData(response: unknown): IDataObject {
  if (isDataObject(response) && isDataObject(response.data)) {
    return response.data;
  }

  return isDataObject(response)
    ? response
    : { response: typeof response === 'string' ? response : null };
}
