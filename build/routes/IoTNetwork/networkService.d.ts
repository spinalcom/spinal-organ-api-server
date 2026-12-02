import { NetworkService } from 'spinal-model-bmsnetwork';
import type { SpinalContext, SpinalNode } from 'spinal-model-graph';
import type { ISpinalAPIMiddleware } from '../../interfaces';
export declare const NETWORK_CONTEXT_TYPE = "Network";
/**
 * The network context (type `Network`) the node really belongs to. A node can
 * also be in other contexts (groups, workflows...), so its first context is not it.
 */
export declare function findNetworkContextOfNode(spinalAPIMiddleware: ISpinalAPIMiddleware, profileId: string, node: SpinalNode): Promise<SpinalContext | undefined>;
/**
 * A NetworkService bound to a network context, for adding nodes under an existing
 * parent. Unlike the shared instance + init(), it keeps no state between requests
 * and creates nothing in the context ("NetworkVirtual" network).
 */
export declare function createNetworkServiceForContext(context: SpinalContext, parent: SpinalNode): NetworkService;
/**
 * The BmsNetwork named `networkName` at the root of a network context, created if
 * missing (what NetworkService.init() did, minus its lookup of the context by name).
 */
export declare function findOrCreateBmsNetwork(context: SpinalContext, networkName: string, networkType: string): Promise<{
    network: SpinalNode;
    created: boolean;
}>;
