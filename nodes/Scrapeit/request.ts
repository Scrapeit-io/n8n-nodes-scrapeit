import { jsonParse } from 'n8n-workflow';

import type { ScrapeitHttpMethod, ScrapeitOperation } from './operations';
import type { GenericValue, IDataObject } from 'n8n-workflow';

export interface ScrapeitRequest {
  readonly method: ScrapeitHttpMethod;
  readonly url: string;
  readonly qs?: IDataObject;
  readonly body?: IDataObject;
}

type RequestValue = GenericValue | GenericValue[];

const PATH_PLACEHOLDER_PATTERN = /\{(\w+)\}/gu;
const LIST_SEPARATOR_PATTERN = /[\n,]/u;
// In URL text an ordinary comma is data, including a query such as ?ids=1,2.
const SEED_SEPARATOR_PATTERN = /[\r\n]|,(?=[ \t]*(?:https?:\/\/|[\r\n]|$))/iu;

/** Thrown for a parameter value the API would reject anyway, before any request (and credit) is spent. */
export class ScrapeitParameterError extends Error {}

/**
 * Turns the node parameters of one item into the ScrapeIt API request. Empty optional parameters are
 * left out so the API applies its own defaults.
 */
export function buildScrapeitRequest(
  operation: ScrapeitOperation,
  parameters: Readonly<Record<string, unknown>>,
): ScrapeitRequest {
  const jsonParameters = new Set(
    [...operation.fields, ...operation.options]
      .filter((property) => property.type === 'json')
      .map((property) => property.name),
  );
  const listParameters = new Set(operation.listParameters);
  const pathParameters = new Set(
    [...operation.path.matchAll(PATH_PLACEHOLDER_PATTERN)].map((match) => match[1]),
  );
  const sentParameters: IDataObject = {};
  const pathValues = new Map<string, string>();

  for (const [name, rawValue] of Object.entries(parameters)) {
    const value = toRequestValue(name, rawValue, {
      isJson: jsonParameters.has(name),
      isList: listParameters.has(name),
    });

    if (value === undefined) {
      continue;
    }

    if (pathParameters.has(name)) {
      if (typeof value !== 'string' && typeof value !== 'number') {
        throw new ScrapeitParameterError(`Parameter "${name}" must be text`);
      }

      pathValues.set(name, encodeURIComponent(value));
    } else {
      sentParameters[name] = value;
    }
  }

  const url = operation.path.replace(PATH_PLACEHOLDER_PATTERN, (_placeholder, name: string) => {
    const pathValue = pathValues.get(name);

    if (pathValue === undefined) {
      throw new ScrapeitParameterError(`Parameter "${name}" is required`);
    }

    return pathValue;
  });
  const hasParameters = Object.keys(sentParameters).length > 0;

  if (operation.method === 'GET') {
    return { method: 'GET', url, ...(hasParameters ? { qs: sentParameters } : {}) };
  }

  return { method: operation.method, url, body: sentParameters };
}

function toRequestValue(
  name: string,
  value: unknown,
  kind: Readonly<{ isJson: boolean; isList: boolean }>,
): RequestValue | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }

  if (typeof value === 'string') {
    return toTextRequestValue(name, value.trim(), kind);
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }

  if (Array.isArray(value)) {
    const items = value.filter((item): item is string => typeof item === 'string');

    return items.length > 0 ? items : undefined;
  }

  // An expression can hand the JSON parameter an already parsed object.
  if (typeof value === 'object' && Object.keys(value).length > 0) {
    return value;
  }

  return undefined;
}

function toTextRequestValue(
  name: string,
  text: string,
  kind: Readonly<{ isJson: boolean; isList: boolean }>,
): RequestValue | undefined {
  if (text === '') {
    return undefined;
  }

  if (kind.isJson) {
    return parseJsonObject(name, text);
  }

  if (!kind.isList) {
    return text;
  }

  const items = text
    .split(name === 'urls' ? SEED_SEPARATOR_PATTERN : LIST_SEPARATOR_PATTERN)
    .map((item) => item.trim())
    .filter((item) => item !== '');

  return items.length > 0 ? items : undefined;
}

function parseJsonObject(name: string, text: string): object | undefined {
  const invalid = Symbol('invalid JSON');
  const parsed = jsonParse<unknown>(text, { fallbackValue: invalid });

  if (parsed === invalid) {
    throw new ScrapeitParameterError(`Parameter "${name}" must be valid JSON`);
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new ScrapeitParameterError(`Parameter "${name}" must be a JSON object`);
  }

  return Object.keys(parsed).length > 0 ? parsed : undefined;
}
