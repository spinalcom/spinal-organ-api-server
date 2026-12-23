"use strict";
/*
 * Copyright 2021 SpinalCom - www.spinalcom.com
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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
// import spinalAPIMiddleware from '../../../spinalAPIMiddleware';
const graphHub_1 = require("../../../utilities/graphHub");
const spinal_env_viewer_plugin_group_manager_service_1 = __importDefault(require("spinal-env-viewer-plugin-group-manager-service"));
const spinal_env_viewer_graph_service_1 = require("spinal-env-viewer-graph-service");
const requestUtilities_1 = require("../../../utilities/requestUtilities");
module.exports = function (logger, app, spinalAPIMiddleware) {
    /**
     * @swagger
     * /api/v1/nomenclatureGroup/{contextId}/category/{categoryId}/create_group:
     *   post:
     *     security:
     *       - bearerAuth:
     *         - write
     *     summary: Create a group in a category
     *     description: >-
     *       Adds a group to a category of a group context. Items are then assigned to the group through
     *       the assignment routes of this family.
     *
     *
     *       The context must be of type `AttributeConfigurationGroupContext`.
     *     tags:
     *       - Nomenclature Group
     *     parameters:
     *       - in: path
     *         name: contextId
     *         description: Dynamic ID of the group context.
     *         required: true
     *         schema:
     *           type: integer
     *           format: int64
     *       - in: path
     *         name: categoryId
     *         description: Dynamic ID of the category, which must belong to that context.
     *         required: true
     *         schema:
     *           type: integer
     *           format: int64
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required:
     *               - groupName
     *             properties:
     *               groupName:
     *                 type: string
     *               groupColor:
     *                 type: string
     *                 description: Optional display colour.
     *               groupIcon:
     *                 type: string
     *                 description: Optional display icon.
     *     responses:
     *       200:
     *         description: The created group.
     *         content:
     *           application/json:
     *             schema:
     *                $ref: '#/components/schemas/BasicNode'
     *       400:
     *         description: >-
     *           `contextId` is not a context ("contextId does not refer to a SpinalContext"), or the
     *           category does not belong to it ("categoryId does not belong to context provided").
     *       401:
     *         description: The profile is not allowed to write on this context.
     */
    app.post("/api/v1/nomenclatureGroup/:contextId/category/:categoryId/create_group", async (req, res, next) => {
        try {
            const profileId = (0, requestUtilities_1.getProfileId)(req);
            const context = await spinalAPIMiddleware.load(parseInt(req.params.contextId, 10), profileId);
            //@ts-ignore
            spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(context);
            const category = await spinalAPIMiddleware.load(parseInt(req.params.categoryId, 10), profileId);
            //@ts-ignore
            spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(category);
            if (context instanceof spinal_env_viewer_graph_service_1.SpinalContext && category.belongsToContext(context)) {
                if (context.getType().get() === "AttributeConfigurationGroupContext") {
                    const group = await spinal_env_viewer_plugin_group_manager_service_1.default.addGroup(context.getId().get(), category.getId().get(), req.body.groupName, req.body.colorName);
                    await (0, graphHub_1.settleChanges)(); // a converted hub gives the ids of new nodes with its answer
                    var info = {
                        dynamicId: group._server_id,
                        staticId: group.getId().get(),
                        name: group.getName().get(),
                        type: group.getType().get(),
                        color: group.info.color?.get()
                    };
                }
                else {
                    res.status(400).send("node is not type of AttributeConfigurationGroupContext ");
                }
            }
            else {
                res.status(400).send("category not found in context");
            }
        }
        catch (error) {
            if (error.code && error.message)
                return res.status(error.code).send(error.message);
            res.status(400).send(error.message);
        }
        res.json(info);
    });
};
//# sourceMappingURL=createGroupNomenclature.js.map