"use strict";
/*
 * Copyright 2020 SpinalCom - www.spinalcom.com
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.NETWORK_CONTEXT_TYPE = void 0;
exports.findNetworkContextOfNode = findNetworkContextOfNode;
exports.createNetworkServiceForContext = createNetworkServiceForContext;
exports.findOrCreateBmsNetwork = findOrCreateBmsNetwork;
const spinal_model_bmsnetwork_1 = require("spinal-model-bmsnetwork");
const spinal_env_viewer_graph_service_1 = require("spinal-env-viewer-graph-service");
exports.NETWORK_CONTEXT_TYPE = 'Network';
// No shared NetworkService instance: it kept the context of the last init() call
// between requests, and init() finds its context by name only.
/**
 * The network context (type `Network`) the node really belongs to. A node can
 * also be in other contexts (groups, workflows...), so its first context is not it.
 */
async function findNetworkContextOfNode(spinalAPIMiddleware, profileId, node) {
    const graph = await spinalAPIMiddleware.getProfileGraph(profileId);
    const contexts = await graph.getChildren('hasContext');
    return contexts.find((context) => context.getType().get() === exports.NETWORK_CONTEXT_TYPE &&
        node.belongsToContext(context));
}
/**
 * A NetworkService bound to a network context, for adding nodes under an existing
 * parent. Unlike the shared instance + init(), it keeps no state between requests
 * and creates nothing in the context ("NetworkVirtual" network).
 */
function createNetworkServiceForContext(context, parent) {
    //@ts-ignore
    spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(context);
    //@ts-ignore
    spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(parent);
    const networkService = new spinal_model_bmsnetwork_1.NetworkService(false);
    // contextId is private in NetworkService, it is set by init() otherwise
    networkService.contextId = context
        .getId()
        .get();
    return networkService;
}
/**
 * The BmsNetwork named `networkName` at the root of a network context, created if
 * missing (what NetworkService.init() did, minus its lookup of the context by name).
 */
async function findOrCreateBmsNetwork(context, networkName, networkType) {
    const children = await context.getChildrenInContext(context);
    const existing = children.find((child) => child.getType().get() === spinal_model_bmsnetwork_1.SpinalBmsNetwork.nodeTypeName &&
        child.info.networkName?.get() === networkName);
    if (existing)
        return { network: existing, created: false };
    const networkService = createNetworkServiceForContext(context, context);
    const info = await networkService.createNewBmsNetwork(context.getId().get(), networkType, networkName);
    return {
        network: spinal_env_viewer_graph_service_1.SpinalGraphService.getRealNode(info.id.get()),
        created: true,
    };
}
//# sourceMappingURL=networkService.js.map