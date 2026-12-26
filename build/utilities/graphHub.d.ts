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
 * A node of a context by its static id. A converted hub answers for all its nodes: when it has none of that id the
 * context is not walked, which loaded it whole for each id that does not exist (a program asking again and again for
 * a ticket that was removed). On another hub: the nodes known, then the walk of the context, as before.
 */
export declare function nodeOfContextByStaticId(context: SpinalNode<any>, id: string): Promise<SpinalNode<any> | undefined>;
/**
 * The dynamic id of a relation as the lists give it: null on a converted hub, where a relation has none (the
 * relation is named there by its node and its name: nodeDynamicId + name).
 */
export declare function relationDynamicId(relation: any): number | null;
/** the dynamic id of the node a relation belongs to (its parent), without loading anything */
export declare function relationOwnerId(relation: any): number | undefined;
/** a relation of a node by its name, whatever its type; undefined when the node has none of that name */
export declare function relationByName(node: SpinalNode<any>, name: string): any;
/** a relation of type `actual` is kept by a filter on the type `wanted` (undefined: no filter) */
export declare function relationTypeMatches(wanted: string | undefined, actual: string): boolean;
/** the type an answer reports for a relation of type `actual` found by a call that asked for `wanted` */
export declare function reportedRelationType(wanted: string | undefined, actual: string): string;
/** the relation `name` of the type `type` of a node; on a converted hub the relation of that name, whatever the type */
export declare function relationOfType(node: SpinalNode<any>, type: string, name: string): any;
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
/** HUB_WRITE_TIMEOUT when it is not set: seconds */
export declare const DEFAULT_HUB_WRITE_TIMEOUT = 30;
/**
 * The time a request that writes may wait for the hub, in ms, from HUB_WRITE_TIMEOUT (seconds, decimals allowed):
 * 0 = no limit. Not set: 30 s. A value that is not a number of seconds (0 or more) gives the default, logged once.
 */
export declare function hubWriteTimeoutMs(value?: string | undefined): number;
export interface ISettleGraphChangesOptions {
    /** waits for the hub; graphSettled of spinal-model-graph by default (tests give their own) */
    settle?: () => Promise<{
        what: string;
    }[] | void>;
    /** the limit in ms (0 = none); HUB_WRITE_TIMEOUT, read at each request, by default */
    timeoutMs?: () => number;
}
/**
 * Express middleware: a request that may change links (any method but GET, HEAD, OPTIONS) answers only once the
 * hub took the changes of links made meanwhile (graphSettled of spinal-model-graph). A change the hub refused (a
 * child another program added meanwhile...) was taken back in this program: the answer is then 409 with what was
 * refused and the answer the route gave. On a hub that was not converted graphSettled has nothing to wait for.
 *
 * Such a request waits for the hub at most HUB_WRITE_TIMEOUT seconds (30 by default), counted from the moment it
 * reaches the routes (its body read), wherever it waits (inside the route, or for the confirmation of its answer):
 * then it is answered 504, the change was sent and may still be applied, and it is logged. What comes after (the
 * answer of the route, the confirmation or refusal of the hub) is logged, never sent. Reads are not limited.
 */
export declare function createSettleGraphChanges(options?: ISettleGraphChangesOptions): express.RequestHandler;
/** createSettleGraphChanges with graphSettled and HUB_WRITE_TIMEOUT */
export declare const settleGraphChanges: express.RequestHandler<import("express-serve-static-core").ParamsDictionary, any, any, import("qs").ParsedQs, Record<string, any>>;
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
