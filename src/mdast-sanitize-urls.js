/*
 * Copyright 2026 Adobe. All rights reserved.
 * This file is licensed to you under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License. You may obtain a copy
 * of the License at http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software distributed under
 * the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
 * OF ANY KIND, either express or implied. See the License for the specific language
 * governing permissions and limitations under the License.
 */
import { IMAGE_SCHEMES, isSafeUrl, LINK_SCHEMES } from '@adobe/helix-shared-utils';
import { CONTINUE, visit } from 'unist-util-visit';

export const UNSAFE_URL_REPLACEMENT = 'about:error';

const NODE_SCHEMES = {
  link: LINK_SCHEMES,
  definition: LINK_SCHEMES,
  image: IMAGE_SCHEMES,
};

/**
 * Replaces the url of all link, image and definition nodes that have an unsafe url.
 * @param {Console} log
 * @param {object} tree mdast
 */
export function sanitizeUrls(log, tree) {
  visit(tree, (node) => {
    const schemes = NODE_SCHEMES[node.type];
    if (schemes && node.url && !isSafeUrl(node.url, schemes)) {
      log.warn(`Replacing unsafe ${node.type} url: ${String(node.url).substring(0, 64)}`);
      // eslint-disable-next-line no-param-reassign
      node.url = UNSAFE_URL_REPLACEMENT;
    }
    return CONTINUE;
  });
}
