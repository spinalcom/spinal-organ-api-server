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
const corseChildrenAndParentNode_1 = require("../../utilities/corseChildrenAndParentNode");
const requestUtilities_1 = require("../../utilities/requestUtilities");
const graphHub_1 = require("../../utilities/graphHub");
// The relation routes of v2: a relation is named by its node (dynamic id) and its name, on every hub. They replace
// GET /api/v1/relation/{id}/children_node and /parent_node, whose input (the dynamic id of a relation) does not
// exist on a hub that keeps its nodes as models of the hub (converted, SpinalHub 4.7.0 alpha).
async function nodeOfRelation(spinalAPIMiddleware, req) {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0)
        throw { code: 400, message: 'id must be the dynamic id of a node' };
    const node = await spinalAPIMiddleware.load(id, (0, requestUtilities_1.getProfileId)(req));
    if (!node || typeof node.getRelationNames !== 'function') {
        throw { code: 400, message: `${id} is not the dynamic id of a node` };
    }
    if (!(0, graphHub_1.relationByName)(node, req.params.relationName)) {
        throw { code: 404, message: `the node ${id} has no relation ${req.params.relationName}` };
    }
    return node;
}
async function nodeItem(node) {
    return {
        dynamicId: node._server_id,
        staticId: node.getId().get(),
        name: node.getName().get(),
        type: node.getType().get(),
        children_relation_list: (0, corseChildrenAndParentNode_1.childrensNode)(node),
        parent_relation_list: await (0, corseChildrenAndParentNode_1.parentsNode)(node),
    };
}
function sendError(res, error) {
    if (error?.code && error?.message)
        return res.status(error.code).send(error.message);
    return res.status(500).send(error?.message || String(error));
}
module.exports = function (logger, app, spinalAPIMiddleware) {
    /**
     * @swagger
     * /api/v2/node/{id}/relation/{relationName}/children_node:
     *   get:
     *     security:
     *       - bearerAuth:
     *         - readOnly
     *     description: The children of a relation of a node, the relation named by the node and its name (nodeDynamicId
     *       and name of an item of children_relation_list / parent_relation_list). Replaces
     *       GET /api/v1/relation/{id}/children_node. With offset and/or limit, a page of the children (on a hub that keeps
     *       its nodes as models of the hub only that page is loaded) and the header X-Total-Count.
     *     summary: Get the children of a relation of a node
     *     tags:
     *       - Nodes
     *     parameters:
     *      - in: path
     *        name: id
     *        description: the dynamic ID of the node the relation belongs to
     *        required: true
     *        schema:
     *          type: integer
     *          format: int64
     *      - in: path
     *        name: relationName
     *        required: true
     *        schema:
     *          type: string
     *      - in: query
     *        name: offset
     *        required: false
     *        schema:
     *          type: integer
     *      - in: query
     *        name: limit
     *        required: false
     *        schema:
     *          type: integer
     *     responses:
     *       200:
     *         description: Success
     *         content:
     *           application/json:
     *             schema:
     *               type: array
     *               items:
     *                $ref: '#/components/schemas/Node'
     *       400:
     *         description: Bad request
     *       404:
     *         description: The node has no relation of that name
     */
    app.get('/api/v2/node/:id/relation/:relationName/children_node', async (req, res) => {
        try {
            const { offset, limit } = (0, graphHub_1.pageOfQuery)(req);
            const node = await nodeOfRelation(spinalAPIMiddleware, req);
            const page = await (0, graphHub_1.relationChildren)(node, req.params.relationName, offset, limit);
            const list = [];
            for (const child of page.nodes)
                list.push(await nodeItem(child));
            if (offset !== undefined || limit !== undefined)
                res.setHeader('X-Total-Count', String(page.total));
            return res.json(list);
        }
        catch (error) {
            return sendError(res, error);
        }
    });
    /**
     * @swagger
     * /api/v2/node/{id}/relation/{relationName}/parent_node:
     *   get:
     *     security:
     *       - bearerAuth:
     *         - readOnly
     *     description: The node a relation belongs to (its parent), the relation named by that node and its name.
     *       Replaces GET /api/v1/relation/{id}/parent_node.
     *     summary: Get the parent of a relation of a node
     *     tags:
     *       - Nodes
     *     parameters:
     *      - in: path
     *        name: id
     *        description: the dynamic ID of the node the relation belongs to
     *        required: true
     *        schema:
     *          type: integer
     *          format: int64
     *      - in: path
     *        name: relationName
     *        required: true
     *        schema:
     *          type: string
     *     responses:
     *       200:
     *         description: Success
     *         content:
     *           application/json:
     *             schema:
     *                $ref: '#/components/schemas/Node'
     *       400:
     *         description: Bad request
     *       404:
     *         description: The node has no relation of that name
     */
    app.get('/api/v2/node/:id/relation/:relationName/parent_node', async (req, res) => {
        try {
            const node = await nodeOfRelation(spinalAPIMiddleware, req);
            return res.json(await nodeItem(node));
        }
        catch (error) {
            return sendError(res, error);
        }
    });
};
//# sourceMappingURL=relationByName.js.map