"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.hubKeepsNodes = hubKeepsNodes;
exports.nodeByStaticId = nodeByStaticId;
exports.relationDynamicId = relationDynamicId;
exports.relationOwnerId = relationOwnerId;
exports.relationByName = relationByName;
exports.relationChildren = relationChildren;
exports.pageOfQuery = pageOfQuery;
exports.settleGraphChanges = settleGraphChanges;
exports.settleChanges = settleChanges;
exports.addContextToProfileGraph = addContextToProfileGraph;
exports.relationHasChild = relationHasChild;
const spinal_model_graph_1 = require("spinal-model-graph");
const spinal_env_viewer_graph_service_1 = require("spinal-env-viewer-graph-service");
/** the hub keeps its nodes as models of the hub (a converted hub) */
function hubKeepsNodes() {
    try {
        return (0, spinal_model_graph_1.graphLayout)() === 'native';
    }
    catch (e) {
        return false;
    }
}
/**
 * A node by its static id (info.id): the nodes this program already holds first, else one request to the hub
 * (the index of a converted hub, the graph search of a hub 4.6 or later). undefined when no node has that id.
 */
async function nodeByStaticId(id) {
    if (typeof id !== 'string' || id === '')
        return undefined;
    const known = spinal_env_viewer_graph_service_1.SpinalGraphService.getRealNode(id);
    if (known)
        return known;
    const service = spinal_env_viewer_graph_service_1.SpinalGraphService;
    if (typeof service.getRealNodeAsync !== 'function')
        return undefined;
    try {
        return await service.getRealNodeAsync(id);
    }
    catch (e) {
        return undefined;
    }
}
/**
 * The dynamic id of a relation as the lists give it: null on a converted hub, where a relation has none (the
 * relation is named there by its node and its name: nodeDynamicId + name).
 */
function relationDynamicId(relation) {
    const id = relation?._server_id;
    return typeof id === 'number' && id !== 0 ? id : null;
}
/** the dynamic id of the node a relation belongs to (its parent), without loading anything */
function relationOwnerId(relation) {
    const data = relation?.parent?.ptr?.data;
    if (!data)
        return undefined;
    if (typeof data.value === 'number' && data.value !== 0)
        return data.value;
    const id = data.model?._server_id;
    return typeof id === 'number' ? id : undefined;
}
/** a relation of a node by its name, whatever its type; undefined when the node has none of that name */
function relationByName(node, name) {
    for (const [, map] of node.children) {
        const relation = map.getElement ? map.getElement(name) : map[name];
        if (relation)
            return relation;
    }
    return undefined;
}
/**
 * The children of one relation of a node, a page of them when offset/limit are given. On a converted hub only the
 * page is loaded; on a hub that was not converted the relation is loaded whole, as it always was, and cut.
 */
async function relationChildren(node, relationName, offset, limit) {
    const paged = offset !== undefined || limit !== undefined;
    const from = Math.max(0, offset || 0);
    if (paged && hubKeepsNodes()) {
        const page = await (0, spinal_model_graph_1.childrenPage)(node, relationName, from, Math.max(0, limit ?? 200));
        return { total: page.total, offset: page.offset, nodes: page.nodes };
    }
    const relation = relationByName(node, relationName);
    if (!relation)
        return { total: 0, offset: from, nodes: [] };
    // (0, false): spinal-model-graph 3.x and 4.0 answer [] to getChildren() with no argument (2.5.x: every child)
    const all = await relation.getChildren(0, false);
    if (!paged)
        return { total: all.length, offset: 0, nodes: all };
    return { total: all.length, offset: from, nodes: all.slice(from, limit === undefined ? undefined : from + limit) };
}
/** offset and limit of a list route (?offset=&limit=), undefined when not given; throws a 400 when wrong */
function pageOfQuery(req) {
    const read = (key) => {
        const v = req.query[key];
        if (v === undefined || v === '')
            return undefined;
        const n = Number(v);
        if (!Number.isInteger(n) || n < 0)
            throw { code: 400, message: `${key} must be a positive integer` };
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
/** refused changes met by settleChanges() inside a route, given to the answer by settleGraphChanges */
const pendingRefused = [];
function settleGraphChanges(req, res, next) {
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS')
        return next();
    const send = res.send.bind(res);
    let settled = false;
    let waiting = false;
    const sendOnce = (b) => {
        waiting = false;
        if (res.headersSent)
            return;
        send(b);
    };
    res.send = function (body) {
        if (settled) {
            // (a route that answers twice: the first answer is kept, as express would, without stopping the process)
            if (!res.headersSent && !waiting)
                return send(body);
            console.warn(`[graph] ${req.method} ${req.path}: a second answer was dropped`);
            return res;
        }
        settled = true;
        waiting = true;
        (0, spinal_model_graph_1.graphSettled)()
            .then((later) => {
            // (graphSettled gives the refusals of the whole program since its last call: with requests at the same time
            // one of them may carry the refusal of another)
            const refused = pendingRefused.splice(0).concat(later || []);
            if (!refused || refused.length === 0 || res.statusCode >= 400)
                return sendOnce(body);
            const what = refused.map((r) => r.what);
            console.warn(`[graph] ${req.method} ${req.path}: the hub refused ${what.length} change(s) of links`);
            res.status(409);
            res.type('json');
            let result = body;
            if (typeof body === 'string') {
                try {
                    result = JSON.parse(body);
                }
                catch (e) {
                    result = body;
                }
            }
            else if (Buffer.isBuffer(body)) {
                result = undefined;
            }
            return sendOnce(JSON.stringify({
                message: 'the hub refused a change of links: it was taken back',
                refused: what,
                result,
            }));
        })
            .catch((e) => {
            console.error('[graph] graphSettled failed', e?.message || e);
            sendOnce(body);
        });
        return res;
    };
    next();
}
/**
 * Waits until the hub answered the changes of links made so far (a hub that keeps its nodes as models of the hub):
 * a node created by them has its dynamic id afterwards. On a hub that was not converted there is nothing to wait for.
 * The changes the hub refused are logged and stay for the answer of the request (settleGraphChanges: 409).
 */
async function settleChanges() {
    try {
        const refused = await (0, spinal_model_graph_1.graphSettled)();
        if (refused && refused.length) {
            pendingRefused.push(...refused);
            console.warn(`[graph] the hub refused ${refused.length} change(s) of links`);
        }
    }
    catch (e) {
        console.error('[graph] graphSettled failed', e?.message || e);
    }
}
/**
 * The new context into the graph of the profile. In this program the graph of the profile is the graph itself, where
 * the context was already added: addContext then refused ("Cannot add a child twice"), out of the request when it
 * was not awaited, which stopped the process (every stack, also before the graph library 4.0).
 */
async function addContextToProfileGraph(userGraph, context) {
    if (!userGraph)
        return;
    try {
        await userGraph.addContext(context);
    }
    catch (e) {
        if (!/twice/.test(String(e?.message)))
            throw e;
    }
}
/**
 * The child is in the relation. Not the synchronous getChildrenIds(): on a converted hub the ids of the children of a
 * large relation (more than --graph-list-max) do not come with the node and it throws (children-not-listed).
 */
async function relationHasChild(relation, child) {
    if (!relation || !child)
        return false;
    const id = child.getId().get();
    if (typeof relation.getChildrenIdsAsync === 'function')
        return (await relation.getChildrenIdsAsync()).includes(id);
    return relation.getChildrenIds().includes(id);
}
//# sourceMappingURL=graphHub.js.map