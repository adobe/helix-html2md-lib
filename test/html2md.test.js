/*
 * Copyright 2019 Adobe. All rights reserved.
 * This file is licensed to you under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License. You may obtain a copy
 * of the License at http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software distributed under
 * the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
 * OF ANY KIND, either express or implied. See the License for the specific language
 * governing permissions and limitations under the License.
 */

import assert from 'assert';
import { readFile } from 'fs/promises';
import { resolve } from 'path';
import { classNameToBlockType, html2md } from '../src/html2md.js';
import { Nock } from './utils.js';

async function test(spec, opts = {}) {
  const html = await readFile(resolve(__testdir, 'fixtures', `${spec}.html`), 'utf-8');
  const actual = await html2md(html, {
    log: console,
    url: spec,
    ...opts,
  });
  const expected = await readFile(resolve(__testdir, 'fixtures', `${spec}.md`), 'utf-8');
  assert.strictEqual(actual.trim(), expected.trim());
}

describe('html2md Tests', () => {
  let nock;
  beforeEach(() => {
    nock = new Nock().env();
  });

  afterEach(() => {
    nock.done();
  });

  it('convert a simple html', async () => {
    await test('simple');
  });

  it('ignores content outside main', async () => {
    await test('no-main');
  });

  it('ignores non-block divs', async () => {
    await test('no-blocks');
  });

  it('converts empty block divs', async () => {
    await test('empty-block');
  });

  it('converts a document with default-content', async () => {
    await test('default-content');
  });

  it('converts a document with blocks', async () => {
    await test('blocks');
  });

  it('converts a document with blocks with colspans', async () => {
    await test('blocks-with-colspan');
  });

  it('converts a document with blocks with alignment correctly', async () => {
    await test('blocks-with-alignment');
  });

  it('replaces unsafe urls and keeps html in text escaped', async () => {
    await test('unsafe-urls');
  });

  it('converts a document with multiple sections', async () => {
    await test('multiple-sections');
  });

  it('converts a document with code block and tabs correctly', async () => {
    await test('codeblock');
  });

  it('convert a document with icons', async () => {
    await test('icons');
  });

  it('convert a document with blocks containing tables', async () => {
    await test('block-with-table');
  });

  it('convert a document with images', async () => {
    const processedUrls = [];
    const mediaHandler = {
      getBlob: async (url) => {
        processedUrls.push(url);
        return { uri: url };
      },
    };
    await test('images', {
      mediaHandler,
      url: 'https://api.aem.live/org/sites/site/source/document.html',
    });
  });

  it('convert a document with underling, sub-, and superscript', async () => {
    await test('sub-sup-u');
  });

  it('convert a document with headline and soft breaks correctly', async () => {
    await test('breaks-in-headings');
  });

  it('convert a document with self-closing breaks correctly', async () => {
    await test('self-closing-breaks');
  });

  it('convert a document with json-ld script tags correctly', async () => {
    await test('json-ld');
  });

  it('keeps escaped angle brackets in JSON-LD metadata', async () => {
    const html = '<html><head><script type="application/ld+json">{"x":"\\u003c/script\\u003e"}</script></head><body><main><div><h1>Title</h1></div></main></body></html>';
    const markdown = await html2md(html, { log: console, url: 'json-ld' });

    assert.ok(markdown.includes('\\u003c'));
    assert.ok(!markdown.includes('</script>'));
  });

  it('convert a document with a large json-ld script tags correctly', async () => {
    await test('json-ld-too-large', { maxMetadataSize: 256_000 });
  });

  it('ignores empty json-ld script tags', async () => {
    await test('json-ld-empty');
  });

  it('throws meaningful error when json-ld is invalid', async () => {
    await assert.rejects(() => test('json-ld-invalid'), Error('invalid json-ld'));
  });

  it('throws meaningful error when json-ld is too large', async () => {
    await assert.rejects(() => test('json-ld-too-large'), Error('metadata size limit exceeded'));
  });

  it('convert a document with meta names and properties correctly', async () => {
    await test('meta-tags');
  });

  it('convert a document with html lang correctly', async () => {
    await test('meta-tags-htmllang');
  });

  it('convert a document with hreflang links correctly', async () => {
    await test('meta-tags-hreflang');
  });

  it('convert a document with external assets correctly', async () => {
    await test('external-assets');
  });

  it('imageFilter option skips filtered images from mediaHandler', async () => {
    const html = '<html><body><main><div>'
      + '<img src="https://keep.com/image.jpg">'
      + '<img src="https://skip.com/image.jpg">'
      + '</div></main></body></html>';
    const processedUrls = [];
    const mediaHandler = {
      getBlob: async (url) => {
        processedUrls.push(url);
        return { uri: url };
      },
    };
    await html2md(html, {
      log: console,
      url: 'https://example.com',
      mediaHandler,
      imageFilter: (url) => !url.startsWith('https://skip.com/'),
    });
    assert.deepStrictEqual(processedUrls, ['https://keep.com/image.jpg']);
  });

  it('externalImageUrlPrefixes backward compat skips matched images (array)', async () => {
    const html = '<html><body><main><div>'
      + '<img src="https://keep.com/image.jpg">'
      + '<img src="https://skip.com/image.jpg">'
      + '</div></main></body></html>';
    const processedUrls = [];
    const mediaHandler = {
      getBlob: async (url) => {
        processedUrls.push(url);
        return { uri: url };
      },
    };
    await html2md(html, {
      log: console,
      url: 'https://example.com',
      mediaHandler,
      externalImageUrlPrefixes: ['https://skip.com/'],
    });
    assert.deepStrictEqual(processedUrls, ['https://keep.com/image.jpg']);
  });

  it('externalImageUrlPrefixes backward compat skips matched images (string)', async () => {
    const html = '<html><body><main><div>'
      + '<img src="https://keep.com/image.jpg">'
      + '<img src="https://skip.com/image.jpg">'
      + '</div></main></body></html>';
    const processedUrls = [];
    const mediaHandler = {
      getBlob: async (url) => {
        processedUrls.push(url);
        return { uri: url };
      },
    };
    await html2md(html, {
      log: console,
      url: 'https://example.com',
      mediaHandler,
      externalImageUrlPrefixes: 'https://skip.com/',
    });
    assert.deepStrictEqual(processedUrls, ['https://keep.com/image.jpg']);
  });

  it('does NOT exempt Adobe Assets/Dynamic Media URLs used as regular body images', async () => {
    // the exemption is scoped to page-metadata images only (see next test) - a body
    // image using the same kind of URL keeps today's exact rehosting behavior.
    const html = '<html><body><main><div>'
      + '<img src="https://delivery-p123-e456.adobeaemcloud.com/adobe/assets/urn:aaid:aem:12345/as/foo.jpg">'
      + '<img src="https://s7ap1.scene7.com/is/image/mycompany/bar">'
      + '<img src="https://keep.com/image.jpg">'
      + '</div></main></body></html>';
    const processedUrls = [];
    const mediaHandler = {
      getBlob: async (url) => {
        processedUrls.push(url);
        return { uri: url };
      },
    };
    // deliberately no imageFilter / externalImageUrlPrefixes passed
    await html2md(html, {
      log: console,
      url: 'https://example.com',
      mediaHandler,
    });
    assert.deepStrictEqual(processedUrls, [
      'https://delivery-p123-e456.adobeaemcloud.com/adobe/assets/urn:aaid:aem:12345/as/foo.jpg',
      'https://s7ap1.scene7.com/is/image/mycompany/bar',
      'https://keep.com/image.jpg',
    ]);
  });

  it('preserves an Adobe Assets/Dynamic Media URL used as og:image, without any filter configured', async () => {
    const html = '<html><head>'
      + '<meta property="og:image" content="https://delivery-p123-e456.adobeaemcloud.com/adobe/assets/urn:aaid:aem:67890/as/hero.jpg">'
      + '</head><body><main><div><h1>Hello</h1></div></main></body></html>';
    const processedUrls = [];
    const mediaHandler = {
      getBlob: async (url) => {
        processedUrls.push(url);
        return { uri: url };
      },
    };
    // deliberately no imageFilter / externalImageUrlPrefixes passed
    const md = await html2md(html, {
      log: console,
      url: 'https://example.com',
      mediaHandler,
    });
    assert.deepStrictEqual(processedUrls, []);
    assert.ok(md.includes('https://delivery-p123-e456.adobeaemcloud.com/adobe/assets/urn:aaid:aem:67890/as/hero.jpg'));
  });

  it('convert nested tables', async () => {
    await test('tables');
  });
});

describe('className to block type tests', () => {
  it('simple', () => {
    assert.strictEqual(classNameToBlockType(['foo']), 'Foo');
  });

  it('single option', () => {
    assert.strictEqual(classNameToBlockType(['foo', 'bar']), 'Foo (bar)');
  });

  it('multiple options', () => {
    assert.strictEqual(classNameToBlockType(['foo', 'bar', 'green']), 'Foo (bar, green)');
  });

  it('multiple wide options', () => {
    assert.strictEqual(classNameToBlockType(['foo', 'super-wide', 'dark-green']), 'Foo (super wide, dark green)');
  });

  it('several words', () => {
    assert.strictEqual(classNameToBlockType(['section-metadata']), 'Section Metadata');
  });

  it('several words and options', () => {
    assert.strictEqual(classNameToBlockType(['foo-bar', 'super-wide', 'dark-green']), 'Foo Bar (super wide, dark green)');
  });
});
