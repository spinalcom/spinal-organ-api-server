/*
 * Copyright 2026 SpinalCom - www.spinalcom.com
 *
 * This file is part of SpinalCore.
 *
 * Please read all of the following terms and conditions
 * of the Software license Agreement ("Agreement")
 * carefully.
 *
 * This Agreement is a legally binding contract between
 * the Licensee (as defined below) and SpinalCom that
 * sets forth the terms and conditions that govern your
 * use of the Program. By installing and/or using the
 * Program, you agree to abide by all the terms and
 * conditions stated or referenced herein.
 *
 * If you do not agree to abide by these terms and
 * conditions, do not demonstrate your acceptance and do
 * not install or use the Program.
 * You should have received a copy of the license along
 * with this file. If not, see
 * <http://resources.spinalcom.com/licenses.pdf>.
 */

// Node reads answered by the hub (prototype, review of 2026-12-21): a hub naming graph-search-data in PowerBy
// (SpinalHub 4.6.6 alpha, branch review/alpha-node-query) with spinal-core-connectorjs review/node-query (2.8.0
// alpha) walks the graph in its memory, filters and pages the matches and makes the item of each node as getNodeData
// does: the API loads no node, no category and no attribute. Same items, same errors (parity tests of the review).
//
// undefined when the hub cannot answer (an older hub or connector, a root or context the session does not follow,
// the hub's budget reached before the page is full): the caller runs its own code, as before.

import type { Model } from 'spinal-core-connectorjs';
import type { ISpinalAPIMiddleware } from '../../../interfaces';
import type { INodeItem } from '../../../routes/v2/openApiCompo/schemas/INodeItem';
import { createErrorMsgItem } from '../errorHandler/createErrorMsgItem';
import { EApiErrorType } from '../errorHandler/EApiErrorType';
import { NODE_FILTER_PAGE_SIZE } from './filterNodes';

/** the node query parameters of a v2 read, as Express gives them */
export interface IHubNodeRead {
  info?: string;
  attributes?: string;
  addAttributesModificationDate?: boolean;
  element?: string;
  filter?: unknown;
  offset?: number;
}

/** the walk: from root, through these relations (in the context), the nodes between minDepth and maxDepth */
export interface IHubNodeWalk {
  context?: Model;
  relations?: string[];
  minDepth?: number;
  maxDepth?: number;
}

/** set HUB_NODE_QUERY=0 to read the nodes in the API as before */
export function hubNodeQueryEnabled(): boolean {
  return process.env.HUB_NODE_QUERY !== '0';
}

export async function hubNodeQuery(
  middleware: ISpinalAPIMiddleware,
  root: Model,
  walk: IHubNodeWalk,
  read: IHubNodeRead
): Promise<INodeItem[] | undefined> {
  if (!hubNodeQueryEnabled()) return undefined;
  const conn: any = middleware.conn;
  if (!conn || typeof conn.find_nodes !== 'function') return undefined;
  const data: Record<string, unknown> = { parent: true };
  if (read.info !== undefined) data.info = read.info;
  if (read.attributes !== undefined) data.attributes = read.attributes;
  if (read.addAttributesModificationDate) data.attributesDate = true;
  if (read.element !== undefined) data.element = read.element;
  const query: Record<string, unknown> = { data, limit: NODE_FILTER_PAGE_SIZE };
  for (const [key, value] of Object.entries(walk)) if (value !== undefined) query[key] = value;
  if (read.filter !== undefined) query.filter = read.filter;
  if (read.offset) query.offset = read.offset;
  let res: { ids: number[]; items?: INodeItem[]; truncated: boolean };
  try {
    res = await conn.find_nodes(root, query);
  } catch (error: any) {
    if (error?.name !== 'GraphSearchError') throw error;
    const reason = /^find_nodes: [^:]+: (.*)$/s.exec(error.message)?.[1] ?? error.message;
    if (error.code === 'bad-query')
      throw createErrorMsgItem(EApiErrorType.INVALID_REQUEST, reason);
    if (error.code === 'failed') {
      // serializeModel's own errors are error items of the API; the rest were crashes of its code (an HTTP 500
      // "An unexpected error occurred")
      if (reason.startsWith('Element '))
        throw createErrorMsgItem(EApiErrorType.INTERNAL_ERROR, reason);
      throw new Error(reason);
    }
    return undefined; // unsupported, refused, unknown, timeout: the API's own code
  }
  if (!res.items) return undefined;
  // the budget of the hub stopped the walk before the page was full: the API's own code gives the whole page
  if (res.truncated && res.items.length < NODE_FILTER_PAGE_SIZE) return undefined;
  return res.items;
}
