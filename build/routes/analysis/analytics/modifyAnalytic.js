"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const requestUtilities_1 = require("../../../utilities/requestUtilities");
const spinal_model_analysis_1 = require("spinal-model-analysis");
const spinal_env_viewer_graph_service_1 = require("spinal-env-viewer-graph-service");
const awaitSync_1 = require("../../../utilities/awaitSync");
const versionNote_1 = require("./versionNote");
module.exports = function (logger, app, spinalAPIMiddleware) {
    /**
     * @swagger
     * /api/v1/analysis/analytics/{analyticId}:
     *   put:
     *     security:
     *       - bearerAuth:
     *           - write
     *     summary: Update (full replace) a specific analytic by its ID
     *     description: >
     *       Updates an existing analytic in place from a JSON descriptor (IAnalysisConfigJSON shape).
     *       The analytic node keeps its id/server_id. Name, description, concurrency and status are
     *       updated directly on the node; the anchor link, the three workflows and the triggers are
     *       wiped and rebuilt from the body (workflow DAGs are rebuilt rather than diffed/patched).
     *       This is a FULL REPLACE: optional fields that are omitted revert to their defaults
     *       (concurrency -> BOUNDED/10, status -> Inactive, no anchor, no triggers). To preserve the
     *       current values, GET the analytic first and send it back with your changes applied.
     *       contextName is ignored (the analytic stays in its existing context). anchorNodeId is
     *       expected to be a numeric server_id and is converted to the internal SpinalNode id.
     *     tags:
     *       - Analysis
     *     parameters:
     *       - in: path
     *         name: analyticId
     *         required: true
     *         schema:
     *           type: string
     *           description: server_id of the analytic to update
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required:
     *               - analysisName
     *             properties:
     *               analysisName:
     *                 type: string
     *               description:
     *                 type: string
     *               anchorNodeId:
     *                 type: string
     *                 description: server_id of the node to use as the anchor target
     *               concurrency:
     *                 type: object
     *               status:
     *                 type: string
     *                 enum: [Active, Inactive]
     *               worknodeResolver:
     *                 type: object
     *               inputWorkflow:
     *                 type: object
     *               executionWorkflow:
     *                 type: object
     *               triggers:
     *                 type: array
     *                 items:
     *                   type: object
     *               versionComment:
     *                 type: string
     *                 description: A comment kept with the version this save makes (see GET …/versions); not part of the analytic
     *               versionAuthor:
     *                 type: string
     *                 description: Who saves, kept with the version; not part of the analytic
     *     responses:
     *       200:
     *         description: Analytic successfully updated (returns the updated details)
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 data:
     *                   type: object
     *                   description: The updated analytic config (IAnalysisConfigJSON)
     *                 meta:
     *                   type: object
     *                   properties:
     *                     analysisModuleVersion:
     *                       type: string
     *       400:
     *         description: The body is invalid, or the analytic could not be loaded or replaced.
     */
    app.put("/api/v1/analysis/analytics/:analyticId", async (req, res, next) => {
        try {
            const profileId = (0, requestUtilities_1.getProfileId)(req);
            const analyticId = req.params.analyticId;
            // "versionComment" / "versionAuthor" describe the version this save makes: not part of the config.
            const { config: body, version } = (0, versionNote_1.takeVersionNote)(req.body);
            const analyticNode = await spinalAPIMiddleware.load(parseInt(analyticId, 10), profileId);
            spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(analyticNode);
            // The analytic stays in its existing context — resolve it to satisfy validation.
            const contextNode = await spinal_model_analysis_1.spinalAnalyticNodeManagerService.getContextOfAnalytic(analyticNode);
            const config = {
                ...body,
                contextName: contextNode.getName().get(),
            };
            // Convert anchor server_id ->  node id (same as create).
            if (body.anchorNodeId !== undefined && body.anchorNodeId !== null && `${body.anchorNodeId}` !== '') {
                const anchorNode = await spinalAPIMiddleware.load(parseInt(`${body.anchorNodeId}`, 10), profileId);
                spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(anchorNode);
                config.anchorNodeId = anchorNode.getId().get();
            }
            else {
                delete config.anchorNodeId;
            }
            // With its MACRO blocks checked against the macros of this BOS.
            const errors = await spinal_model_analysis_1.spinalAnalysisFactoryService.validateConfigIn(config, analyticNode);
            if (errors.length > 0) {
                return res.status(400).json({ errors });
            }
            await spinal_model_analysis_1.spinalAnalysisFactoryService.updateFromJSON(analyticNode, config, { version });
            await (0, awaitSync_1.awaitSync)(analyticNode);
            const details = await spinal_model_analysis_1.spinalAnalyticNodeManagerService.getAnalyticDetails(analyticNode);
            return res.json({
                data: details,
                meta: {
                    analysisModuleVersion: spinal_model_analysis_1.VERSION
                }
            });
        }
        catch (error) {
            if (error?.code && error?.message) {
                return res.status(error.code).send(error.message);
            }
            if (error?.message) {
                return res.status(400).send(error.message);
            }
            console.error(error);
            return res.status(400).send(error);
        }
    });
};
//# sourceMappingURL=modifyAnalytic.js.map