"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const corseChildrenAndParentNode_1 = require("../../utilities/corseChildrenAndParentNode");
const spinal_model_graph_1 = require("spinal-model-graph");
const requestUtilities_1 = require("../../utilities/requestUtilities");
const graphHub_1 = require("../../utilities/graphHub");
module.exports = function (logger, app, spinalAPIMiddleware) {
    /**
    * @swagger
    * /api/v1/relation/{id}/children_node:
    *   get:
    *     security:
    *       - bearerAuth:
    *         - readOnly
    *     description: Return cildrens of relation node
    *     summary: Get childrens of relation with given ID node
    *     deprecated: true
    *     tags:
    *       - Nodes
    *     parameters:
    *      - in: path
    *        name: id
    *        description: the dynamic ID of a relation (children_relation_list / parent_relation_list of a node). Deprecated, use GET /api/v2/node/{id}/relation/{relationName}/children_node. On a hub that keeps its nodes as models of the hub (converted, SpinalHub 4.7.0 alpha) a relation has no dynamic id and this route answers 410
    *        required: true
    *        schema:
    *          type: integer
    *          format: int64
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
    *       410:
    *         description: Deprecated route, not available on a hub that keeps its nodes as models of the hub
    */
    app.get("/api/v1/relation/:id/children_node", async (req, res, next) => {
        if ((0, graphHub_1.hubKeepsNodes)()) {
            return res.status(410).send('GET /api/v1/relation/{id}/children_node is deprecated: on this hub a relation has no dynamic id. ' +
                'Use GET /api/v2/node/{nodeDynamicId}/relation/{relationName}/children_node (nodeDynamicId and name are given ' +
                'by children_relation_list / parent_relation_list)');
        }
        try {
            let nodes;
            var node_list = [];
            const profileId = (0, requestUtilities_1.getProfileId)(req);
            const relation = await spinalAPIMiddleware.load(parseInt(req.params.id, 10), profileId);
            if (relation instanceof spinal_model_graph_1.SpinalRelationLstPtr || relation instanceof spinal_model_graph_1.SpinalRelationPtrLst || relation instanceof spinal_model_graph_1.SpinalRelationRef) {
                // (0, false): spinal-model-graph 3.x and 4.0 answer [] to getChildren() with no argument (2.5.x: every child)
                nodes = await relation.getChildren(0, false);
                for (let index = 0; index < nodes.length; index++) {
                    const children_node = (0, corseChildrenAndParentNode_1.childrensNode)(nodes[index]);
                    const parent_node = await (0, corseChildrenAndParentNode_1.parentsNode)(nodes[index]);
                    const info = {
                        dynamicId: nodes[index]._server_id,
                        staticId: nodes[index].getId().get(),
                        name: nodes[index].getName().get(),
                        type: nodes[index].getType().get(),
                        children_relation_list: children_node,
                        parent_relation_list: parent_node
                    };
                    node_list.push(info);
                }
            }
        }
        catch (error) {
            if (error.code && error.message)
                return res.status(error.code).send(error.message);
            return res.status(500).send(error.message);
        }
        res.json(node_list);
    });
};
//# sourceMappingURL=relationChildrenNode.js.map