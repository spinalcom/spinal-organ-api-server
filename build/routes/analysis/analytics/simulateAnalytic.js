"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const requestUtilities_1 = require("../../../utilities/requestUtilities");
const spinal_model_analysis_1 = require("spinal-model-analysis");
const spinal_env_viewer_graph_service_1 = require("spinal-env-viewer-graph-service");
/**
 * Runs that write nothing (spinal-model-analysis: AnalysisRunOptions.dryRun, AnalysisSimulationService):
 * - POST /analysis/simulate runs an analysis config that is not created — the builder's « Simuler »;
 * - POST /analysis/analytics/:id/dry-run runs an analytic as it is saved.
 * Both run on the building's real nodes. The blocks that change something (attributes, current
 * values, nodes, links, files, mails, tickets, HTTP calls other than GET) do not run: the result
 * says what each would have been given (blockFailures, reason "dryRun"). The timeseries blocks list
 * the points they would have written (dryRun.writes). Nothing is kept in the analytic's history.
 *
 * Declared "write" like POST /execute, though they write nothing: they can make this server send
 * HTTP GET requests and pings (CURL_REQUEST GET, PING run).
 */
module.exports = function (logger, app, spinalAPIMiddleware) {
    const meta = { analysisModuleVersion: spinal_model_analysis_1.VERSION };
    const handleError = (res, error) => {
        if (error instanceof spinal_model_analysis_1.AnalysisConfigError || Array.isArray(error?.errors)) {
            return res.status(400).json({ errors: error.errors });
        }
        if (error?.code && error?.message)
            return res.status(error.code).send(error.message);
        if (error?.message)
            return res.status(400).send(error.message);
        console.error(error);
        return res.status(400).send(error);
    };
    /** "trace" from a body: false, { maxRuns }, or everything (default). */
    const traceParam = (asked) => {
        if (asked === false)
            return false;
        const maxRuns = asked && typeof asked === 'object' ? Number(asked.maxRuns) : NaN;
        return Number.isFinite(maxRuns) ? { maxRuns } : true;
    };
    /**
     * @swagger
     * /api/v1/analysis/simulate:
     *   post:
     *     security:
     *       - bearerAuth:
     *           - write
     *     summary: Simulate an analysis config that is not created
     *     description: >
     *       Runs the config — the same JSON as POST /analysis/contexts/{contextId}/analytics — on the building's
     *       real nodes, writing nothing and creating nothing. The blocks that change something do not run; the
     *       result says what each would have been given (blockFailures, reason "dryRun"), and dryRun.writes lists
     *       the points the timeseries blocks would have written. A config the creation would refuse is refused
     *       the same way (400, { errors }). Triggers are not checked: they do not change a run.
     *     tags:
     *       - Analysis
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required:
     *               - anchorNodeId
     *             properties:
     *               anchorNodeId:
     *                 type: string
     *                 description: server_id (dynamicId) of the node the analysis works from
     *               trace:
     *                 description: false leaves out the detail of the FOREACH / FILTER / IF runs; { "maxRuns" n } keeps n runs per loop (default 50)
     *     responses:
     *       200:
     *         description: The result, as POST /execute returns it, with "dryRun" { writes }
     *       400:
     *         description: The config is refused ({ errors }), or the anchor could not be loaded
     */
    app.post('/api/v1/analysis/simulate', async (req, res) => {
        try {
            const profileId = (0, requestUtilities_1.getProfileId)(req);
            const body = (req.body ?? {});
            const { trace, ...config } = body;
            let anchorTarget;
            if (config.anchorNodeId !== undefined && config.anchorNodeId !== null && `${config.anchorNodeId}` !== '') {
                anchorTarget = await spinalAPIMiddleware.load(parseInt(`${config.anchorNodeId}`, 10), profileId);
                spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(anchorTarget);
            }
            const result = await spinal_model_analysis_1.spinalAnalysisSimulationService.simulate(config, {
                anchorTarget,
                trace: traceParam(trace),
                // The macros its MACRO blocks call are this BOS's.
                graph: (await spinalAPIMiddleware.getProfileGraph(profileId)),
            });
            return res.json({ data: (0, spinal_model_analysis_1.serializeExecutionResult)(result), meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
    /**
     * @swagger
     * /api/v1/analysis/analytics/{analyticId}/dry-run:
     *   post:
     *     security:
     *       - bearerAuth:
     *           - write
     *     summary: Run an analytic without writing anything (dry run)
     *     description: >
     *       Runs the analytic as it is saved, on the building's real nodes, like POST /execute — but the blocks
     *       that change something do not run: the result says what each would have been given (blockFailures,
     *       reason "dryRun"), and dryRun.writes lists the points the timeseries blocks would have written.
     *       Not kept in the analytic's execution history.
     *     tags:
     *       - Analysis
     *     parameters:
     *       - in: path
     *         name: analyticId
     *         required: true
     *         schema:
     *           type: string
     *           description: server_id of the analytic
     *     requestBody:
     *       required: false
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             properties:
     *               trace:
     *                 description: false leaves out the detail of the FOREACH / FILTER / IF runs; { "maxRuns" n } keeps n runs per loop (default 50)
     *     responses:
     *       200:
     *         description: The result, as POST /execute returns it, with "dryRun" { writes }
     *       400:
     *         description: The analytic could not be loaded, or the run failed
     */
    app.post('/api/v1/analysis/analytics/:analyticId/dry-run', async (req, res) => {
        try {
            const analysisNode = await spinalAPIMiddleware.load(parseInt(req.params.analyticId, 10), (0, requestUtilities_1.getProfileId)(req));
            spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(analysisNode);
            const result = await spinal_model_analysis_1.spinalAnalysisExecutionService.executeAnalysis(analysisNode, {
                dryRun: true,
                trace: traceParam(req.body?.trace),
            });
            return res.json({ data: (0, spinal_model_analysis_1.serializeExecutionResult)(result), meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
};
//# sourceMappingURL=simulateAnalytic.js.map