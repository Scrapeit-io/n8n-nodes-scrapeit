import { describe, expect, it } from 'vitest';

import { ScrapeitApi } from '../../credentials/ScrapeitApi.credentials';

import { SCRAPEIT_OPERATIONS, SCRAPEIT_RESOURCES } from './operations';
import { buildScrapeitNodeProperties, OPTIONS_PARAMETER_NAME } from './properties';
import { Scrapeit } from './Scrapeit.node';

describe('ScrapeIt operation catalog', () => {
  it('should list every operation under a known resource exactly once', () => {
    const resourceValues = new Set(SCRAPEIT_RESOURCES.map((resource) => resource.value));
    const operationKeys = SCRAPEIT_OPERATIONS.map(
      (entry) => `${entry.resource}.${entry.operation}`,
    );

    expect(new Set(operationKeys).size).toBe(operationKeys.length);
    for (const operation of SCRAPEIT_OPERATIONS) {
      expect(resourceValues.has(operation.resource), operation.resource).toBe(true);
    }
    for (const resource of SCRAPEIT_RESOURCES) {
      expect(SCRAPEIT_OPERATIONS.some((entry) => entry.resource === resource.value)).toBe(true);
    }
  });

  it('should not reuse a parameter name between the fields and options of one operation', () => {
    for (const operation of SCRAPEIT_OPERATIONS) {
      const names = [...operation.fields, ...operation.options].map((property) => property.name);

      expect(new Set(names).size, `${operation.resource}.${operation.operation}`).toBe(
        names.length,
      );
      expect(names).not.toContain(OPTIONS_PARAMETER_NAME);
    }
  });
});

describe('ScrapeIt node properties', () => {
  const properties = buildScrapeitNodeProperties();

  it('selects a valid default operation for every resource', () => {
    const choices = properties.filter((property) => property.name === 'operation');

    expect(choices).toHaveLength(SCRAPEIT_RESOURCES.length);
    for (const choice of choices) {
      expect(
        choice.options?.some((option) => 'value' in option && option.value === choice.default),
      ).toBe(true);
    }
  });

  it('should offer every catalog operation in its resource operation list', () => {
    for (const operation of SCRAPEIT_OPERATIONS) {
      const operationProperty = properties.find(
        (property) =>
          property.name === 'operation' &&
          property.displayOptions?.show?.['resource']?.includes(operation.resource) === true,
      );

      expect(
        operationProperty?.options?.some(
          (option) => 'value' in option && option.value === operation.operation,
        ),
        `${operation.resource}.${operation.operation}`,
      ).toBe(true);
    }
  });

  it('should show each operation parameter only for its own resource and operation', () => {
    const parameterProperties = properties.filter(
      (property) => property.name !== 'resource' && property.name !== 'operation',
    );

    for (const property of parameterProperties) {
      expect(property.displayOptions?.show?.['resource'], property.name).toHaveLength(1);
      expect(property.displayOptions?.show?.['operation'], property.name).toHaveLength(1);
    }
  });

  it('should wire the node to the ScrapeIt credentials and sort option lists for the n8n linter', () => {
    const node = new Scrapeit();
    const credentials = new ScrapeitApi();

    expect(node.description.credentials).toEqual([{ name: credentials.name, required: true }]);
    for (const property of properties.filter((entry) => entry.type === 'collection')) {
      const displayNames = (property.options ?? []).map((option) =>
        'displayName' in option ? option.displayName : '',
      );

      expect(displayNames).toEqual(
        [...displayNames].sort((left, right) => left.localeCompare(right)),
      );
    }
  });
});

describe('ScrapeIt credentials', () => {
  const credentials = new ScrapeitApi();

  it('should send the API key in the x-api-key header and test it on the free usage endpoint', () => {
    expect(credentials.authenticate).toEqual({
      type: 'generic',
      properties: { headers: { 'x-api-key': '={{$credentials.apiKey}}' } },
    });
    expect(credentials.test.request).toEqual({
      baseURL: '={{$credentials.baseUrl}}',
      url: '/api/v1/usage/me',
    });
  });

  it('should mask the API key and default the base URL to the public API', () => {
    const apiKey = credentials.properties.find((property) => property.name === 'apiKey');
    const baseUrl = credentials.properties.find((property) => property.name === 'baseUrl');

    expect(apiKey?.typeOptions?.password).toBe(true);
    expect(baseUrl?.default).toBe('https://api.scrapeit.io');
  });
});
