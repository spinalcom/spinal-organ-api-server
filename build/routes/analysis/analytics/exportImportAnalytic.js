"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const requestUtilities_1 = require("../../../utilities/requestUtilities");
const spinal_model_analysis_1 = require("spinal-model-analysis");
const spinal_env_viewer_graph_service_1 = require("spinal-env-viewer-graph-service");
const awaitSync_1 = require("../../../utilities/awaitSync");
/**
 * Taking an analytic from one BOS to another (spinal-model-analysis: AnalysisExportService).
 * - GET  /analysis/analytics/:id/export  the analytic as a bundle: its config, the macros it calls, and its
 *   "targets" — what the config points at in this BOS (its anchor, the nodes named by a server id, the contexts
 *   named in parameters);
 * - POST /analysis/import/plan           reads a bundle against this BOS: the nodes that match each target, the
 *   macros this BOS already has, what a save would refuse. Nothing is created;
 * - POST /analysis/import                creates the macros that are missing and the analytic, Inactive, on the
 *   nodes chosen.
 */
module.exports = function (logger, app, spinalAPIMiddleware) {
    const meta = { analysisModuleVersion: spinal_model_analysis_1.VERSION };
    const handleError = (res, error) => {
        if (error instanceof spinal_model_analysis_1.AnalysisImportError || error instanceof spinal_model_analysis_1.MacroConfigError || Array.isArray(error?.errors)) {
            return res.status(400).json({ errors: error.errors });
        }
        if (error?.code && error?.message)
            return res.status(error.code).send(error.message);
        if (error?.message)
            return res.status(400).send(error.message);
        console.error(error);
        return res.status(400).send(error);
    };
    /**
     * @swagger
     * /api/v1/analysis/analytics/{analyticId}/export:
     *   get:
     *     security:
     *       - bearerAuth:
     *           - readOnly
     *     summary: Export an analytic as a bundle to import in another BOS
     *     description: >
     *       The bundle — { format "spinal-analysis-export", version, moduleVersion, exportedAt, analysis, macros,
     *       targets } — holds the analytic's config (Inactive, without its id), the macros it calls and those they
     *       call, and its targets: its anchor (with the names along its path from a context), the nodes named by a
     *       server id in a parameter and the contexts named in parameters. A client that keeps something beside the
     *       config (the builder's canvas layout and notes) adds it as "layout" before saving the file.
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
     *         description: "{ data: the bundle }"
     *       400:
     *         description: The analytic could not be loaded
     */
    app.get('/api/v1/analysis/analytics/:analyticId/export', async (req, res) => {
        try {
            const profileId = (0, requestUtilities_1.getProfileId)(req);
            const analysisNode = await spinalAPIMiddleware.load(parseInt(req.params.analyticId, 10), profileId);
            spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(analysisNode);
            const graph = await spinalAPIMiddleware.getProfileGraph(profileId);
            const bundle = await spinal_model_analysis_1.spinalAnalysisExportService.exportAnalysis(analysisNode, { graph: graph });
            return res.json({ data: bundle, meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
    /**
     * @swagger
     * /api/v1/analysis/import/plan:
     *   post:
     *     security:
     *       - bearerAuth:
     *           - readOnly
     *     summary: Read an export bundle against this BOS, before importing it
     *     description: >
     *       Nothing is created. "problems": what keeps the bundle from being imported (not a bundle, a block this
     *       module does not know, a config a save refuses). "warnings": what to know (another module version, a
     *       context this BOS does not have). "macros": for each macro of the bundle, missing / same / different here,
     *       and what an import does by default (create, reuse, or — different — import under another name).
     *       "targets": for each target, the nodes of this BOS that match it ("candidates", found by the same names
     *       and types from a context of the same name) and "status" — matched (one answer), ambiguous (several:
     *       choose) or missing (none: choose a node). "contexts": the contexts of this BOS.
     *     tags:
     *       - Analysis
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             description: the bundle, as GET /analysis/analytics/{analyticId}/export gives it
     *     responses:
     *       200:
     *         description: "{ data: { problems, warnings, analysisName, macros, targets, contexts } }"
     */
    app.post('/api/v1/analysis/import/plan', async (req, res) => {
        try {
            const graph = await spinalAPIMiddleware.getProfileGraph((0, requestUtilities_1.getProfileId)(req));
            const plan = await spinal_model_analysis_1.spinalAnalysisExportService.planImport(bundleOf(req.body), graph);
            return res.json({ data: plan, meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
    /**
     * @swagger
     * /api/v1/analysis/import:
     *   post:
     *     security:
     *       - bearerAuth:
     *           - write
     *     summary: Import an export bundle
     *     description: >
     *       Creates the macros this BOS does not have, then the analytic — Inactive — in the analysis context given.
     *       "targets" says what each target of the bundle is here, by target key: the server id of a node for an
     *       anchor or a node, a context name for a context; a target left out takes the plan's match when there is
     *       exactly one. "macros" says what to do with a macro this BOS already has under that name with other
     *       blocks: "rename" (default) imports the bundle's under another name, "reuse" calls this BOS's, "replace"
     *       saves the bundle's over it — for every analytic that calls it. Refused (400, { errors }) when the plan
     *       has problems or a target has no node, unless "allowUnresolved".
     *     tags:
     *       - Analysis
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required:
     *               - bundle
     *             properties:
     *               bundle:
     *                 type: object
     *                 description: the bundle, as GET /analysis/analytics/{analyticId}/export gives it
     *               contextId:
     *                 type: string
     *                 description: server_id of the analysis context to import in (or contextName)
     *               contextName:
     *                 type: string
     *                 description: name of the analysis context to import in, created when it does not exist
     *               analysisName:
     *                 type: string
     *                 description: the name to give the analytic (default the bundle's)
     *               targets:
     *                 type: object
     *                 description: "target key → server id of the node (anchor, node) or context name (context)"
     *               macros:
     *                 type: object
     *                 description: "macro name → reuse | replace | rename"
     *               allowUnresolved:
     *                 type: boolean
     *     responses:
     *       200:
     *         description: "{ data: { id, name, type, macros: [ { name, importedAs, action } ], targets: [ { key, resolvedTo } ], warnings } }"
     *       400:
     *         description: The import is refused ({ errors })
     */
    app.post('/api/v1/analysis/import', async (req, res) => {
        try {
            const profileId = (0, requestUtilities_1.getProfileId)(req);
            const body = req.body ?? {};
            const bundle = bundleOf(body.bundle);
            const graph = await spinalAPIMiddleware.getProfileGraph(profileId);
            let contextName = typeof body.contextName === 'string' ? body.contextName.trim() : '';
            if (body.contextId !== undefined && body.contextId !== null && `${body.contextId}` !== '') {
                const contextNode = await spinalAPIMiddleware.load(parseInt(`${body.contextId}`, 10), profileId);
                contextName = contextNode.getName().get();
            }
            // What each target is here: a node by its server id, a context by its name.
            const kinds = new Map((Array.isArray(bundle?.targets) ? bundle.targets : []).map((target) => [target.key, target.kind]));
            const targets = {};
            for (const [key, value] of Object.entries(body.targets ?? {})) {
                if (value === undefined || value === null || `${value}` === '')
                    continue;
                if (kinds.get(key) === 'context') {
                    targets[key] = `${value}`;
                    continue;
                }
                const node = await spinalAPIMiddleware.load(parseInt(`${value}`, 10), profileId);
                spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(node);
                targets[key] = node;
            }
            const result = await spinal_model_analysis_1.spinalAnalysisExportService.importAnalysis(bundle, graph, {
                contextName,
                analysisName: typeof body.analysisName === 'string' ? body.analysisName : undefined,
                targets,
                macros: body.macros && typeof body.macros === 'object' ? body.macros : undefined,
                allowUnresolved: body.allowUnresolved === true,
            });
            await (0, awaitSync_1.awaitSync)(result.analysisNode);
            return res.json({
                data: {
                    id: result.analysisNode._server_id,
                    name: result.analysisNode.getName().get(),
                    type: result.analysisNode.getType().get(),
                    macros: result.macros,
                    targets: result.targets,
                    warnings: result.warnings,
                },
                meta,
            });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
};
/** A bundle from a body: the object, or the JSON text of one (a file read as text). */
function bundleOf(value) {
    if (typeof value === 'string') {
        try {
            return JSON.parse(value);
        }
        catch {
            return value;
        }
    }
    return value;
}
//# sourceMappingURL=exportImportAnalytic.js.map