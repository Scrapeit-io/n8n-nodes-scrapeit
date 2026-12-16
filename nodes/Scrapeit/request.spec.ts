import { describe, expect, it } from 'vitest';

import { findScrapeitOperation, SCRAPEIT_OPERATIONS } from './operations';
import { buildScrapeitRequest, ScrapeitParameterError } from './request';

import type { ScrapeitOperation } from './operations';

function operation(resource: string, operationName: string): ScrapeitOperation {
  const found = findScrapeitOperation(resource, operationName);

  if (found === undefined) {
    throw new Error(`Missing operation ${resource}.${operationName}`);
  }

  return found;
}

describe('buildScrapeitRequest', () => {
  it('should send every Scrape URL parameter in the JSON body with the API names', () => {
    const request = buildScrapeitRequest(operation('webScraping', 'scrape'), {
      url: ' https://example.com/page ',
      jsRendering: 'auto',
      outputFormat: ['html', 'markdown'],
      extractRules: '{ "title": "h1", "price": { "selector": ".price" } }',
      proxyType: 'residential',
      proxyCountry: 'de',
      screenshot: true,
    });

    expect(request).toEqual({
      method: 'POST',
      url: '/api/v1/scrape/web',
      body: {
        url: 'https://example.com/page',
        jsRendering: 'auto',
        outputFormat: ['html', 'markdown'],
        extractRules: { title: 'h1', price: { selector: '.price' } },
        proxyType: 'residential',
        proxyCountry: 'de',
        screenshot: true,
      },
    });
  });

  it('should keep explicit false values such as JS rendering off', () => {
    const request = buildScrapeitRequest(operation('webScraping', 'scrape'), {
      url: 'https://example.com',
      jsRendering: false,
      screenshot: false,
    });

    expect(request.body).toEqual({
      url: 'https://example.com',
      jsRendering: false,
      screenshot: false,
    });
  });

  it('should leave out empty optional parameters so the API applies its defaults', () => {
    const request = buildScrapeitRequest(operation('webScraping', 'scrape'), {
      url: 'https://example.com',
      jsRendering: 'auto',
      proxyCountry: '  ',
      extractRules: '{}',
      outputFormat: [],
    });

    expect(request.body).toEqual({ url: 'https://example.com', jsRendering: 'auto' });
  });

  it.each([
    ['{ "title": ', 'must be valid JSON'],
    ['["h1"]', 'must be a JSON object'],
    ['"h1"', 'must be a JSON object'],
  ])('should reject extract rules %s before sending a request', (extractRules, message) => {
    expect(() =>
      buildScrapeitRequest(operation('webScraping', 'scrape'), {
        url: 'https://example.com',
        extractRules,
      }),
    ).toThrow(new ScrapeitParameterError(`Parameter "extractRules" ${message}`));
  });

  it('should accept extract rules an expression already parsed into an object', () => {
    const request = buildScrapeitRequest(operation('webScraping', 'scrape'), {
      url: 'https://example.com',
      extractRules: { title: 'h1' },
    });

    expect(request.body).toEqual({ url: 'https://example.com', extractRules: { title: 'h1' } });
  });

  it('should send Google Search parameters as the query string', () => {
    const request = buildScrapeitRequest(operation('googleSearch', 'search'), {
      q: 'beste kaffeemaschine',
      gl: 'de',
      hl: 'de',
      page: 2,
      domain: 'google.de',
      include_html: false,
      resolve_links: true,
    });

    expect(request).toEqual({
      method: 'GET',
      url: '/api/v1/scrape/google/search',
      qs: {
        q: 'beste kaffeemaschine',
        gl: 'de',
        hl: 'de',
        page: 2,
        domain: 'google.de',
        include_html: false,
        resolve_links: true,
      },
    });
  });

  it('should send only the Google Maps place identifier that was filled in', () => {
    const request = buildScrapeitRequest(operation('googleMaps', 'place'), {
      place_id: 'ChIJKxa8FmW1RIYRnDlOJujvQjo',
      data_id: '',
      cid: '',
      url: '',
      gl: 'us',
    });

    expect(request).toEqual({
      method: 'GET',
      url: '/api/v1/scrape/google/maps/place',
      qs: { place_id: 'ChIJKxa8FmW1RIYRnDlOJujvQjo', gl: 'us' },
    });
  });

  it('should map Google Maps search and Amazon operations to their endpoints', () => {
    expect(
      buildScrapeitRequest(operation('googleMaps', 'search'), {
        q: 'coffee shops',
        location: 'Austin, TX',
        page: 1,
      }),
    ).toEqual({
      method: 'GET',
      url: '/api/v1/scrape/google/maps/search',
      qs: { q: 'coffee shops', location: 'Austin, TX', page: 1 },
    });
    expect(
      buildScrapeitRequest(operation('amazon', 'search'), {
        q: 'usb c cable',
        domain: 'amazon.de',
        sort: 'price_low_to_high',
      }),
    ).toEqual({
      method: 'GET',
      url: '/api/v1/scrape/amazon/search',
      qs: { q: 'usb c cable', domain: 'amazon.de', sort: 'price_low_to_high' },
    });
    expect(
      buildScrapeitRequest(operation('amazon', 'product'), { asin: 'B08G84P8ZX', url: '' }),
    ).toEqual({ method: 'GET', url: '/api/v1/scrape/amazon/product', qs: { asin: 'B08G84P8ZX' } });
  });

  it('preserves a saved crawl limit and omits the option when unset', () => {
    const start = operation('crawler', 'start');
    const urls = ['https://example.com'];

    expect(start.options.find((item) => item.name === 'limit')?.default).toBe(50);
    expect(buildScrapeitRequest(start, { urls, limit: 100 }).body).toEqual({ urls, limit: 100 });
    expect(buildScrapeitRequest(start, { urls }).body).toEqual({ urls });
  });

  it('should split crawler seed URLs and path patterns into arrays', () => {
    const request = buildScrapeitRequest(operation('crawler', 'start'), {
      urls: 'https://example.com/, https://example.com/blog\nhttps://example.com/docs,',
      maxDepth: 2,
      limit: 500,
      includePaths: '/blog/*',
      excludePaths: '',
      jsRendering: false,
      proxyType: 'datacenter',
    });

    expect(request).toEqual({
      method: 'POST',
      url: '/api/v1/scrapers/crawler/jobs',
      body: {
        urls: ['https://example.com/', 'https://example.com/blog', 'https://example.com/docs'],
        maxDepth: 2,
        limit: 500,
        includePaths: ['/blog/*'],
        jsRendering: false,
        proxyType: 'datacenter',
      },
    });
  });

  it('keeps commas inside seed paths and queries and accepts explicit URL arrays', () => {
    const seeds = ['https://example.com/a,b?ids=1,2', 'https://other.example/?ids=3,4'];
    const crawl = operation('crawler', 'start');
    for (const urls of [seeds.join(','), seeds.join(', '), seeds.join('\r\n'), seeds]) {
      expect(buildScrapeitRequest(crawl, { urls }).body?.urls).toEqual(seeds);
    }
    const urls = ['https://example.com/?targets=https://one.test,https://two.test'];
    expect(buildScrapeitRequest(crawl, { urls }).body?.urls).toEqual(urls);
  });

  it('should put the job id into the path, URL-encoded, and not into the query', () => {
    expect(
      buildScrapeitRequest(operation('job', 'get'), {
        jobId: ' 0f8fad5b-d9cb-469f-a165-70867728950e ',
      }),
    ).toEqual({ method: 'GET', url: '/api/v1/jobs/0f8fad5b-d9cb-469f-a165-70867728950e' });
    expect(buildScrapeitRequest(operation('crawler', 'getStatus'), { jobId: 'a/b' })).toEqual({
      method: 'GET',
      url: '/api/v1/scrapers/jobs/a%2Fb',
    });
  });

  it('should refuse to build a job request without a job id', () => {
    expect(() => buildScrapeitRequest(operation('job', 'get'), { jobId: '' })).toThrow(
      new ScrapeitParameterError('Parameter "jobId" is required'),
    );
  });

  it.each(SCRAPEIT_OPERATIONS.map((entry) => [`${entry.resource}.${entry.operation}`, entry]))(
    'should build %s from its own field defaults plus a value for each required field',
    (_label, entry) => {
      const parameters = Object.fromEntries(
        entry.fields.map((field) => [
          field.name,
          field.required === true ? 'value' : field.default,
        ]),
      );

      const request = buildScrapeitRequest(entry, parameters);

      expect(request.method).toBe(entry.method);
      expect(request.url.startsWith('/api/v1/')).toBe(true);
    },
  );
});
