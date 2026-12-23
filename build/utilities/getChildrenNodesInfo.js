"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getChildrenNodesInfo = void 0;
const spinal_model_graph_1 = require("spinal-model-graph");
const graphHub_1 = require("./graphHub");
/**
 * A page of the children of a node on a hub that keeps its nodes as models of the hub: the relations one after the
 * other (in the order of the node), only the children of the page loaded.
 */
async function nativeChildrenPage(node, relations, page) {
    const names = (relations && relations.length ? relations : node.getRelationNames()).filter((name) => node.hasRelation(name));
    let skip = page.offset || 0;
    let left = page.limit === undefined ? Infinity : page.limit;
    let total = 0;
    const children = [];
    for (const name of names) {
        const count = node.getNbChildren(name);
        total += count;
        if (left <= 0)
            continue;
        if (skip >= count) {
            skip -= count;
            continue;
        }
        const take = Math.min(count - skip, left);
        const part = await (0, spinal_model_graph_1.childrenPage)(node, name, skip, take);
        children.push(...part.nodes);
        left -= part.nodes.length;
        skip = 0;
    }
    page.total = total;
    return children;
}
async function getChildrenNodesInfo(spinalAPIMiddleware, profileId, dynamicId, relations, contextId, page) {
    // if we have a contextId we will get the children in the context.
    // Additionally , if we have relations we will restrict the children to the relations
    let contextNode = undefined;
    if (contextId) {
        contextNode = await spinalAPIMiddleware.load(contextId);
    }
    const node = await spinalAPIMiddleware.load(dynamicId, profileId);
    const paged = page && (page.offset !== undefined || page.limit !== undefined);
    let children;
    if (paged && !contextNode && (0, graphHub_1.hubKeepsNodes)()) {
        children = await nativeChildrenPage(node, relations, page);
    }
    else {
        children = await node.getChildren(relations);
        if (contextNode) {
            children = children.filter((child) => {
                return child.belongsToContext(contextNode);
            });
        }
        if (paged) {
            page.total = children.length;
            const from = page.offset || 0;
            children = children.slice(from, page.limit === undefined ? undefined : from + page.limit);
        }
    }
    const childrenInfo = [];
    for (const child of children) {
        const info = {
            dynamicId: child._server_id,
            staticId: child.getId().get(),
            name: child.getName().get(),
            type: child.getType().get(),
        };
        childrenInfo.push(info);
    }
    return childrenInfo;
}
exports.getChildrenNodesInfo = getChildrenNodesInfo;
exports.default = getChildrenNodesInfo;
//# sourceMappingURL=getChildrenNodesInfo.js.map