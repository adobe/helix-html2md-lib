/*
 * Copyright 2022 Adobe. All rights reserved.
 * This file is licensed to you under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License. You may obtain a copy
 * of the License at http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software distributed under
 * the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
 * OF ANY KIND, either express or implied. See the License for the specific language
 * governing permissions and limitations under the License.
 */
import { visit, CONTINUE } from 'unist-util-visit';
import processQueue from '@adobe/helix-shared-process-queue';
import { SizeTooLargeException } from '@adobe/helix-mediahandler';
import { ImageUploadError } from './image-upload-error.js';

export class TooManyImagesError extends Error {
}

/**
 * Returns the media entry of an image url that is not uploaded by the media handler, or
 * `null` if the url is not an http or relative url.
 * @param {string} url
 * @returns {object|null}
 */
function toMediaEntry(url) {
  if (!url || (url.indexOf(':') >= 0 && !url.startsWith('/') && !/^https?:\/\//i.test(url))) {
    return null;
  }
  const entry = { uri: url };
  const [path, fragment] = url.split('#');
  const match = path.split('?')[0].match(/(?:^|\/)media_([0-9a-f]+)\.[0-9a-z]+$/);
  if (match) {
    [, entry.hash] = match;
    const params = new URLSearchParams(fragment);
    if (params.has('width') && params.has('height')) {
      entry.width = params.get('width');
      entry.height = params.get('height');
    }
  }
  entry.uploaded = false;
  return entry;
}

/**
 * Returns the media of all images in the tree, once per hash or url. The first image of a hash
 * gives its `uri`, `width` and `height`, the media handler the other fields.
 * @param {object} tree
 * @param {Map<string, object>} tracked images from the media handler by hash
 * @returns {object[]}
 */
function collectMedia(tree, tracked) {
  const media = new Map();
  visit(tree, 'image', (node) => {
    const entry = toMediaEntry(node.url);
    if (entry) {
      const key = entry.hash ?? entry.uri;
      if (!media.has(key)) {
        const image = tracked.get(key);
        media.set(key, { ...image, ...entry, uploaded: image?.uploaded ?? false });
      }
    }
  });
  return Array.from(media.values());
}

/**
 * Process images
 * @param {Console} log
 * @param {object} tree
 * @param {MediaHandler} mediaHandler
 * @param {string} baseUrl
 * @param {function(string):boolean} imageFilter returns true if the image should be processed
 * @param maxImages
 * @returns {Promise<object[]>} the media of all images in the tree
 */
export async function processImages(
  log,
  tree,
  mediaHandler,
  baseUrl,
  imageFilter = () => true,
  maxImages = 200,
) {
  if (!mediaHandler) {
    return collectMedia(tree, new Map());
  }
  // gather all image nodes
  const images = new Map();

  const register = (node) => {
    const { url = '' } = node;
    if (!imageFilter(url)) {
      log.debug(`Skipping upload for image: ${url}`);
      return;
    }

    // Regular image processing
    if (images.has(url)) {
      images.get(url).push(node);
    } else {
      images.set(url, [node]);
    }
  };

  let imageIdx = 1;
  visit(tree, (node) => {
    if (node.type === 'image') {
      const { url = '' } = node;
      // eslint-disable-next-line no-param-reassign
      node.imageIdx = imageIdx;
      imageIdx += 1;
      if ((url.indexOf(':') < 0 || url.startsWith('/')) && !url.startsWith('./media_')) {
        // eslint-disable-next-line no-param-reassign
        node.url = new URL(url, baseUrl).href;
        register(node);
      } else if (/^https?:\/\//i.test(url)) {
        register(node);
      }
    }
    return CONTINUE;
  });

  if (images.size > maxImages) {
    throw new TooManyImagesError(`maximum number of images reached: ${images.size} of ${maxImages} max.`);
  }

  // upload regular images
  const errorImages = [];
  const blobs = new Map();
  await processQueue(images.entries(), async ([url, nodes]) => {
    try {
      const blob = await mediaHandler.getBlob(url, baseUrl);
      if (blob?.hash) {
        blobs.set(blob.hash, blobs.get(blob.hash) || blob.uploaded);
      }
      // eslint-disable-next-line no-param-reassign
      url = blob?.uri || 'about:error';
      /* c8 ignore next 9 */
    } catch (e) {
      // only report the first large image
      const errorNode = nodes[0];
      if (e instanceof SizeTooLargeException || e.fatal) {
        errorImages.push({
          idx: errorNode.imageIdx,
          url: errorNode.url,
          error: e,
        });
      }
      // in case of invalid urls, or other errors
      log.warn(`Failed to fetch image for url '${url}': ${e.message}`);
      // eslint-disable-next-line no-param-reassign
      url = 'about:error';
    }
    for (const node of nodes) {
      node.url = url;
    }
  }, 8);

  if (errorImages.length > 0) {
    throw new ImageUploadError('One or more images failed uploading.', errorImages);
  }

  // the media handler tracks each hash once per instance, and blobs from its cache keep the
  // `uploaded` flag of their first transfer: report an upload only if both agree.
  const tracked = new Map();
  for (const image of mediaHandler.getUploadedImages()) {
    if (blobs.has(image.hash)) {
      tracked.set(image.hash, { ...image, uploaded: image.uploaded && blobs.get(image.hash) });
    }
  }
  return collectMedia(tree, tracked);
}
