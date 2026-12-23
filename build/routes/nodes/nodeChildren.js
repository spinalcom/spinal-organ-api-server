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
   *   get:
   *     security:
   *       - bearerAuth:
   *         - readOnly
   *     description: Return node's children
   *     summary: Gets Node children
   *     tags:
   *       - Nodes
   *     parameters:
   *      - in: path
   *        name: id
   *        description: use the dynamic ID
   *        required: true
   *        schema:
   *          type: integer
   *          format: int64
   *      - in: query
   *        name: offset
   *        description: a page of the children from this one (with limit); the header X-Total-Count gives the number of children
   *        required: false
   *        schema:
   *          type: integer
   *      - in: query
   *        name: limit
   *        description: at most this many children (a page; on a hub that keeps its nodes as models of the hub only the page is loaded)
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
   *                 $ref: '#/components/schemas/BasicNode'
   *
   *       400:
   *         description: Bad request
    */
    app.get("/api/v1/node/:id/children", async (req, res, next) => {
        try {
            const profileId = (0, requestUtilities_1.getProfileId)(req);
            const page = (0, graphHub_1.pageOfQuery)(req);
            const info = await (0, getChildrenNodesInfo_1.getChildrenNodesInfo)(spinalAPIMiddleware, profileId, parseInt(req.params.id, 10), undefined, undefined, page);
            if (page.total !== undefined)
                res.setHeader('X-Total-Count', String(page.total));
            return res.json(info);
        }
        catch (error) {
            if (error.code && error.message)
                return res.status(error.code).send(error.message);
            if (error.message)
                return res.status(400).send(error.message);
            console.error(error);
            return res.status(400).send("ko");
        }
    });
};
//# sourceMappingURL=nodeChildren.js.map