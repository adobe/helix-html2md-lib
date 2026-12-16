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
import { MediaHandler } from '@adobe/helix-mediahandler';
import { classNameToBlockType, html2md } from '../src/html2md.js';
import { Nock } from './utils.js';

async function test(spec, opts = {}) {
  const html = await readFile(resolve(__testdir, 'fixtures', `${spec}.html`), 'utf-8');
  const { md, media } = await html2md(html, {
    log: console,
    url: spec,
    ...opts,
  });
  const expected = await readFile(resolve(__testdir, 'fixtures', `${spec}.md`), 'utf-8');
  assert.strictEqual(md.trim(), expected.trim());
  return media;
}

function createStorageBucket() {
  const blobs = new Map();
  return {
    bucket: 'helix-media-bus',
    head: async (key) => (blobs.has(key) ? { metadata: blobs.get(key) } : null),
    put: async (key, data, contentType, meta) => {
      blobs.set(key, meta);
    },
  };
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
    const media = await test('no-main');
    assert.deepStrictEqual(media, []);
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
    const media = await test('blocks');
    assert.deepStrictEqual(media, [
      { uri: './media_11150c400cabf67c6baeb1d92d2adf99ab8941fb7.png?width=750&format=png&optimize=medium', hash: '11150c400cabf67c6baeb1d92d2adf99ab8941fb7', uploaded: false },
      { uri: './media_102865949ac0b99cb9d73fe618ef550baa6736c1c.png?width=750&format=png&optimize=medium', hash: '102865949ac0b99cb9d73fe618ef550baa6736c1c', uploaded: false },
      { uri: './media_19c6083921baecadc2b3e9bbfeef786934a3997ba.png?width=750&format=png&optimize=medium', hash: '19c6083921baecadc2b3e9bbfeef786934a3997ba', uploaded: false },
      { uri: './media_17e5bea57c976d30ae9c77e8cb0b5863cc5882f81.png?width=750&format=png&optimize=medium', hash: '17e5bea57c976d30ae9c77e8cb0b5863cc5882f81', uploaded: false },
      { uri: './media_1748ef54e01ead0d3a8f5b24f7dc3ae3ab40de9e6.png?width=750&format=png&optimize=medium', hash: '1748ef54e01ead0d3a8f5b24f7dc3ae3ab40de9e6', uploaded: false },
      { uri: './media_1d880e70c58ce53f10feeddfa2ddb0df91c27f6ad.png?width=750&format=png&optimize=medium', hash: '1d880e70c58ce53f10feeddfa2ddb0df91c27f6ad', uploaded: false },
      { uri: './media_1b8ff9e1931834386254be2c49c4424210fb0988c.png?width=750&format=png&optimize=medium', hash: '1b8ff9e1931834386254be2c49c4424210fb0988c', uploaded: false },
      { uri: './media_1b5d4ed769249aadccd584894ceff3b1b0439747e.png?width=750&format=png&optimize=medium', hash: '1b5d4ed769249aadccd584894ceff3b1b0439747e', uploaded: false },
      { uri: 'https://www.hlx.live/media_112ad8fa392b52f2190d63f2017dd605ad4d4d13c.png?width=1200&format=pjpg&optimize=medium', hash: '112ad8fa392b52f2190d63f2017dd605ad4d4d13c', uploaded: false },
    ]);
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
      getUploadedImages: () => [],
    };
    const media = await test('images', {
      mediaHandler,
      url: 'https://api.aem.live/org/sites/site/source/document.html',
    });
    assert.deepStrictEqual(media, [
      { uri: 'https://images.dummy.com/300.png', uploaded: false },
      { uri: 'https://api.aem.live/absolute.png', uploaded: false },
      { uri: 'https://api.aem.live/org/sites/site/source/relative.png', uploaded: false },
      { uri: 'https://api.aem.live/missing.png', uploaded: false },
      { uri: 'https://about:error', uploaded: false },
      { uri: 'https://api.aem.live/adobe/assets/urn:aaid:aem:abcd', uploaded: false },
      { uri: './media_12345.png', hash: '12345', uploaded: false },
      { uri: 'https://api.aem.live/meta-image.png', uploaded: false },
    ]);
  });

  it('convert a document with media bus images', async () => {
    nock('https://images.dummy.com')
      .get('/300.png')
      .replyWithFile(200, resolve(__testdir, 'fixtures', '300.png'), {
        'content-type': 'image/png',
      });
    const mediaHandler = new MediaHandler({
      storageBucket: createStorageBucket(),
      owner: 'org',
      repo: 'site',
      ref: 'main',
      contentBusId: 'media-bus',
      log: console,
      noCache: true,
      relativeMediaUri: true,
    });
    // only the uploaded image counts toward maxImages
    const media = await test('media-bus', {
      mediaHandler,
      externalImageUrlPrefixes: ['https://main--site--org.aem.page/', 'https://example.com/adobe/assets/'],
      maxImages: 1,
    });
    assert.deepStrictEqual(media, [
      {
        uri: './media_1abc.jpg#width=800&height=600',
        hash: '1abc',
        width: '800',
        height: '600',
        uploaded: false,
      },
      { uri: './media_1def.png', hash: '1def', uploaded: false },
      { uri: 'https://main--site--org.aem.page/media_1fed.png?width=750&format=png', hash: '1fed', uploaded: false },
      { uri: 'https://example.com/adobe/assets/urn:aaid:aem:1234', uploaded: false },
      {
        uri: './media_1c2e2c6c049ccf4b583431e14919687f3a39cc227.png#width=300&height=300',
        hash: '1c2e2c6c049ccf4b583431e14919687f3a39cc227',
        contentType: 'image/png',
        width: '300',
        height: '300',
        originalUri: 'https://images.dummy.com/300.png',
        uploaded: true,
      },
      {
        uri: './media_1cab.png#width=100&height=100',
        hash: '1cab',
        width: '100',
        height: '100',
        uploaded: false,
      },
      {
        uri: './media_1bad.jpg#width=1200&height=630',
        hash: '1bad',
        width: '1200',
        height: '630',
        uploaded: false,
      },
    ]);
  });

  it('lists the media of a document with media bus images without a media handler', async () => {
    const html = await readFile(resolve(__testdir, 'fixtures', 'media-bus.html'), 'utf-8');
    const { media } = await html2md(html, { log: console, url: 'media-bus' });
    assert.deepStrictEqual(media, [
      {
        uri: './media_1abc.jpg#width=800&height=600',
        hash: '1abc',
        width: '800',
        height: '600',
        uploaded: false,
      },
      { uri: './media_1def.png', hash: '1def', uploaded: false },
      { uri: 'https://main--site--org.aem.page/media_1fed.png?width=750&format=png', hash: '1fed', uploaded: false },
      { uri: 'https://example.com/adobe/assets/urn:aaid:aem:1234', uploaded: false },
      { uri: 'https://images.dummy.com/300.png', uploaded: false },
      {
        uri: './media_1cab.png#width=100&height=100',
        hash: '1cab',
        width: '100',
        height: '100',
        uploaded: false,
      },
      {
        uri: './media_1bad.jpg#width=1200&height=630',
        hash: '1bad',
        width: '1200',
        height: '630',
        uploaded: false,
      },
    ]);
  });

  it('lists an uploaded image with the url of its first media bus reference', async () => {
    nock('https://images.dummy.com')
      .get('/300.png')
      .replyWithFile(200, resolve(__testdir, 'fixtures', '300.png'), {
        'content-type': 'image/png',
      });
    const mediaHandler = new MediaHandler({
      storageBucket: createStorageBucket(),
      owner: 'org',
      repo: 'site',
      ref: 'main',
      contentBusId: 'media-first-ref',
      log: console,
      noCache: true,
      relativeMediaUri: true,
    });
    const html = '<html><body><main><div>'
      + '<img src="./media_1c2e2c6c049ccf4b583431e14919687f3a39cc227.png#width=100&amp;height=100">'
      + '<img src="https://images.dummy.com/300.png">'
      + '</div></main></body></html>';
    const { media } = await html2md(html, { log: console, url: 'first-ref', mediaHandler });
    assert.deepStrictEqual(media, [{
      uri: './media_1c2e2c6c049ccf4b583431e14919687f3a39cc227.png#width=100&height=100',
      hash: '1c2e2c6c049ccf4b583431e14919687f3a39cc227',
      contentType: 'image/png',
      width: '100',
      height: '100',
      originalUri: 'https://images.dummy.com/300.png',
      uploaded: true,
    }]);
  });

  it('lists an uploaded image with its size when its first media bus reference has none', async () => {
    nock('https://images.dummy.com')
      .get('/300.png')
      .replyWithFile(200, resolve(__testdir, 'fixtures', '300.png'), {
        'content-type': 'image/png',
      });
    const mediaHandler = new MediaHandler({
      storageBucket: createStorageBucket(),
      owner: 'org',
      repo: 'site',
      ref: 'main',
      contentBusId: 'media-first-ref-no-size',
      log: console,
      noCache: true,
      relativeMediaUri: true,
    });
    const html = '<html><body><main><div>'
      + '<img src="./media_1c2e2c6c049ccf4b583431e14919687f3a39cc227.png">'
      + '<img src="https://images.dummy.com/300.png">'
      + '</div></main></body></html>';
    const { media } = await html2md(html, { log: console, url: 'first-ref-no-size', mediaHandler });
    assert.deepStrictEqual(media, [{
      uri: './media_1c2e2c6c049ccf4b583431e14919687f3a39cc227.png',
      hash: '1c2e2c6c049ccf4b583431e14919687f3a39cc227',
      contentType: 'image/png',
      width: '300',
      height: '300',
      originalUri: 'https://images.dummy.com/300.png',
      uploaded: true,
    }]);
  });

  it('lists media bus references without a leading ./ by hash', async () => {
    const html = '<html><body><main><div>'
      + '<img src="media_1abc.png#width=10&amp;height=20">'
      + '<img src="./media_1abc.png#width=30&amp;height=40">'
      + '</div></main></body></html>';
    const { media } = await html2md(html, { log: console, url: 'bare-ref' });
    assert.deepStrictEqual(media, [{
      uri: 'media_1abc.png#width=10&height=20',
      hash: '1abc',
      width: '10',
      height: '20',
      uploaded: false,
    }]);
  });

  it('lists the images of each document as a reused media handler tracks them', async () => {
    nock('https://images.dummy.com')
      .get('/300.png')
      .twice()
      .replyWithFile(200, resolve(__testdir, 'fixtures', '300.png'), {
        'content-type': 'image/png',
      });
    const mediaHandler = new MediaHandler({
      storageBucket: createStorageBucket(),
      owner: 'org',
      repo: 'site',
      ref: 'main',
      contentBusId: 'media-reuse',
      log: console,
      noCache: true,
      relativeMediaUri: true,
    });
    const image = '<html><body><main><div><img src="https://images.dummy.com/300.png"></div></main></body></html>';
    const ref = '<html><body><main><div><img src="./media_1abc.png"></div></main></body></html>';
    const first = await html2md(image, { log: console, url: 'first', mediaHandler });
    const second = await html2md(ref, { log: console, url: 'second', mediaHandler });
    const third = await html2md(image, { log: console, url: 'third', mediaHandler });
    assert.strictEqual(first.media[0].uploaded, true);
    assert.deepStrictEqual(second.media, [{ uri: './media_1abc.png', hash: '1abc', uploaded: false }]);
    assert.deepStrictEqual(third.media, [{
      uri: './media_1c2e2c6c049ccf4b583431e14919687f3a39cc227.png#width=300&height=300',
      hash: '1c2e2c6c049ccf4b583431e14919687f3a39cc227',
      contentType: 'image/png',
      width: '300',
      height: '300',
      originalUri: 'https://images.dummy.com/300.png',
      uploaded: true,
    }]);
  });

  it('lists images from the media handler cache as not uploaded', async () => {
    nock('https://images.dummy.com')
      .get('/300.png')
      .replyWithFile(200, resolve(__testdir, 'fixtures', '300.png'), {
        'content-type': 'image/png',
      });
    const opts = {
      storageBucket: createStorageBucket(),
      owner: 'org',
      repo: 'site',
      ref: 'main',
      contentBusId: 'media-cache',
      log: console,
      relativeMediaUri: true,
    };
    const html = '<html><body><main><div><img src="https://images.dummy.com/300.png"></div></main></body></html>';
    const first = await html2md(html, { log: console, url: 'first', mediaHandler: new MediaHandler(opts) });
    const second = await html2md(html, { log: console, url: 'second', mediaHandler: new MediaHandler(opts) });
    assert.strictEqual(first.media[0].uploaded, true);
    assert.strictEqual(second.media[0].uploaded, false);
  });

  it('lists no media for images without an http or relative url', async () => {
    const html = '<html><body><main><div>'
      + '<img>'
      + '<img src="data:foobar">'
      + '<img src="about:blank">'
      + '<img src="./media_1abc.png#width=10&amp;height=20">'
      + '</div></main></body></html>';
    const { media } = await html2md(html, { log: console, url: 'no-media' });
    assert.deepStrictEqual(media, [{
      uri: './media_1abc.png#width=10&height=20',
      hash: '1abc',
      width: '10',
      height: '20',
      uploaded: false,
    }]);
  });

  it('returns empty markdown and media for a document without main', async () => {
    const html = '<html><body><div><img src="./media_1abc.png"></div></body></html>';
    const result = await html2md(html, { log: console, url: 'no-main' });
    assert.deepStrictEqual(result, { md: '', media: [] });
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
    const { md } = await html2md(html, { log: console, url: 'json-ld' });

    assert.ok(md.includes('\\u003c'));
    assert.ok(!md.includes('</script>'));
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
    const media = await test('external-assets');
    assert.deepStrictEqual(media, [
      { uri: 'https://example.com/adobe/assets/urn:aaid:aem:12345-abcde-regular', uploaded: false },
      { uri: 'https://example.com/normal/image.png', uploaded: false },
      { uri: 'https://example.com/adobe/assets/urn:aaid:aem:67890-fghij', uploaded: false },
      { uri: '/relative/path/image.jpg', uploaded: false },
      { uri: 'https://example.com/adobe/assets/urn:aaid:aem:12345-abcde', uploaded: false },
    ]);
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
      getUploadedImages: () => [],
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
      getUploadedImages: () => [],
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
      getUploadedImages: () => [],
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
