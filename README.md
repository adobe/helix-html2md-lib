# Helix Html2MD

> Library to convert Helix Generic HTML Content to Markdown.

## Status
[![codecov](https://img.shields.io/codecov/c/github/adobe/helix-html2md-lib.svg)](https://codecov.io/gh/adobe/helix-html2md-lib)
![GitHub Actions Workflow Status](https://img.shields.io/github/actions/workflow/status/adobe/helix-html2md-lib/main.yaml)
[![GitHub license](https://img.shields.io/github/license/adobe/helix-html2md-lib.svg)](https://github.com/adobe/helix-html2md-lib/blob/main/LICENSE.txt)
[![GitHub issues](https://img.shields.io/github/issues/adobe/helix-html2md-lib.svg)](https://github.com/adobe/helix-html2md-lib/issues)
[![LGTM Code Quality Grade: JavaScript](https://img.shields.io/lgtm/grade/javascript/g/adobe/helix-html2md-lib.svg?logo=lgtm&logoWidth=18)](https://lgtm.com/projects/g/adobe/helix-html2md-lib)
[![semantic-release](https://img.shields.io/badge/%20%20%F0%9F%93%A6%F0%9F%9A%80-semantic--release-e10079.svg)](https://github.com/semantic-release/semantic-release)

## Usage

```js
import { html2md } from '@adobe/helix-html2md';

const { md, media } = await html2md(html, { log, url, mediaHandler });
```

`md` is the Markdown. `media` lists the http(s) and relative image urls of `md`, media bus images once per hash and all others once per url. Images with other urls, like `data:` or `about:`, are not listed.

- images the `mediaHandler` copied to the media bus: `{ uri, hash, contentType, width, height, originalUri, uploaded }` as the media handler tracks them. `uploaded` is `false` if the image was already in the media bus.
- all other images: `{ uri, uploaded: false }`, with `hash`, `width` and `height` if `uri` is a media bus url like `./media_<hash>.png#width=800&height=600`.

`uri`, `width` and `height` come from the first image of a hash in `md`.

A document without `<main>` returns `{ md: '', media: [] }`.
