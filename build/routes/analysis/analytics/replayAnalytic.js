"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const requestUtilities_1 = require("../../../utilities/requestUtilities");
const spinal_model_analysis_1 = require("spinal-model-analysis");
const spinal_env_viewer_graph_service_1 = require("spinal-env-viewer-graph-service");
/**
 * Replay an analytic at past times: every time its CRON / INTERVAL_TIME triggers would have fired
 * over a period, it runs as if it were that time. A "preview" writes nothing and lists the points a
 * catch-up would write; a "write" catch-up writes them. Mails, HTTP calls that change something,
 * tickets, attributes and current values are never touched by a replay. The logic lives in
 * spinal-model-analysis (AnalysisReplayService); these routes only load the analytic and pass on.
 *
 * A replay runs in the background, in this server: start it, then poll it until its status is no
 * longer "running". A restart of the server loses the jobs in progress — a catch-up can simply be
 * started again, it overwrites the points it already wrote.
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
    const loadAnalytic = async (req) => {
        const analysisNode = await spinalAPIMiddleware.load(parseInt(req.params.analyticId, 10), (0, requestUtilities_1.getProfileId)(req));
        spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(analysisNode);
        return analysisNode;
    };
    /** A date given as epoch ms (number or digits) or as an ISO string. */
    const dateParam = (value) => {
        if (value === undefined || value === null || value === '')
            return undefined;
        if (typeof value === 'number')
            return value;
        const text = String(value);
        return /^\d+$/.test(text) ? Number(text) : text;
    };
    const listParam = (value) => {
        if (value === undefined || value === null || value === '')
            return undefined;
        const list = Array.isArray(value) ? value : String(value).split(',');
        const ids = list.map((id) => String(id).trim()).filter(Boolean);
        return ids.length ? ids : undefined;
    };
    const intParam = (value) => {
        const n = parseInt(String(value ?? ''), 10);
        return Number.isFinite(n) ? n : undefined;
    };
    /**
     * @swagger
     * /api/v1/analysis/analytics/{analyticId}/replay/plan:
     *   get:
     *     security:
     *       - bearerAuth:
     *           - read
     *     summary: What a replay of the analytic over a period would do
     *     description: Lists the runs (one per time its CRON / INTERVAL_TIME triggers would have fired between "from" and "to"), the blocks that behave differently in a replay (not run, reading today's value, reading the past from history, writing dated points), and the problems that keep it from running. Runs nothing.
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
     *         name: from
     *         required: true
     *         schema:
     *           type: string
     *           description: First time to replay — epoch ms or ISO date
     *       - in: query
     *         name: to
     *         schema:
     *           type: string
     *           description: Last time to replay — epoch ms or ISO date; default now
     *       - in: query
     *         name: triggerIds
     *         schema:
     *           type: string
     *           description: Comma-separated trigger ids to replay; default every CRON and INTERVAL_TIME trigger
     *       - in: query
     *         name: timeZone
     *         schema:
     *           type: string
     *           description: IANA time zone of the CRON expressions; default this server's
     *     responses:
     *       200:
     *         description: The plan — runs, triggers, ignoredTriggers, blocks, problems (empty when it can run)
     *       400:
     *         description: The analytic could not be loaded
     */
    app.get('/api/v1/analysis/analytics/:analyticId/replay/plan', async (req, res) => {
        try {
            const analysisNode = await loadAnalytic(req);
            const plan = await spinal_model_analysis_1.spinalAnalysisReplayService.planReplay(analysisNode, {
                from: dateParam(req.query.from),
                to: dateParam(req.query.to),
                triggerIds: listParam(req.query.triggerIds),
                timeZone: req.query.timeZone ? String(req.query.timeZone) : undefined,
            });
            return res.json({ data: plan, meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
    /**
     * @swagger
     * /api/v1/analysis/analytics/{analyticId}/replay:
     *   post:
     *     security:
     *       - bearerAuth:
     *           - write
     *     summary: Start a replay of the analytic over a period
     *     description: Runs the analytic at every time its CRON / INTERVAL_TIME triggers would have fired between "from" and "to", as if it were that time, in the background. mode "preview" writes nothing and lists the points a catch-up would write; mode "write" writes them (a second catch-up over the same period overwrites the same points). Mails, HTTP calls that change something, tickets, attributes and current values are never touched. One replay of an analytic at a time.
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
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required:
     *               - from
     *               - mode
     *             properties:
     *               from:
     *                 type: string
     *                 description: First time to replay — epoch ms or ISO date
     *               to:
     *                 type: string
     *                 description: Last time to replay — epoch ms or ISO date; default now
     *               mode:
     *                 type: string
     *                 enum: [preview, write]
     *               triggerIds:
     *                 type: array
     *                 items:
     *                   type: string
     *               timeZone:
     *                 type: string
     *     responses:
     *       202:
     *         description: The replay job, started — poll GET /replay/{jobId}
     *       400:
     *         description: The replay cannot run as asked (period, schedule, too many runs), or one is already running
     */
    app.post('/api/v1/analysis/analytics/:analyticId/replay', async (req, res) => {
        try {
            const { from, to, mode, triggerIds, timeZone } = req.body ?? {};
            if (mode !== 'preview' && mode !== 'write') {
                return res.status(400).send('"mode" must be "preview" or "write"');
            }
            const analysisNode = await loadAnalytic(req);
            const job = await spinal_model_analysis_1.spinalAnalysisReplayService.startReplay(analysisNode, {
                from: dateParam(from),
                to: dateParam(to),
                mode,
                triggerIds: listParam(triggerIds),
                timeZone: timeZone ? String(timeZone) : undefined,
            });
            logger?.info?.(`[replay] ${mode} of analytic ${req.params.analyticId} started: job ${job.id}, ${job.total} run(s)`);
            return res.status(202).json({ data: job, meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
    /**
     * @swagger
     * /api/v1/analysis/analytics/{analyticId}/replay/{jobId}:
     *   get:
     *     security:
     *       - bearerAuth:
     *           - read
     *     summary: A replay job as it stands
     *     description: Status (running, done, cancelled, failed), progress (done / total), one summary per run, the points written (or, in a preview, that would be), and notes. runsFrom / writesFrom skip what the client already has.
     *     tags:
     *       - Analysis
     *     parameters:
     *       - in: path
     *         name: analyticId
     *         required: true
     *         schema:
     *           type: string
     *       - in: path
     *         name: jobId
     *         required: true
     *         schema:
     *           type: string
     *       - in: query
     *         name: runsFrom
     *         schema:
     *           type: integer
     *       - in: query
     *         name: writesFrom
     *         schema:
     *           type: integer
     *       - in: query
     *         name: writesLimit
     *         schema:
     *           type: integer
     *     responses:
     *       200:
     *         description: The job
     *       404:
     *         description: No such job for this analytic (finished jobs are kept an hour)
     */
    app.get('/api/v1/analysis/analytics/:analyticId/replay/:jobId', async (req, res) => {
        try {
            const analysisNode = await loadAnalytic(req);
            const job = spinal_model_analysis_1.spinalAnalysisReplayService.getReplayJob(req.params.jobId, {
                runsFrom: intParam(req.query.runsFrom),
                writesFrom: intParam(req.query.writesFrom),
                writesLimit: intParam(req.query.writesLimit),
            });
            if (!job || job.analysisId !== analysisNode.getId().get()) {
                return res.status(404).send(`No replay job "${req.params.jobId}" for this analytic`);
            }
            return res.json({ data: job, meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
    /**
     * @swagger
     * /api/v1/analysis/analytics/{analyticId}/replay/{jobId}:
     *   delete:
     *     security:
     *       - bearerAuth:
     *           - write
     *     summary: Cancel a replay job
     *     description: The job stops after the run in progress; its status then becomes "cancelled". What a catch-up already wrote stays.
     *     tags:
     *       - Analysis
     *     parameters:
     *       - in: path
     *         name: analyticId
     *         required: true
     *         schema:
     *           type: string
     *       - in: path
     *         name: jobId
     *         required: true
     *         schema:
     *           type: string
     *     responses:
     *       200:
     *         description: The job, cancellation requested
     *       404:
     *         description: No such job for this analytic
     */
    app.delete('/api/v1/analysis/analytics/:analyticId/replay/:jobId', async (req, res) => {
        try {
            const analysisNode = await loadAnalytic(req);
            const existing = spinal_model_analysis_1.spinalAnalysisReplayService.getReplayJob(req.params.jobId, { writesLimit: 0 });
            if (!existing || existing.analysisId !== analysisNode.getId().get()) {
                return res.status(404).send(`No replay job "${req.params.jobId}" for this analytic`);
            }
            const job = spinal_model_analysis_1.spinalAnalysisReplayService.cancelReplay(req.params.jobId);
            return res.json({ data: job, meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
};
//# sourceMappingURL=replayAnalytic.js.map