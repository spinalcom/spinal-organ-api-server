/*
 * Copyright 2026 SpinalCom - www.spinalcom.com
 *
 * This file is part of SpinalCore.
 *
 * Please read all of the following terms and conditions
 * of the Free Software license Agreement ("Agreement")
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

// The two layouts of a graph (spinal-model-graph 4, SpinalHub 4.7.0 alpha): on a hub that was converted
// (--convert-graph to-native) a node is one model of the hub, a relation has no dynamic id of its own (0), the
// children of a large relation are read by page and a change of links is confirmed by the hub later
// (graphSettled). On a hub that was not converted everything here does what the routes always did.

import type * as express from 'express';
import {
  childrenPage,
  graphLayout,
  graphSettled,
  SpinalNode,
} from 'spinal-model-graph';
import { SpinalGraphService } from 'spinal-env-viewer-graph-service';

/** the hub keeps its nodes as models of the hub (a converted hub) */
export function hubKeepsNodes(): boolean {
  try {
    return graphLayout() === 'native';
  } catch (e) {
    return false;
  }
}

/**
 * A node by its static id (info.id): the nodes this program already holds first, else one request to the hub
 * (the index of a converted hub, the graph search of a hub 4.6 or later). undefined when no node has that id.
 */
export async function nodeByStaticId(id: string): Promise<SpinalNode<any> | undefined> {
  if (typeof id !== 'string' || id === '') return undefined;
  const known = SpinalGraphService.getRealNode(id);
  if (known) return known;
  const service: any = SpinalGraphService;
  if (typeof service.getRealNodeAsync !== 'function') return undefined;
  try {
    return await service.getRealNodeAsync(id);
  } catch (e) {
    return undefined;
  }
}

/**
 * The dynamic id of a relation as the lists give it: null on a converted hub, where a relation has none (the
 * relation is named there by its node and its name: nodeDynamicId + name).
 */
export function relationDynamicId(relation: any): number | null {
  const id = relation?._server_id;
  return typeof id === 'number' && id !== 0 ? id : null;
}

/** the dynamic id of the node a relation belongs to (its parent), without loading anything */
export function relationOwnerId(relation: any): number | undefined {
  const data = relation?.parent?.ptr?.data;
  if (!data) return undefined;
  if (typeof data.value === 'number' && data.value !== 0) return data.value;
  const id = data.model?._server_id;
  return typeof id === 'number' ? id : undefined;
}

/** a relation of a node by its name, whatever its type; undefined when the node has none of that name */
export function relationByName(node: SpinalNode<any>, name: string): any {
  for (const [, map] of node.children) {
    const relation = map.getElement ? map.getElement(name) : map[name];
    if (relation) return relation;
  }
  return undefined;
}

export interface IChildrenPage<T> {
  total: number;
  offset: number;
  nodes: T[];
}

/**
 * The children of one relation of a node, a page of them when offset/limit are given. On a converted hub only the
 * page is loaded; on a hub that was not converted the relation is loaded whole, as it always was, and cut.
 */
export async function relationChildren(
  node: SpinalNode<any>,
  relationName: string,
  offset?: number,
  limit?: number
): Promise<IChildrenPage<SpinalNode<any>>> {
  const paged = offset !== undefined || limit !== undefined;
  const from = Math.max(0, offset || 0);
  if (paged && hubKeepsNodes()) {
    const page = await childrenPage(node, relationName, from, Math.max(0, limit ?? 200));
    return { total: page.total, offset: page.offset, nodes: page.nodes };
  }
  const relation = relationByName(node, relationName);
  if (!relation) return { total: 0, offset: from, nodes: [] };
  // (0, false): spinal-model-graph 3.x and 4.0 answer [] to getChildren() with no argument (2.5.x: every child)
  const all: SpinalNode<any>[] = await (<any>relation).getChildren(0, false);
  if (!paged) return { total: all.length, offset: 0, nodes: all };
  return { total: all.length, offset: from, nodes: all.slice(from, limit === undefined ? undefined : from + limit) };
}

/** offset and limit of a list route (?offset=&limit=), undefined when not given; throws a 400 when wrong */
export function pageOfQuery(req: express.Request): { offset?: number; limit?: number } {
  const read = (key: string): number | undefined => {
    const v = req.query[key];
    if (v === undefined || v === '') return undefined;
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0) throw { code: 400, message: `${key} must be a positive integer` };
    return n;
  };
  const offset = read('offset');
  const limit = read('limit');
  return { offset, limit };
}

/**
 * Express middleware: a request that may change links (any method but GET, HEAD, OPTIONS) answers only once the
 * hub took the changes of links made meanwhile (graphSettled of spinal-model-graph). A change the hub refused (a
 * child another program added meanwhile...) was taken back in this program: the answer is then 409 with what was
 * refused and the answer the route gave. On a hub that was not converted graphSettled has nothing to wait for.
 */
export function settleGraphChanges(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
  const send = res.send.bind(res);
  let settled = false;
  (<any>res).send = function (body?: any) {
    if (settled) return send(body);
    settled = true;
    graphSettled()
      .then((refused) => {
        if (!refused || refused.length === 0 || res.statusCode >= 400) return send(body);
        const what = refused.map((r) => r.what);
        console.warn(`[graph] ${req.method} ${req.path}: the hub refused ${what.length} change(s) of links`);
        res.status(409);
        res.type('json');
        let result = body;
        if (typeof body === 'string') {
          try {
            result = JSON.parse(body);
          } catch (e) {
            result = body;
          }
        } else if (Buffer.isBuffer(body)) {
          result = undefined;
        }
        return send(
          JSON.stringify({
            message: 'the hub refused a change of links: it was taken back',
            refused: what,
            result,
          })
        );
      })
      .catch((e) => {
        console.error('[graph] graphSettled failed', e?.message || e);
        send(body);
      });
    return res;
  };
  next();
}
