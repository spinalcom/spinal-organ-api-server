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
const requestUtilities_1 = require("../../utilities/requestUtilities");
const getChildrenNodesInfo_1 = require("../../utilities/getChildrenNodesInfo");
const graphHub_1 = require("../../utilities/graphHub");
module.exports = function (logger, app, spinalAPIMiddleware) {
    /**
     * @swagger
     * /api/v1/node/{id}/children:
     *   post:
     *     security:
     *       - bearerAuth:
     *         - readOnly
     *     description: Return node's children based on specified relations
     *     summary: Gets Node children by relations (POST)
     *     tags:
     *       - Nodes
     *     parameters:
     *       - in: path
     *         name: id
     *         description: Node dynamic Id
     *         required: true
     *         schema:
     *           type: integer
     *           format: int64
     *       - in: query
     *         name: offset
     *         description: a page of the children from this one (with limit); the header X-Total-Count gives the number of children
     *         required: false
     *         schema:
     *           type: integer
     *       - in: query
     *         name: limit
     *         description: at most this many children (a page; on a hub that keeps its nodes as models of the hub only the page is loaded)
     *         required: false
     *         schema:
     *           type: integer
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: array
     *             items:
     *               type: string
     *     responses:
     *       200:
     *         description: Success
     *         content:
     *           application/json:
     *             schema:
     *               type: array
     *               items:
     *                 $ref: '#/components/schemas/BasicNode'
     *       400:
     *         description: Bad request
     */
    app.post("/api/v1/node/:id/children", async (req, res) => {
        try {
            const profileId = (0, requestUtilities_1.getProfileId)(req);
            const nodeId = parseInt(req.params.id, 10);
            const relations = req.body;
            if (!Array.isArray(relations)) {
                return res.status(400).send("Invalid relations format; an array is expected");
            }
            const page = (0, graphHub_1.pageOfQuery)(req);
            const childrenInfo = await (0, getChildrenNodesInfo_1.getChildrenNodesInfo)(spinalAPIMiddleware, profileId, nodeId, relations, undefined, page);
            if (page.total !== undefined)
                res.setHeader('X-Total-Count', String(page.total));
            res.json(childrenInfo);
        }
        catch (error) {
            if (error.code && error.message)
                return res.status(error.code).send(error.message);
            return res.status(400).send("ko");
        }
    });
};
//# sourceMappingURL=nodeChildrenSpecificRelations.js.map