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
export declare function settleGraphChanges(req: express.Request, res: express.Response, next: express.NextFunction): void;
/**
 * Waits until the hub answered the changes of links made so far (a hub that keeps its nodes as models of the hub):
 * a node created by them has its dynamic id afterwards. On a hub that was not converted there is nothing to wait for.
 * The changes the hub refused are logged and stay for the answer of the request (settleGraphChanges: 409).
 */
export declare function settleChanges(): Promise<void>;
/**
 * The new context into the graph of the profile. In this program the graph of the profile is the graph itself, where
 * the context was already added: addContext then refused ("Cannot add a child twice"), out of the request when it
 * was not awaited, which stopped the process (every stack, also before the graph library 4.0).
 */
export declare function addContextToProfileGraph(userGraph: any, context: SpinalNode<any>): Promise<void>;
/**
 * The child is in the relation. Not the synchronous getChildrenIds(): on a converted hub the ids of the children of a
 * large relation (more than --graph-list-max) do not come with the node and it throws (children-not-listed).
 */
export declare function relationHasChild(relation: any, child: SpinalNode<any> | undefined): Promise<boolean>;
