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
const graphHub_1 = require("../../../utilities/graphHub");
const spinal_env_viewer_graph_service_1 = require("spinal-env-viewer-graph-service");
const spinal_env_viewer_task_service_1 = require("spinal-env-viewer-task-service");
const requestUtilities_1 = require("../../../utilities/requestUtilities");
module.exports = function (logger, app, spinalAPIMiddleware) {
    /**
     * @swagger
     * /api/v1/eventContext/create:
     *   post:
     *     security:
     *       - bearerAuth:
     *         - write
     *     summary: Create an event context
     *     description: >-
     *       Creates a calendar, that is a context of type `SpinalEventGroupContext`, and adds it to the
     *       profile graph. Categories and groups are then created inside it with
     *       `/api/v1/eventContext/{id}/create_category` and
     *       `/api/v1/eventContext/{ContextId}/eventCategory/{CategoryId}/create_group`.
     *     tags:
     *       - Calendar & Event
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required:
     *               - contextName
     *             properties:
     *               contextName:
     *                 type: string
     *     responses:
     *       200:
     *         description: The created event context.
     *         content:
     *           application/json:
     *             schema:
     *                $ref: '#/components/schemas/Context'
     *       401:
     *         description: The profile is not allowed to write on the graph.
     *       406:
     *         description: No graph was found for the caller's profile.
     *       500:
     *         description: The context could not be created.
     */
    app.post("/api/v1/eventContext/create", async (req, res, next) => {
        try {
            const steps = [];
            const graph = await spinalAPIMiddleware.getGraph();
            await spinal_env_viewer_graph_service_1.SpinalGraphService.setGraph(graph);
            const profileId = (0, requestUtilities_1.getProfileId)(req);
            const userGraph = await spinalAPIMiddleware.getProfileGraph(profileId);
            if (!userGraph)
                res.status(406).send(`No graph found for ${profileId}`);
            const info = await spinal_env_viewer_task_service_1.SpinalEventService.createEventContext(req.body.contextName, steps);
            const context = spinal_env_viewer_graph_service_1.SpinalGraphService.getRealNode(info.id.get());
            await (0, graphHub_1.addContextToProfileGraph)(userGraph, context);
            res.status(200).json({
                name: context.getName().get(),
                staticId: context.getId().get(),
                type: context.getType().get(),
                steps: context.info.steps?.get()
            });
        }
        catch (error) {
            console.error(error);
            if (error.code && error.message)
                return res.status(error.code).send(error.message);
            res.status(500).send(error.message);
        }
    });
};
//# sourceMappingURL=createEventContext.js.map