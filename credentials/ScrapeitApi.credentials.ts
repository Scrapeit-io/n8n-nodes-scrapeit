import type {
  IAuthenticateGeneric,
  ICredentialTestRequest,
  ICredentialType,
  INodeProperties,
} from 'n8n-workflow';

export const SCRAPEIT_CREDENTIAL_NAME = 'scrapeitApi';
export const SCRAPEIT_DEFAULT_BASE_URL = 'https://api.scrapeit.io';

export class ScrapeitApi implements ICredentialType {
  name = SCRAPEIT_CREDENTIAL_NAME;

  icon = {
    light: 'file:../nodes/Scrapeit/scrapeit.svg',
    dark: 'file:../nodes/Scrapeit/scrapeit.svg',
  } as const;

  displayName = 'ScrapeIt API';

  documentationUrl = 'https://docs.scrapeit.io/products/integrations#n8n';

  properties: INodeProperties[] = [
    {
      displayName: 'API Key',
      name: 'apiKey',
      type: 'string',
      typeOptions: { password: true },
      required: true,
      default: '',
      description:
        'ScrapeIt API key from the dashboard (Workspace → API Keys). Give it the scopes of the operations you use: scrape:web, scrapers:run, scrapers:read and usage:read for the connection test.',
    },
    {
      displayName: 'Base URL',
      name: 'baseUrl',
      type: 'string',
      default: SCRAPEIT_DEFAULT_BASE_URL,
      description: 'ScrapeIt API address. Change it only for a dedicated or test environment.',
    },
  ];

  authenticate: IAuthenticateGeneric = {
    type: 'generic',
    properties: {
      headers: { 'x-api-key': '={{$credentials.apiKey}}' },
    },
  };

  // Cheap authenticated read that spends no credits.
  test: ICredentialTestRequest = {
    request: {
      baseURL: '={{$credentials.baseUrl}}',
      url: '/api/v1/usage/me',
    },
  };
}
