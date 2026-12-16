import type { INodeProperties } from 'n8n-workflow';

export type ScrapeitHttpMethod = 'GET' | 'POST';

/**
 * One ScrapeIt API call exposed as an n8n operation. Both the node UI and the outgoing request are
 * built from this entry, so a new product (Booking, Yelp, Walmart…) is one more element of
 * {@link SCRAPEIT_OPERATIONS} (plus its resource in {@link SCRAPEIT_RESOURCES} when it is new).
 *
 * Parameter `name`s are the exact API parameter names (`q`, `gl`, `proxyCountry`…): a GET operation
 * sends them as the query string, a POST operation as the JSON body, and a `{name}` placeholder in
 * `path` takes the parameter of that name.
 */
export interface ScrapeitOperation {
  /** n8n resource value the operation belongs to. */
  readonly resource: string;
  /** n8n operation value, unique within its resource. */
  readonly operation: string;
  /** Operation label in the node UI. */
  readonly name: string;
  /** Action label shown in the n8n nodes panel. */
  readonly action: string;
  readonly description: string;
  readonly method: ScrapeitHttpMethod;
  /** Path after the API base URL, e.g. `/api/v1/scrape/web` or `/api/v1/jobs/{jobId}`. */
  readonly path: string;
  /** Parameters shown directly on the node. */
  readonly fields: readonly INodeProperties[];
  /** Optional parameters, shown in the node's "Options" collection. */
  readonly options: readonly INodeProperties[];
  /** Text parameters entered as comma- or newline-separated values and sent as a string array. */
  readonly listParameters?: readonly string[];
}

export interface ScrapeitResource {
  readonly name: string;
  readonly value: string;
}

/** Alphabetical, as n8n's community-node linter expects for option lists. */
export const SCRAPEIT_RESOURCES: readonly ScrapeitResource[] = [
  { name: 'Amazon', value: 'amazon' },
  { name: 'Crawler', value: 'crawler' },
  { name: 'Google Maps', value: 'googleMaps' },
  { name: 'Google Search', value: 'googleSearch' },
  { name: 'Job', value: 'job' },
  { name: 'Web Scraping', value: 'webScraping' },
];

const outputFormatOption: INodeProperties = {
  displayName: 'Output Format',
  name: 'outputFormat',
  type: 'multiOptions',
  options: [
    { name: 'HTML', value: 'html' },
    { name: 'JSON (Extract Rules Result)', value: 'json' },
    { name: 'Markdown', value: 'markdown' },
    { name: 'Text', value: 'text' },
  ],
  default: ['html'],
  description: 'Formats returned inline in the result',
};

const extractRulesOption: INodeProperties = {
  displayName: 'Extract Rules',
  name: 'extractRules',
  type: 'json',
  default: '{\n  "title": "h1"\n}',
  description:
    'JSON object mapping a field name to a CSS selector (or a rule object). See https://docs.scrapeit.io/products/web-scraping/data-extraction.',
};

const proxyTypeOption: INodeProperties = {
  displayName: 'Proxy Type',
  name: 'proxyType',
  type: 'options',
  options: [
    { name: 'Datacenter', value: 'datacenter', description: 'Fast and cheap' },
    { name: 'Residential', value: 'residential', description: 'Real-ISP IPs for hard targets' },
  ],
  default: 'datacenter',
};

const proxyCountryOption: INodeProperties = {
  displayName: 'Proxy Country',
  name: 'proxyCountry',
  type: 'string',
  default: '',
  placeholder: 'US',
  description: 'Two-letter ISO country code the request exits from',
};

const marketCountryOption: INodeProperties = {
  displayName: 'Market Country',
  name: 'gl',
  type: 'string',
  default: 'us',
  description:
    'Market country, two-letter ISO code. The request runs from an exit in this country.',
};

const languageOption: INodeProperties = {
  displayName: 'Interface Language',
  name: 'hl',
  type: 'string',
  default: 'en',
  description: 'Interface language, e.g. en, de, pt-BR',
};

const includeHtmlOption: INodeProperties = {
  displayName: 'Include HTML',
  name: 'include_html',
  type: 'boolean',
  default: false,
  description: 'Whether to also return the page HTML in the html field',
};

const amazonDomainOption: INodeProperties = {
  displayName: 'Marketplace',
  name: 'domain',
  type: 'options',
  options: [
    'amazon.ca',
    'amazon.co.jp',
    'amazon.co.uk',
    'amazon.com',
    'amazon.com.au',
    'amazon.de',
    'amazon.es',
    'amazon.fr',
    'amazon.in',
    'amazon.it',
  ].map((domain) => ({ name: domain, value: domain })),
  default: 'amazon.com',
};

const jobIdField: INodeProperties = {
  displayName: 'Job ID',
  name: 'jobId',
  type: 'string',
  required: true,
  default: '',
  description: 'ID of the job (a UUID) returned when it was started',
};

export const SCRAPEIT_OPERATIONS: readonly ScrapeitOperation[] = [
  {
    resource: 'webScraping',
    operation: 'scrape',
    name: 'Scrape URL',
    action: 'Scrape a URL',
    description: 'Scrape one page and return its content (POST /api/v1/scrape/web)',
    method: 'POST',
    path: '/api/v1/scrape/web',
    fields: [
      {
        displayName: 'URL',
        name: 'url',
        type: 'string',
        required: true,
        default: '',
        placeholder: 'https://example.com',
        description: 'Public http(s) URL of the page to scrape',
      },
      {
        displayName: 'JS Rendering',
        name: 'jsRendering',
        type: 'options',
        options: [
          {
            name: 'Auto',
            value: 'auto',
            description: 'Plain fetch first, a browser only when the page needs one',
          },
          { name: 'On', value: true, description: 'Always render in a managed browser' },
          { name: 'Off', value: false, description: 'Plain HTTP fetch' },
        ],
        default: 'auto',
      },
    ],
    options: [
      outputFormatOption,
      extractRulesOption,
      proxyTypeOption,
      proxyCountryOption,
      {
        displayName: 'Screenshot',
        name: 'screenshot',
        type: 'boolean',
        default: false,
        description: 'Whether to capture a full-page screenshot file',
      },
    ],
  },
  {
    resource: 'googleSearch',
    operation: 'search',
    name: 'Search',
    action: 'Search Google',
    description: 'Run one Google search and return the parsed results page',
    method: 'GET',
    path: '/api/v1/scrape/google/search',
    fields: [
      {
        displayName: 'Query',
        name: 'q',
        type: 'string',
        required: true,
        default: '',
        description: 'The search query, exactly as typed into Google',
      },
    ],
    options: [
      marketCountryOption,
      languageOption,
      {
        displayName: 'Page',
        name: 'page',
        type: 'number',
        typeOptions: { minValue: 1, maxValue: 10 },
        default: 1,
        description: 'Results page, ten results per page',
      },
      {
        displayName: 'Google Domain',
        name: 'domain',
        type: 'string',
        default: 'google.com',
        description: 'Google host without www, e.g. google.de',
      },
      includeHtmlOption,
      {
        displayName: 'Resolve Links',
        name: 'resolve_links',
        type: 'boolean',
        default: true,
        description: "Whether to turn Google's redirect links into the real result URLs",
      },
      {
        displayName: 'Time Range',
        name: 'time_range',
        type: 'options',
        options: [
          { name: 'Any Time', value: '' },
          { name: 'Past Day', value: 'day' },
          { name: 'Past Hour', value: 'hour' },
          { name: 'Past Month', value: 'month' },
          { name: 'Past Week', value: 'week' },
          { name: 'Past Year', value: 'year' },
        ],
        default: '',
        description: 'Only results published within this period',
      },
    ],
  },
  {
    resource: 'googleMaps',
    operation: 'search',
    name: 'Search Places',
    action: 'Search places on Google Maps',
    description: 'One page of twenty places for a query and area',
    method: 'GET',
    path: '/api/v1/scrape/google/maps/search',
    fields: [
      {
        displayName: 'Query',
        name: 'q',
        type: 'string',
        required: true,
        default: '',
        placeholder: 'coffee shops',
        description: 'What to search for',
      },
    ],
    options: [
      {
        displayName: 'Location',
        name: 'location',
        type: 'string',
        default: '',
        placeholder: 'Austin, TX',
        description: 'City, region or address to search in',
      },
      {
        displayName: 'Map Centre',
        name: 'll',
        type: 'string',
        default: '',
        placeholder: '@40.7455,-74.0083,14z',
        description: 'Map centre and zoom as in a Google Maps URL',
      },
      marketCountryOption,
      languageOption,
      {
        displayName: 'Page',
        name: 'page',
        type: 'number',
        typeOptions: { minValue: 1, maxValue: 6 },
        default: 1,
        description: 'Results page, twenty places per page',
      },
    ],
  },
  {
    resource: 'googleMaps',
    operation: 'place',
    name: 'Get Place',
    action: 'Get a Google Maps place',
    description: 'One place with hours, attributes, photos and top reviews',
    method: 'GET',
    path: '/api/v1/scrape/google/maps/place',
    fields: [
      {
        displayName: 'Place ID',
        name: 'place_id',
        type: 'string',
        default: '',
        description: 'Send exactly one of Place ID, Data ID, CID or URL',
      },
      {
        displayName: 'Data ID',
        name: 'data_id',
        type: 'string',
        default: '',
        description: 'The data_id a search returned',
      },
      {
        displayName: 'CID',
        name: 'cid',
        type: 'string',
        default: '',
        description: 'Decimal customer ID of the place',
      },
      {
        displayName: 'Maps URL',
        name: 'url',
        type: 'string',
        default: '',
        description: 'A long Google Maps place URL; only the place ID is read from it',
      },
    ],
    options: [marketCountryOption, languageOption],
  },
  {
    resource: 'amazon',
    operation: 'search',
    name: 'Search',
    action: 'Search Amazon',
    description: 'One page of Amazon search results',
    method: 'GET',
    path: '/api/v1/scrape/amazon/search',
    fields: [
      {
        displayName: 'Query',
        name: 'q',
        type: 'string',
        required: true,
        default: '',
        description: 'Search query, up to 200 characters',
      },
    ],
    options: [
      amazonDomainOption,
      {
        displayName: 'Page',
        name: 'page',
        type: 'number',
        typeOptions: { minValue: 1, maxValue: 20 },
        default: 1,
      },
      {
        displayName: 'Sort',
        name: 'sort',
        type: 'options',
        options: [
          { name: 'Average Customer Review', value: 'avg_customer_review' },
          { name: 'Best Sellers', value: 'best_sellers' },
          { name: 'Newest', value: 'newest' },
          { name: 'Price: High to Low', value: 'price_high_to_low' },
          { name: 'Price: Low to High', value: 'price_low_to_high' },
          { name: 'Relevance', value: 'relevance' },
        ],
        default: 'relevance',
      },
      includeHtmlOption,
    ],
  },
  {
    resource: 'amazon',
    operation: 'product',
    name: 'Get Product',
    action: 'Get an Amazon product',
    description: 'One product page by ASIN or URL',
    method: 'GET',
    path: '/api/v1/scrape/amazon/product',
    fields: [
      {
        displayName: 'ASIN',
        name: 'asin',
        type: 'string',
        default: '',
        placeholder: 'B08G84P8ZX',
        description: 'Ten-character product ID. Send either ASIN or URL.',
      },
      {
        displayName: 'Product URL',
        name: 'url',
        type: 'string',
        default: '',
        placeholder: 'https://www.amazon.de/dp/B08G84P8ZX',
        description: 'Product page URL on a supported marketplace. Send either ASIN or URL.',
      },
    ],
    options: [amazonDomainOption, includeHtmlOption],
  },
  {
    resource: 'crawler',
    operation: 'start',
    name: 'Start Crawl',
    action: 'Start a website crawl',
    description: 'Start a crawler job from seed URLs; poll it with Get Status',
    method: 'POST',
    path: '/api/v1/scrapers/crawler/jobs',
    listParameters: ['urls', 'includePaths', 'excludePaths'],
    fields: [
      {
        displayName: 'Seed URLs',
        name: 'urls',
        type: 'string',
        required: true,
        default: '',
        placeholder: 'https://example.com/',
        description:
          'One seed URL per line. A comma before another http(s) URL also separates seeds. Use an array for URLs containing that sequence.',
      },
    ],
    options: [
      {
        displayName: 'Idempotency Key',
        name: 'idempotencyKey',
        type: 'string',
        default: '',
        description:
          'Map a unique source event ID to reuse the crawl when retrying the entire workflow. Node retries within an execution get a key automatically.',
      },
      {
        displayName: 'Max Depth',
        name: 'maxDepth',
        type: 'number',
        typeOptions: { minValue: 0, maxValue: 10 },
        default: 1,
        description: 'Link depth from the seeds (0 = seeds only)',
      },
      {
        displayName: 'Page Limit',
        name: 'limit',
        type: 'number',
        typeOptions: { minValue: 1, maxValue: 10000 },
        default: 50,
        description: 'Max number of results to return',
      },
      {
        displayName: 'Include Paths',
        name: 'includePaths',
        type: 'string',
        default: '',
        placeholder: '/blog/*',
        description: 'Only URLs matching these path patterns are crawled (comma-separated)',
      },
      {
        displayName: 'Exclude Paths',
        name: 'excludePaths',
        type: 'string',
        default: '',
        placeholder: '/blog/tag/*',
        description: 'URLs matching these path patterns are skipped (comma-separated)',
      },
      outputFormatOption,
      {
        displayName: 'JS Rendering',
        name: 'jsRendering',
        type: 'boolean',
        default: false,
        description: 'Whether to render pages in the managed browser',
      },
      extractRulesOption,
      proxyTypeOption,
      proxyCountryOption,
    ],
  },
  {
    resource: 'crawler',
    operation: 'getStatus',
    name: 'Get Status',
    action: 'Get crawl status',
    description: 'Crawler job status, counters and result files',
    method: 'GET',
    path: '/api/v1/scrapers/jobs/{jobId}',
    fields: [jobIdField],
    options: [],
  },
  {
    resource: 'job',
    operation: 'get',
    name: 'Get',
    action: 'Get a job',
    description: 'Status and details of any job or API request from the unified jobs list',
    method: 'GET',
    path: '/api/v1/jobs/{jobId}',
    fields: [jobIdField],
    options: [],
  },
];

export function findScrapeitOperation(
  resource: string,
  operation: string,
): ScrapeitOperation | undefined {
  return SCRAPEIT_OPERATIONS.find(
    (candidate) => candidate.resource === resource && candidate.operation === operation,
  );
}
