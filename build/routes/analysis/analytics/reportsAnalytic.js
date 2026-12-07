"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const requestUtilities_1 = require("../../../utilities/requestUtilities");
const spinal_model_analysis_1 = require("spinal-model-analysis");
const spinal_env_viewer_graph_service_1 = require("spinal-env-viewer-graph-service");
/**
 * The execution reports an analytic keeps: its last runs and its last runs in error — by the
 * analysis organ on its triggers, or through POST /execute (the builder's « Simuler »). How many
 * is a setting of the analytic ("reports": { keep, keepFailed, detailed }, 5 and 5 by default).
 * The logic lives in spinal-model-analysis (AnalysisReportService); these routes load and pass on.
 */
module.exports = function (logger, app, spinalAPIMiddleware) {
    const meta = { analysisModuleVersion: spinal_model_analysis_1.VERSION };
    const handleError = (res, error) => {
        if (error?.code && error?.message)
            return res.status(error.code).send(error.message);
        if (error?.message)
            return res.status(400).send(error.message);
        console.error(error);
        return res.status(400).send(error);
    };
    const load = async (req, id) => {
        const node = await spinalAPIMiddleware.load(parseInt(id, 10), (0, requestUtilities_1.getProfileId)(req));
        spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(node);
        return node;
    };
    /**
     * @swagger
     * /api/v1/analysis/analytics/{analyticId}/reports:
     *   get:
     *     security:
     *       - bearerAuth:
     *           - read
     *     summary: The execution reports an analytic keeps
     *     description: Their summaries, newest first — when and how long it ran, who ran it (the organ and its trigger, or the API), its status and counts. "outdated" marks a report of an older version of the analytic (it was modified since). Loads no report in full.
     *     tags:
     *       - Analysis
     *     parameters:
     *       - in: path
     *         name: analyticId
     *         required: true
     *         schema:
     *           type: string
     *           description: server_id of the analytic
     *     responses:
     *       200:
     *         description: "{ analysisId, revision, settings, reports }"
     *       400:
     *         description: The analytic could not be loaded
     */
    app.get('/api/v1/analysis/analytics/:analyticId/reports', async (req, res) => {
        try {
            const analysisNode = await load(req, req.params.analyticId);
            const listing = await spinal_model_analysis_1.spinalAnalysisReportService.listReports(analysisNode);
            return res.json({ data: listing, meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
    /**
     * @swagger
     * /api/v1/analysis/analytics/{analyticId}/reports/{reportId}:
     *   get:
     *     security:
     *       - bearerAuth:
     *           - read
     *     summary: An execution report in full
     *     description: The summary, and the result as POST /execute returns it, made smaller to be kept (failing work nodes first; long arrays stored as { "_truncatedArray" { length, items } }; "trimmed" lists what was left out).
     *     tags:
     *       - Analysis
     *     parameters:
     *       - in: path
     *         name: analyticId
     *         required: true
     *         schema:
     *           type: string
     *       - in: path
     *         name: reportId
     *         required: true
     *         schema:
     *           type: string
     *     responses:
     *       200:
     *         description: The report
     *       404:
     *         description: The analytic keeps no such report (any more)
     */
    app.get('/api/v1/analysis/analytics/:analyticId/reports/:reportId', async (req, res) => {
        try {
            const analysisNode = await load(req, req.params.analyticId);
            const report = await spinal_model_analysis_1.spinalAnalysisReportService.getReport(analysisNode, req.params.reportId);
            if (!report)
                return res.status(404).send(`No report "${req.params.reportId}" for this analytic`);
            return res.json({ data: report, meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
    /**
     * @swagger
     * /api/v1/analysis/analytics/{analyticId}/reports:
     *   delete:
     *     security:
     *       - bearerAuth:
     *           - write
     *     summary: Empty an analytic's execution reports
     *     tags:
     *       - Analysis
     *     parameters:
     *       - in: path
     *         name: analyticId
     *         required: true
     *         schema:
     *           type: string
     *     responses:
     *       200:
     *         description: "{ cleared: number of reports removed }"
     */
    app.delete('/api/v1/analysis/analytics/:analyticId/reports', async (req, res) => {
        try {
            const analysisNode = await load(req, req.params.analyticId);
            const cleared = await spinal_model_analysis_1.spinalAnalysisReportService.clearReports(analysisNode);
            return res.json({ data: { cleared }, meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
    /**
     * @swagger
     * /api/v1/analysis/contexts/{contextId}/analytics/reports/latest:
     *   get:
     *     security:
     *       - bearerAuth:
     *           - read
     *     summary: The newest execution report of each analytic of a context
     *     description: Per analytic (by server_id), the summary of its newest report, or null — for a list to show how each one last ran.
     *     tags:
     *       - Analysis
     *     parameters:
     *       - in: path
     *         name: contextId
     *         required: true
     *         schema:
     *           type: string
     *     responses:
     *       200:
     *         description: "{ [analyticServerId]: summary | null }"
     */
    app.get('/api/v1/analysis/contexts/:contextId/analytics/reports/latest', async (req, res) => {
        try {
            const contextNode = await load(req, req.params.contextId);
            const analytics = await spinal_model_analysis_1.spinalAnalyticNodeManagerService.getAnalysisNodesByContextNode(contextNode);
            const latest = {};
            for (const analysisNode of analytics) {
                spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(analysisNode);
                const key = String(analysisNode._server_id ?? analysisNode.getId().get());
                try {
                    latest[key] = (await spinal_model_analysis_1.spinalAnalysisReportService.getLatestSummary(analysisNode)) ?? null;
                }
                catch (error) {
                    logger?.warn?.(`[reports] latest report of ${key} unreadable: ${error?.message ?? error}`);
                    latest[key] = null;
                }
            }
            return res.json({ data: latest, meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
};
//# sourceMappingURL=reportsAnalytic.js.map