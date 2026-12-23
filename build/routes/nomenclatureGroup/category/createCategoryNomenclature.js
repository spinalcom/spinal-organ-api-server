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
Object.defineProperty(exports, "__esModule", { value: true });
// import spinalAPIMiddleware from '../../../spinalAPIMiddleware';
const graphHub_1 = require("../../../utilities/graphHub");
const spinal_env_viewer_graph_service_1 = require("spinal-env-viewer-graph-service");
const spinal_env_viewer_plugin_nomenclature_service_1 = require("spinal-env-viewer-plugin-nomenclature-service");
const requestUtilities_1 = require("../../../utilities/requestUtilities");
module.exports = function (logger, app, spinalAPIMiddleware) {
    /**
     * @swagger
     * /api/v1/nomenclatureGroup/{id}/create_category:
     *   post:
     *     security:
     *       - bearerAuth:
     *         - write
     *     summary: Create a category in a group context
     *     description: >-
     *       Adds a category to a group context. Categories are the first level of the context; groups are
     *       then created inside them with `/api/v1/nomenclatureGroup/{contextId}/category/{categoryId}/create_group`.
     *     tags:
     *       - Nomenclature Group
     *     parameters:
     *       - in: path
     *         name: id
     *         description: Dynamic ID of the group context.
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
     *               - categoryName
     *             properties:
     *               categoryName:
     *                 type: string
     *               categoryIcon:
     *                 type: string
     *                 description: Optional display icon.
     *               categoryColor:
     *                 type: string
     *                 description: Optional display colour, stored as a `color` attribute on the category.
     *     responses:
     *       200:
     *         description: The created category.
     *         content:
     *           application/json:
     *             schema:
     *                $ref: '#/components/schemas/BasicNode'
     *       400:
     *         description: The context could not be loaded, or the category could not be created.
     *       401:
     *         description: The profile is not allowed to write on this context.
     */
    app.post("/api/v1/nomenclatureGroup/:id/create_category", async (req, res, next) => {
        try {
            const profileId = (0, requestUtilities_1.getProfileId)(req);
            const context = await spinalAPIMiddleware.load(parseInt(req.params.id, 10), profileId);
            //@ts-ignore
            spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(context);
            if (context.getType().get() === "AttributeConfigurationGroupContext") {
                const category = await spinal_env_viewer_plugin_nomenclature_service_1.spinalNomenclatureService.createCategory(req.body.categoryName, req.body.iconName, context.getId().get());
                await (0, graphHub_1.settleChanges)(); // a converted hub gives the ids of new nodes with its answer
                var info = {
                    dynamicId: category._server_id,
                    staticId: category.getId().get(),
                    name: category.getName().get(),
                    type: category.getType().get(),
                    icon: category.info.icon.get()
                };
                // groupManagerService.addCategory(context.getId().get(), req.body.categoryName, req.body.iconName)
            }
            else {
                res.status(400).send("node is not type of AttributeConfigurationGroupContext ");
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
//# sourceMappingURL=createCategoryNomenclature.js.map