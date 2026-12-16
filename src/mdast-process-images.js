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
 * Process images
 * @param {Console} log
 * @param {object} tree
 * @param {MediaHandler} mediaHandler
 * @param {string} baseUrl
 * @param {function(string):boolean} imageFilter returns true if the image should be processed
 * @param maxImages
 * @returns {Promise<object[]>} the media bus images of the tree: the images the media handler
 * tracks, then the media bus references it doesn't track, once per hash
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
    return [];
  }
  // gather all image nodes
  const images = new Map();
  const mediaBusRefs = [];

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
      } else if (url.startsWith('./media_')) {
        mediaBusRefs.push(url);
      }
    }
    return CONTINUE;
  });

  if (images.size > maxImages) {
    throw new TooManyImagesError(`maximum number of images reached: ${images.size} of ${maxImages} max.`);
  }

  // upload regular images
  const errorImages = [];
  await processQueue(images.entries(), async ([url, nodes]) => {
    try {
      const blob = await mediaHandler.getBlob(url, baseUrl);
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

  const media = new Map(mediaHandler.getUploadedImages().map((image) => [image.hash, image]));
  for (const uri of mediaBusRefs) {
    const [hash] = uri.slice('./media_'.length).split(/[.?#]/);
    if (hash && !media.has(hash)) {
      const { width, height } = Object.fromEntries(new URLSearchParams(uri.split('#')[1]));
      media.set(hash, {
        uri, hash, ...(width && height && { width, height }), uploaded: false,
      });
    }
  }
  return Array.from(media.values());
}
