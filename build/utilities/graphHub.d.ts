import type * as express from 'express';
import { SpinalNode } from 'spinal-model-graph';
/** the hub keeps its nodes as models of the hub (a converted hub) */
export declare function hubKeepsNodes(): boolean;
/**
 * A node by its static id (info.id): the nodes this program already holds first, else one request to the hub
 * (the index of a converted hub, the graph search of a hub 4.6 or later). undefined when no node has that id.
 */
export declare function nodeByStaticId(id: string): Promise<SpinalNode<any> | undefined>;
/**
 * The dynamic id of a relation as the lists give it: null on a converted hub, where a relation has none (the
 * relation is named there by its node and its name: nodeDynamicId + name).
 */
export declare function relationDynamicId(relation: any): number | null;
/** the dynamic id of the node a relation belongs to (its parent), without loading anything */
export declare function relationOwnerId(relation: any): number | undefined;
/** a relation of a node by its name, whatever its type; undefined when the node has none of that name */
export declare function relationByName(node: SpinalNode<any>, name: string): any;
export interface IChildrenPage<T> {
    total: number;
    offset: number;
    nodes: T[];
}
/**
 * The children of one relation of a node, a page of them when offset/limit are given. On a converted hub only the
 * page is loaded; on a hub that was not converted the relation is loaded whole, as it always was, and cut.
 */
export declare function relationChildren(node: SpinalNode<any>, relationName: string, offset?: number, limit?: number): Promise<IChildrenPage<SpinalNode<any>>>;
/** offset and limit of a list route (?offset=&limit=), undefined when not given; throws a 400 when wrong */
export declare function pageOfQuery(req: express.Request): {
    offset?: number;
    limit?: number;
};
/**
 * Express middleware: a request that may change links (any method but GET, HEAD, OPTIONS) answers only once the
 * hub took the changes of links made meanwhile (graphSettled of spinal-model-graph). A change the hub refused (a
 * child another program added meanwhile...) was taken back in this program: the answer is then 409 with what was
 * refused and the answer the route gave. On a hub that was not converted graphSettled has nothing to wait for.
 */
export declare function settleGraphChanges(req: express.Request, res: express.Response, next: express.NextFunction): void;
