import { SCRAPEIT_OPERATIONS, SCRAPEIT_RESOURCES } from './operations';

import type { INodeProperties } from 'n8n-workflow';

/** n8n parameter holding the optional API parameters of the selected operation. */
export const OPTIONS_PARAMETER_NAME = 'options';

const DEFAULT_RESOURCE = 'webScraping';

function byDisplayName(left: INodeProperties, right: INodeProperties): number {
  return left.displayName.localeCompare(right.displayName);
}

/** Builds the node's resource, operation and per-operation parameters from the operation catalog. */
export function buildScrapeitNodeProperties(): INodeProperties[] {
  const resourceProperty: INodeProperties = {
    displayName: 'Resource',
    name: 'resource',
    type: 'options',
    noDataExpression: true,
    options: SCRAPEIT_RESOURCES.map((resource) => ({ name: resource.name, value: resource.value })),
    default: DEFAULT_RESOURCE,
  };

  const operationProperties = SCRAPEIT_RESOURCES.map((resource): INodeProperties => {
    const operations = SCRAPEIT_OPERATIONS.filter(
      (operation) => operation.resource === resource.value,
    );

    const defaultOperation = operations[0]?.operation ?? '';

    return {
      displayName: 'Operation',
      name: 'operation',
      type: 'options',
      noDataExpression: true,
      displayOptions: { show: { resource: [resource.value] } },
      options: operations.map((operation) => ({
        name: operation.name,
        value: operation.operation,
        action: operation.action,
        description: operation.description,
      })),
      default: defaultOperation,
    };
  });

  const parameterProperties = SCRAPEIT_OPERATIONS.flatMap((operation): INodeProperties[] => {
    const displayOptions = {
      show: { resource: [operation.resource], operation: [operation.operation] },
    };
    const fields = operation.fields.map((field) => ({ ...field, displayOptions }));

    if (operation.options.length === 0) {
      return fields;
    }

    return [
      ...fields,
      {
        displayName: 'Options',
        name: OPTIONS_PARAMETER_NAME,
        type: 'collection',
        placeholder: 'Add Option',
        default: {},
        displayOptions,
        // n8n's community-node linter expects collection items in alphabetical order.
        options: [...operation.options].sort(byDisplayName),
      },
    ];
  });

  return [resourceProperty, ...operationProperties, ...parameterProperties];
}
