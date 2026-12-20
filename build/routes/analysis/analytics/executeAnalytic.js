"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const requestUtilities_1 = require("../../../utilities/requestUtilities");
const spinal_model_analysis_1 = require("spinal-model-analysis");
const spinal_env_viewer_graph_service_1 = require("spinal-env-viewer-graph-service");
// Execution-result serialization now lives in spinal-model-analysis (serializeExecutionResult),
// so this route no longer needs to know how a block output (SpinalNode, spinal Model, Excel
// workbook handle, Buffer, …) turns into JSON — the module owns those shapes and keeps it correct.
module.exports = function (logger, app, spinalAPIMiddleware) {
    /**
     * @swagger
     * /api/v1/analysis/analytics/{analyticId}/execute:
     *   post:
     *     security:
     *       - bearerAuth:
     *           - write
     *     summary: Execute a specific analytic by its ID
     *     description: Runs the full analysis pipeline (worknode resolver → input workflow → execution workflow) for the given analytic, for real — the blocks that write do write — and returns the per-work-node execution results, with, per work node, what ran inside each FOREACH / FILTER / IF (subWorkflows), unless "trace" is false. To run it without writing, see POST /dry-run; to run a config that is not created, POST /analysis/simulate.
     *     tags:
     *       - Analysis
     *     parameters:
     *       - in: path
     *         name: analyticId
     *         required: true
     *         schema:
     *           type: string
     *           description: server_id of the analytic to execute
     *     requestBody:
     *       required: false
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             properties:
     *               trace:
     *                 description: false leaves out the detail of the FOREACH / FILTER / IF runs (subWorkflows); { "maxRuns" n } keeps n runs per loop, plus n among those that failed (default 50)
     *                 oneOf:
     *                   - type: boolean
     *                   - type: object
     *                     properties:
     *                       maxRuns:
     *                         type: integer
     *               report:
     *                 type: boolean
     *                 description: false keeps this run out of the analytic's execution reports (GET /reports); kept by default
     *     responses:
     *       409:
     *         description: The analysis runs only in its organ (runPolicy.organOnly, module 3.17.0) — use the dry run
     *       200:
     *         description: Analytic successfully executed
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 data:
     *                   type: object
     *                   properties:
     *                     analysisName:
     *                       type: string
     *                     totalWorkNodes:
     *                       type: integer
     *                     results:
     *                       type: array
     *                       items:
     *                         type: object
     *                         properties:
     *                           workNodeId:
     *                             type: string
     *                           workNodeName:
     *                             type: string
     *                           success:
     *                             type: boolean
     *                           inputRegisters:
     *                             type: object
     *                           executionOutputs:
     *                             type: object
     *                           error:
     *                             type: string
     *                           blockFailures:
     *                             type: array
     *                             description: Blocks that failed or were skipped; inside a FOREACH / FILTER / IF, "within" says which element or branch
     *                             items:
     *                               type: object
     *                           subWorkflows:
     *                             type: array
     *                             description: Per FOREACH / FILTER / IF, its runs (element or branch) with what the blocks inside gave
     *                             items:
     *                               type: object
     *                 meta:
     *                   type: object
     *                   properties:
     *                     analysisModuleVersion:
     *                       type: string
     *       400:
     *         description: The analytic could not be loaded, or the execution failed.
     */
    app.post("/api/v1/analysis/analytics/:analyticId/execute", async (req, res, next) => {
        try {
            const profileId = (0, requestUtilities_1.getProfileId)(req);
            const analyticId = req.params.analyticId;
            const analysisNode = await spinalAPIMiddleware.load(parseInt(analyticId, 10), profileId);
            spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(analysisNode);
            // An analysis that runs only in its organ (spinal-model-analysis 3.17.0) is not run here for
            // real: it would run beside the organ, and a partner could get the same creation twice.
            const runPolicy = await spinal_model_analysis_1.spinalAnalyticNodeManagerService.getRunPolicy?.(analysisNode).catch(() => undefined);
            if (runPolicy?.organOnly) {
                return res.status(409).send('This analysis runs only in its organ (runPolicy.organOnly): « Exécuter » would run it a second time beside the organ. ' +
                    'Use « Simuler » or the dry run (POST /api/v1/analysis/analytics/:analyticId/dry-run), which write and send nothing.');
            }
            // What ran inside each FOREACH / FILTER / IF, unless asked not to — the builder's
            // « Exécuter » shows it on the blocks inside.
            const asked = req.body?.trace;
            const trace = asked === false
                ? false
                : asked && typeof asked === 'object' && Number.isFinite(Number(asked.maxRuns))
                    ? { maxRuns: Number(asked.maxRuns) }
                    : true;
            // Kept among the analytic's execution reports (GET /reports), unless "report": false.
            const report = req.body?.report === false ? undefined : { kind: 'api' };
            const result = await spinal_model_analysis_1.spinalAnalysisExecutionService.executeAnalysis(analysisNode, { trace, report });
            return res.json({
                data: (0, spinal_model_analysis_1.serializeExecutionResult)(result),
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
//# sourceMappingURL=executeAnalytic.js.map