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

describe('data-asset-src preservation tests', () => {
  it('preserves data-asset-src on img, picture>img, interned, and external images', async () => {
    const mediaHash = '1234567890abcdef1234567890abcdef12345678';
    const internedHash = 'abcdef1234567890abcdef1234567890abcdef12';
    const html = '<html><body><main><div>'
      + `<p><img src="./media_${mediaHash}.webp#width=800&amp;height=600" alt="already interned" `
      + 'data-asset-src="urn:aaid:aem:already-interned"></p>'
      + '<p><picture><img src="https://source.example.com/hero.jpg" alt="uploaded" '
      + 'data-asset-src="urn:aaid:aem:uploaded-hero"></picture></p>'
      + '<p><picture><img src="https://delivery.adobeaemcloud.com/adobe/assets/urn:aaid:aem:ext/as/banner.avif" '
      + 'alt="external" data-asset-src="https://assets.example.com/banner (1).avif?q=80#crop=1"></picture></p>'
      + '<p><img src="https://source.example.com/broken.jpg" alt="broken" '
      + 'data-asset-src="urn:aaid:aem:broken"></p>'
      + '<p><img src="about:error" alt="errored" data-asset-src="urn:aaid:aem:errored"></p>'
      + '</div></main></body></html>';

    const processedUrls = [];
    const mediaHandler = {
      getBlob: async (url) => {
        processedUrls.push(url);
        if (url === 'https://source.example.com/broken.jpg') {
          return null;
        }
        return { uri: `./media_${internedHash}.webp#width=1200&height=800` };
      },
    };

    const md = await html2md(html, {
      log: console,
      url: 'https://api.aem.live/org/sites/site/source/doc.html',
      mediaHandler,
      imageFilter: (u) => !u.startsWith('https://delivery.adobeaemcloud.com/'),
    });

    // mediaHandler must receive clean source URLs without #asset-src=...
    assert.deepStrictEqual(processedUrls, [
      'https://source.example.com/hero.jpg',
      'https://source.example.com/broken.jpg',
    ]);

    const expected = [
      '![already interned][image0]',
      '',
      '![uploaded][image1]',
      '',
      '![external][image2]',
      '',
      '![broken][image3]',
      '',
      '![errored][image3]',
      '',
      `[image0]: ./media_${mediaHash}.webp#width=800\\&height=600\\&asset-src=urn%3Aaaid%3Aaem%3Aalready-interned`,
      '',
      `[image1]: ./media_${internedHash}.webp#width=1200\\&height=800\\&asset-src=urn%3Aaaid%3Aaem%3Auploaded-hero`,
      '',
      '[image2]: https://delivery.adobeaemcloud.com/adobe/assets/urn:aaid:aem:ext/as/banner.avif'
      + '#asset-src=https%3A%2F%2Fassets.example.com%2Fbanner%20\\(1\\).avif%3Fq%3D80%23crop%3D1',
      '',
      '[image3]: about:error',
    ].join('\n');

    assert.strictEqual(md.trim(), expected);
  });

  it('ignores empty image src and non-interned images preserve data-asset-src without mediaHandler', async () => {
    const html = '<html><body><main><div>'
      + '<p><img src="" alt="empty" data-asset-src="urn:aaid:aem:empty"></p>'
      + '<p><img src="https://example.com/img.png" alt="plain" '
      + 'data-asset-src=\'{"repo":"aem","path":"/dam/hero (1).png"}\'></p>'
      + '</div></main></body></html>';

    const md = await html2md(html, {
      log: console,
      url: 'https://example.com/doc.html',
    });

    const expected = [
      '![empty][image0]',
      '',
      '![plain][image1]',
      '',
      '[image0]: <>',
      '',
      '[image1]: https://example.com/img.png#asset-src=%7B%22repo%22%3A%22aem%22%2C'
      + '%22path%22%3A%22%2Fdam%2Fhero%20\\(1\\).png%22%7D',
    ].join('\n');

    assert.strictEqual(md.trim(), expected);
  });

  it('deduplicates mediaHandler uploads while keeping distinct data-asset-src values', async () => {
    const html = '<html><body><main><div>'
      + '<p><img src="https://source.example.com/shared.png" alt="first" data-asset-src="urn:aaid:aem:one"></p>'
      + '<p><img src="https://source.example.com/shared.png" alt="second" data-asset-src="urn:aaid:aem:two"></p>'
      + '<p><img src="https://source.example.com/shared.png" alt="third" data-asset-src="urn:aaid:aem:one"></p>'
      + '</div></main></body></html>';

    const processedUrls = [];
    const mediaHandler = {
      getBlob: async (url) => {
        processedUrls.push(url);
        return { uri: './media_shared.png#width=400&height=300' };
      },
    };

    const md = await html2md(html, {
      log: console,
      url: 'https://example.com/doc.html',
      mediaHandler,
    });

    assert.deepStrictEqual(processedUrls, ['https://source.example.com/shared.png']);
    const expected = [
      '![first][image0]',
      '',
      '![second][image1]',
      '',
      '![third][image0]',
      '',
      '[image0]: ./media_shared.png#width=400\\&height=300\\&asset-src=urn%3Aaaid%3Aaem%3Aone',
      '',
      '[image1]: ./media_shared.png#width=400\\&height=300\\&asset-src=urn%3Aaaid%3Aaem%3Atwo',
    ].join('\n');

    assert.strictEqual(md.trim(), expected);
  });

  it('preserves data-asset-src on links with no fragment, key=val, bare anchor, and opaque values', async () => {
    const jsonDescriptor = '{"repo":"author.adobeaemcloud.com","path":"/content/dam/doc (final).pdf"}';
    const html = '<html><body><main><div>'
      + '<p><a href="https://example.com/guide.pdf" data-asset-src="urn:aaid:aem:pdf-1">Guide</a></p>'
      + '<p><a href="https://example.com/guide.pdf#page=2" '
      + 'data-asset-src="https://assets.example.com/guide (v2).pdf?dl=1&amp;ref=a#p=2">Page 2</a></p>'
      + `<p><a href="https://example.com/page#section-1" data-asset-src='${jsonDescriptor}'>Section 1</a></p>`
      + '<p><a href="https://example.com/doc.pdf#page=3&amp;asset-src=stale" '
      + 'data-asset-src="urn:aaid:aem:fresh">Replaced</a></p>'
      + '<p><a href="#" data-asset-src="urn:aaid:aem:top">Top</a></p>'
      + '<p><a href="https://example.com/wrapper" data-asset-src="urn:aaid:aem:link">'
      + '<picture><img src="https://example.com/thumb.png" alt="thumb" '
      + 'data-asset-src="urn:aaid:aem:img"></picture></a></p>'
      + '<p><a data-asset-src="urn:aaid:aem:no-href">No Href</a></p>'
      + '</div></main></body></html>';

    const md = await html2md(html, {
      log: console,
      url: 'https://example.com/doc.html',
    });

    const expected = [
      '[Guide](https://example.com/guide.pdf#asset-src=urn%3Aaaid%3Aaem%3Apdf-1)',
      '',
      '[Page 2](https://example.com/guide.pdf#page=2\\&asset-src='
      + 'https%3A%2F%2Fassets.example.com%2Fguide%20\\(v2\\).pdf%3Fdl%3D1%26ref%3Da%23p%3D2)',
      '',
      '[Section 1](https://example.com/page#section-1\\&asset-src='
      + '%7B%22repo%22%3A%22author.adobeaemcloud.com%22%2C'
      + '%22path%22%3A%22%2Fcontent%2Fdam%2Fdoc%20\\(final\\).pdf%22%7D)',
      '',
      '[Replaced](https://example.com/doc.pdf#page=3\\&asset-src=urn%3Aaaid%3Aaem%3Afresh)',
      '',
      '[Top](#\\&asset-src=urn%3Aaaid%3Aaem%3Atop)',
      '',
      '[![thumb][image0]](https://example.com/wrapper#asset-src=urn%3Aaaid%3Aaem%3Alink)',
      '',
      '[No Href]()',
      '',
      '[image0]: https://example.com/thumb.png#asset-src=urn%3Aaaid%3Aaem%3Aimg',
    ].join('\n');

    assert.strictEqual(md.trim(), expected);
  });

  it('produces byte-for-byte identical output when data-asset-src is absent or blank', async () => {
    const baselineHtml = '<html><body><main><div>'
      + '<p><picture><img src="./media_1234.webp#width=800&amp;height=600" alt="pic"></picture></p>'
      + '<p><a href="https://example.com/page#section-1">Link</a></p>'
      + '<p><a href="https://example.com/doc.pdf">https://example.com/doc.pdf</a></p>'
      + '</div></main></body></html>';

    const blankAttrHtml = '<html><body><main><div>'
      + '<p><picture><img src="./media_1234.webp#width=800&amp;height=600" alt="pic" '
      + 'data-asset-src="   "></picture></p>'
      + '<p><a href="https://example.com/page#section-1" data-asset-src="">Link</a></p>'
      + '<p><a href="https://example.com/doc.pdf" data-asset-src>https://example.com/doc.pdf</a></p>'
      + '</div></main></body></html>';

    const baselineMd = await html2md(baselineHtml, {
      log: console,
      url: 'https://example.com/doc.html',
    });
    const blankAttrMd = await html2md(blankAttrHtml, {
      log: console,
      url: 'https://example.com/doc.html',
    });

    assert.strictEqual(blankAttrMd, baselineMd);
  });
});
