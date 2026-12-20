"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const requestUtilities_1 = require("../../../utilities/requestUtilities");
const spinal_model_analysis_1 = require("spinal-model-analysis");
const spinal_env_viewer_graph_service_1 = require("spinal-env-viewer-graph-service");
/**
 * The migration check (spinal-model-analysis: AnalysisMigrationService): the stored analytics that
 * a save would now refuse — the module's checks have grown stricter since some were saved — and,
 * for each, the fixes proposed and the config with them applied. Read only: nothing is saved; the
 * fixed config is for a person to review, then save with PUT /analysis/analytics/{analyticId}.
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
    /**
     * @swagger
     * /api/v1/analysis/migration-check:
     *   get:
     *     security:
     *       - bearerAuth:
     *           - readOnly
     *     summary: The stored analytics a save would now refuse, with the fixes proposed
     *     description: >
     *       Reads every analytic of the analysis contexts (or of one context) as GET /analytics/{analyticId} gives
     *       it, and checks it as a save would. For each analytic, "verdict" is ok (a save accepts it), fixable (the
     *       fixes proposed make it pass), manual (some errors need a person: remainingErrors) or unreadable. A fix
     *       has an "effect": none (the analytic runs exactly as before) or check (the block may now receive
     *       something else). "fixedConfig" is the config with the fixes applied. Nothing is written.
     *     tags:
     *       - Analysis
     *     parameters:
     *       - in: query
     *         name: contextId
     *         required: false
     *         schema:
     *           type: string
     *           description: server_id of one analysis context to check (default all)
     *       - in: query
     *         name: locale
     *         required: false
     *         schema:
     *           type: string
     *           description: language of the fix descriptions, "fr" or "en" (default "en")
     *     responses:
     *       200:
     *         description: "{ moduleVersion, checkedAt, counts: { ok, fixable, manual, unreadable }, analytics: [...] } — the refused analytics first"
     *       400:
     *         description: The graph or the context could not be loaded
     */
    app.get('/api/v1/analysis/migration-check', async (req, res) => {
        try {
            const profileId = (0, requestUtilities_1.getProfileId)(req);
            const { contextId, locale } = req.query;
            let contexts;
            if (contextId !== undefined && `${contextId}` !== '') {
                const contextNode = await spinalAPIMiddleware.load(parseInt(`${contextId}`, 10), profileId);
                spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(contextNode);
                contexts = [contextNode];
            }
            const graph = contexts ? undefined : await spinalAPIMiddleware.getProfileGraph(profileId);
            const report = await spinal_model_analysis_1.spinalAnalysisMigrationService.checkStoredAnalytics(graph, { locale, contexts: contexts });
            return res.json({ data: report, meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
    /**
     * @swagger
     * /api/v1/analysis/analytics/{analyticId}/migration-check:
     *   get:
     *     security:
     *       - bearerAuth:
     *           - readOnly
     *     summary: Whether a save would now refuse this analytic, with the fixes proposed
     *     description: The check of GET /analysis/migration-check, for one analytic. Nothing is written.
     *     tags:
     *       - Analysis
     *     parameters:
     *       - in: path
     *         name: analyticId
     *         required: true
     *         schema:
     *           type: string
     *           description: server_id of the analytic
     *       - in: query
     *         name: locale
     *         required: false
     *         schema:
     *           type: string
     *           description: language of the fix descriptions, "fr" or "en" (default "en")
     *     responses:
     *       200:
     *         description: "{ analysisId, analysisName, contextName, active, verdict, errors, fixes, remainingErrors, fixedConfig? }"
     *       400:
     *         description: The analytic could not be loaded
     */
    app.get('/api/v1/analysis/analytics/:analyticId/migration-check', async (req, res) => {
        try {
            const analysisNode = await spinalAPIMiddleware.load(parseInt(req.params.analyticId, 10), (0, requestUtilities_1.getProfileId)(req));
            spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(analysisNode);
            const check = await spinal_model_analysis_1.spinalAnalysisMigrationService.checkStoredAnalytic(analysisNode, {
                locale: req.query.locale,
            });
            return res.json({ data: check, meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
};
//# sourceMappingURL=migrationCheck.js.map