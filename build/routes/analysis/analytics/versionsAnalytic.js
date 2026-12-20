"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const requestUtilities_1 = require("../../../utilities/requestUtilities");
const spinal_model_analysis_1 = require("spinal-model-analysis");
const spinal_env_viewer_graph_service_1 = require("spinal-env-viewer-graph-service");
const awaitSync_1 = require("../../../utilities/awaitSync");
const versionNote_1 = require("./versionNote");
/**
 * The version history of an analytic (spinal-model-analysis 3.13.0: AnalysisVersionService): its
 * definition is kept at every save (POST …/analytics, PUT …/analytics/{id}, a restore), the last 20
 * of them, so two saves can be compared and an earlier one put back. The logic lives in the
 * module; these routes load and pass on.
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
    const unknownVersion = (res, versionId) => res.status(404).send(`No version "${versionId}" for this analytic`);
    /**
     * @swagger
     * /api/v1/analysis/analytics/{analyticId}/versions:
     *   get:
     *     security:
     *       - bearerAuth:
     *           - read
     *     summary: The versions an analytic keeps
     *     description: Their summaries, newest first — number, when and how it was saved (create, update, restore, or baseline — what was there before the first tracked save), by whom and with which comment when the client said, how much changed from the version before (counts), whether a canvas layout is attached. "current" marks the version the analytic is at. Loads no definition.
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
     *         description: "{ analysisId, revision, max, versions }"
     *       400:
     *         description: The analytic could not be loaded
     */
    app.get('/api/v1/analysis/analytics/:analyticId/versions', async (req, res) => {
        try {
            const analysisNode = await load(req, req.params.analyticId);
            const listing = await spinal_model_analysis_1.spinalAnalysisVersionService.listVersions(analysisNode);
            return res.json({ data: listing, meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
    /**
     * @swagger
     * /api/v1/analysis/analytics/{analyticId}/versions/{versionId}/diff:
     *   get:
     *     security:
     *       - bearerAuth:
     *           - read
     *     summary: What changed between two versions of an analytic
     *     description: >
     *       From the version "from" to the version {versionId}. Each is a version id, "latest", or "current" (the
     *       analytic as it is stored now); "from" also takes "previous" (the version saved just before {versionId}),
     *       its default. Gives "settings" (name, description, anchor, error policy, concurrency, reports… with before
     *       and after), "triggers" (added, removed, changed) and "blocks" (added, removed, changed, renamed — with the
     *       workflow and the containers each block is in, and for a changed one the fields that differ), their
     *       "counts", and "identical". A block renamed is one change, and does not make the blocks that read it
     *       show as changed. Nothing is written.
     *     tags:
     *       - Analysis
     *     parameters:
     *       - in: path
     *         name: analyticId
     *         required: true
     *         schema:
     *           type: string
     *       - in: path
     *         name: versionId
     *         required: true
     *         schema:
     *           type: string
     *       - in: query
     *         name: from
     *         required: false
     *         schema:
     *           type: string
     *     responses:
     *       200:
     *         description: "{ from, to, identical, counts, settings, triggers, blocks }"
     *       404:
     *         description: The analytic keeps no such version (any more), or it has no version before it
     */
    app.get('/api/v1/analysis/analytics/:analyticId/versions/:versionId/diff', async (req, res) => {
        try {
            const analysisNode = await load(req, req.params.analyticId);
            const to = req.params.versionId;
            let from = typeof req.query.from === 'string' && req.query.from ? req.query.from : 'previous';
            if (from === 'previous') {
                const { versions } = await spinal_model_analysis_1.spinalAnalysisVersionService.listVersions(analysisNode);
                // Newest first: the one before a version is the next of the list; before "current", the newest.
                const index = to === 'current' ? -1 : to === 'latest' ? 0 : versions.findIndex((version) => version.id === to);
                if (to !== 'current' && index === -1)
                    return unknownVersion(res, to);
                const previous = versions[index + 1];
                if (!previous)
                    return res.status(404).send(`Version "${to}" is the oldest one kept: there is none before it to compare with`);
                from = previous.id;
            }
            const diff = await spinal_model_analysis_1.spinalAnalysisVersionService.diffVersions(analysisNode, from, to);
            if (!diff)
                return unknownVersion(res, `${from}" or "${to}`);
            return res.json({ data: diff, meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
    /**
     * @swagger
     * /api/v1/analysis/analytics/{analyticId}/versions/{versionId}/restore:
     *   post:
     *     security:
     *       - bearerAuth:
     *           - write
     *     summary: Put an analytic back as one of its versions defined it
     *     description: >
     *       The analytic is updated with that version's definition, as PUT …/analytics/{analyticId} would — its
     *       status (Active / Inactive) stays as it is now, its execution reports and its versions are kept. The
     *       restore is itself a new version (origin "restore"), so it can be undone. Refused (400, with the errors)
     *       when today's checks no longer accept that definition, or when its anchor node no longer exists: the
     *       analytic is then left untouched.
     *     tags:
     *       - Analysis
     *     parameters:
     *       - in: path
     *         name: analyticId
     *         required: true
     *         schema:
     *           type: string
     *       - in: path
     *         name: versionId
     *         required: true
     *         schema:
     *           type: string
     *     requestBody:
     *       required: false
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             properties:
     *               comment:
     *                 type: string
     *               author:
     *                 type: string
     *     responses:
     *       200:
     *         description: "{ details (the analytic as GET gives it), version (the new version's summary), restored (the summary of the version put back) }"
     *       400:
     *         description: The version cannot be restored (why)
     *       404:
     *         description: The analytic keeps no such version (any more)
     */
    app.post('/api/v1/analysis/analytics/:analyticId/versions/:versionId/restore', async (req, res) => {
        try {
            const profileId = (0, requestUtilities_1.getProfileId)(req);
            const analysisNode = await load(req, req.params.analyticId);
            const existing = await spinal_model_analysis_1.spinalAnalysisVersionService.getVersion(analysisNode, req.params.versionId);
            if (!existing)
                return unknownVersion(res, req.params.versionId);
            const { version: note } = (0, versionNote_1.takeVersionNote)({
                versionComment: req.body?.comment,
                versionAuthor: req.body?.author,
            });
            const result = await spinal_model_analysis_1.spinalAnalysisVersionService.restoreVersion(analysisNode, existing.id, {
                ...note,
                resolveAnchor: async (serverId) => {
                    const anchorNode = await spinalAPIMiddleware.load(serverId, profileId);
                    return anchorNode;
                },
            });
            await (0, awaitSync_1.awaitSync)(analysisNode);
            return res.json({ data: result, meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
    /**
     * @swagger
     * /api/v1/analysis/analytics/{analyticId}/versions/{versionId}:
     *   get:
     *     security:
     *       - bearerAuth:
     *           - read
     *     summary: A version of an analytic in full
     *     description: Its summary, its "config" (the definition, as GET …/analytics/{analyticId} gives one, without its status) and the "layout" a client attached to it, if any. {versionId} may be "latest".
     *     tags:
     *       - Analysis
     *     parameters:
     *       - in: path
     *         name: analyticId
     *         required: true
     *         schema:
     *           type: string
     *       - in: path
     *         name: versionId
     *         required: true
     *         schema:
     *           type: string
     *     responses:
     *       200:
     *         description: The version
     *       404:
     *         description: The analytic keeps no such version (any more)
     */
    app.get('/api/v1/analysis/analytics/:analyticId/versions/:versionId', async (req, res) => {
        try {
            const analysisNode = await load(req, req.params.analyticId);
            const version = await spinal_model_analysis_1.spinalAnalysisVersionService.getVersion(analysisNode, req.params.versionId);
            if (!version)
                return unknownVersion(res, req.params.versionId);
            return res.json({ data: version, meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
    /**
     * @swagger
     * /api/v1/analysis/analytics/{analyticId}/versions/{versionId}:
     *   put:
     *     security:
     *       - bearerAuth:
     *           - write
     *     summary: Annotate a version — a comment, the canvas layout that goes with it
     *     description: Sets what the body gives on that version, in place. "layout" is the client's own text (the builder sends its canvas layout after a save, so a restore brings the blocks' places and the notes back); the module only stores it. {versionId} may be "latest".
     *     tags:
     *       - Analysis
     *     parameters:
     *       - in: path
     *         name: analyticId
     *         required: true
     *         schema:
     *           type: string
     *       - in: path
     *         name: versionId
     *         required: true
     *         schema:
     *           type: string
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             properties:
     *               comment:
     *                 type: string
     *               author:
     *                 type: string
     *               layout:
     *                 type: string
     *     responses:
     *       200:
     *         description: The version's summary
     *       400:
     *         description: Nothing to set, or a layout too big
     *       404:
     *         description: The analytic keeps no such version (any more)
     */
    app.put('/api/v1/analysis/analytics/:analyticId/versions/:versionId', async (req, res) => {
        try {
            const analysisNode = await load(req, req.params.analyticId);
            const { comment, author, layout } = (req.body ?? {});
            for (const [name, value] of Object.entries({ comment, author, layout })) {
                if (value !== undefined && typeof value !== 'string')
                    return res.status(400).send(`"${name}" must be a string`);
            }
            if (comment === undefined && author === undefined && layout === undefined) {
                return res.status(400).send('Provide "comment", "author" and/or "layout"');
            }
            const summary = await spinal_model_analysis_1.spinalAnalysisVersionService.annotateVersion(analysisNode, req.params.versionId, {
                ...(comment !== undefined ? { comment: comment.trim().slice(0, 500) } : {}),
                ...(author !== undefined ? { author: author.trim().slice(0, 500) } : {}),
                ...(layout !== undefined ? { layout: layout } : {}),
            });
            if (!summary)
                return unknownVersion(res, req.params.versionId);
            await (0, awaitSync_1.awaitSync)(analysisNode);
            return res.json({ data: summary, meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
    /**
     * @swagger
     * /api/v1/analysis/analytics/{analyticId}/versions:
     *   delete:
     *     security:
     *       - bearerAuth:
     *           - write
     *     summary: Empty an analytic's version history
     *     description: The analytic itself is not changed. Its next save starts a new history (with what is there as its baseline).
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
     *         description: "{ cleared: number of versions removed }"
     */
    app.delete('/api/v1/analysis/analytics/:analyticId/versions', async (req, res) => {
        try {
            const analysisNode = await load(req, req.params.analyticId);
            const cleared = await spinal_model_analysis_1.spinalAnalysisVersionService.clearVersions(analysisNode);
            return res.json({ data: { cleared }, meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
};
//# sourceMappingURL=versionsAnalytic.js.map