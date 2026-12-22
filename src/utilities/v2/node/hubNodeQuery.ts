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
//
// Grouped reads (review of 2026-12-22; hub branch review/alpha-node-query2, graph-search-links): a node in several
// groups or under several parents is listed once per link where the API's own code lists it so (perParent: the
// grouped children and parents, a group's items), with that parent and, for the grouped reads, its relation.

import type { Model } from 'spinal-core-connectorjs';
import type { SpinalContext, SpinalNode } from 'spinal-model-graph';
import type { ISpinalAPIMiddleware } from '../../../interfaces';
import type { INodeItem } from '../../../routes/v2/openApiCompo/schemas/INodeItem';
import { createErrorMsgItem } from '../errorHandler/createErrorMsgItem';
import { EApiErrorType } from '../errorHandler/EApiErrorType';
import { NODE_FILTER_PAGE_SIZE } from './filterNodes';
import type { IParentChildRelation } from './getNodeChildrenFromParentDynId';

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
  /** only the relations of these types (an empty list: none) */
  relationTypes?: string[];
  /** only the nodes of these info.type */
  types?: string[];
  minDepth?: number;
  maxDepth?: number;
  /** the nodes at maxDepth once per link (the API's reads that do not deduplicate) */
  perParent?: boolean;
  /** the parents of the root instead of its children */
  parents?: boolean;
}

/** what the item holds besides getNodeData's fields, and whether the total is wanted */
export interface IHubNodeAsk {
  /** parentDynamicId (default true) */
  parent?: boolean;
  /** relationType and relationName, taken off the items into groups by hubGroupByRelation */
  relation?: boolean;
  /** the walk counts every node found: total */
  count?: boolean;
}

export interface IHubNodePage {
  items: INodeItem[];
  /** with count: the nodes found before the filter (the length of the API's list) */
  total?: number;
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
  return (await hubNodePage(middleware, root, walk, read))?.items;
}

export async function hubNodePage(
  middleware: ISpinalAPIMiddleware,
  root: Model,
  walk: IHubNodeWalk,
  read: IHubNodeRead,
  ask: IHubNodeAsk = {}
): Promise<IHubNodePage | undefined> {
  if (!hubNodeQueryEnabled()) return undefined;
  const conn: any = middleware.conn;
  if (!conn || typeof conn.find_nodes !== 'function') return undefined;
  const data: Record<string, unknown> = {};
  if (ask.parent !== false) data.parent = true;
  if (ask.relation) data.relation = true;
  if (read.info !== undefined) data.info = read.info;
  if (read.attributes !== undefined) data.attributes = read.attributes;
  if (read.addAttributesModificationDate) data.attributesDate = true;
  if (read.element !== undefined) data.element = read.element;
  const query: Record<string, unknown> = { data, limit: NODE_FILTER_PAGE_SIZE };
  for (const [key, value] of Object.entries(walk)) if (value !== undefined) query[key] = value;
  if (walk.relationTypes !== undefined && walk.relationTypes.length === 0) {
    // no relation type to follow: a query that matches nothing, the hub still checks it as the API would
    delete query.relationTypes;
    query.minDepth = 1;
    query.maxDepth = 0;
  }
  if (ask.count) query.count = true;
  if (read.filter !== undefined) query.filter = read.filter;
  if (read.offset) query.offset = read.offset;
  let res: { ids: number[]; items?: INodeItem[]; truncated: boolean; total?: number };
  try {
    res = await conn.find_nodes(root, query);
  } catch (error: any) {
    if (error?.name !== 'GraphSearchError') throw error;
    const reason = /^find_nodes: [^:]+: (.*)$/s.exec(error.message)?.[1] ?? error.message;
    if (error.code === 'bad-query')
      throw createErrorMsgItem(EApiErrorType.INVALID_REQUEST, reason);
    if (error.code === 'failed') {
      // serializeModel's own errors and listNodeRelations' are error items of the API; the rest were crashes of its
      // code (an HTTP 500 "An unexpected error occurred")
      if (reason.startsWith('Element ') || reason === 'Relation has no valid parent')
        throw createErrorMsgItem(EApiErrorType.INTERNAL_ERROR, reason);
      throw new Error(reason);
    }
    return undefined; // unsupported, refused, unknown, timeout: the API's own code
  }
  if (!res.items) return undefined;
  // the budget of the hub stopped the walk before the page was full (or before the count): the API's own code
  if (res.truncated && (ask.count || res.items.length < NODE_FILTER_PAGE_SIZE)) return undefined;
  const page: IHubNodePage = { items: res.items };
  if (ask.count) page.total = res.total;
  return page;
}

/** the items of a grouped read (listNodeRelations, grouped): by relation type, then relation name, in page order */
export function hubGroupByRelation(items: INodeItem[]): Record<string, Record<string, INodeItem[]>> {
  const data: Record<string, Record<string, INodeItem[]>> = Object.create(null);
  for (const item of items) {
    const { relationType, relationName, ...rest } = item as INodeItem & { relationType: string; relationName: string };
    if (!data[relationType]) data[relationType] = Object.create(null);
    if (!data[relationType][relationName]) data[relationType][relationName] = [];
    data[relationType][relationName].push(rest as INodeItem);
  }
  return data;
}

/**
 * getNodeChildrenFromParentDynId + filterNodes + getNodeData read by the hub (GET /api/v2/room and /equipment with
 * parent-dynamic-id: a floor, a room or a group): the children of the first relation of the parent's type, of
 * childrenType, every link (a group lists its items as they are), the parent as parentDynamicId; total as the API's
 * (the children before the filter). undefined: no relation for this parent (the API's own code answers, it reads no
 * node), or the hub could not answer
 */
export async function hubNodeChildrenFromParent(
  middleware: ISpinalAPIMiddleware,
  parentNode: SpinalNode,
  childrenType: string,
  relations: IParentChildRelation[],
  read: IHubNodeRead
): Promise<IHubNodePage | undefined> {
  const relation = relations.find((r) => parentNode.getType().get() === r.parentType);
  if (!relation) return undefined;
  return hubNodePage(
    middleware,
    parentNode,
    {
      context: relation.context as SpinalContext | undefined,
      relations: [relation.relationName],
      types: [childrenType],
      minDepth: 1,
      maxDepth: 1,
      perParent: true,
    },
    read,
    { count: true }
  );
}
