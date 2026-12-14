"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const requestUtilities_1 = require("../../../utilities/requestUtilities");
const analysisModule = __importStar(require("spinal-model-analysis"));
const spinal_env_viewer_graph_service_1 = require("spinal-env-viewer-graph-service");
/** The longest payload of a dead letter given back (characters): what to understand its failure. */
const MAX_PAYLOAD_CHARS = 4000;
module.exports = function (logger, app, spinalAPIMiddleware) {
    const meta = { analysisModuleVersion: analysisModule.VERSION };
    const inbox = analysisModule.spinalAnalysisInboxService;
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
    const withInbox = (res) => {
        if (!inbox)
            res.status(501).send(`The analysis module ${analysisModule.VERSION ?? ''} has no webhook inbox (3.19.0 and later)`);
        return inbox;
    };
    const shortPayload = (payload) => {
        const text = typeof payload === 'string' ? payload : JSON.stringify(payload ?? null);
        return text.length > MAX_PAYLOAD_CHARS ? `${text.slice(0, MAX_PAYLOAD_CHARS)}…` : text;
    };
    /**
     * Whether an organ reads the analytic's inbox: only an analytic with a WEBHOOK trigger has a
     * hook, and the organ applies the requests when it looks at that hook's inbox. The inbox of an
     * analytic whose WEBHOOK trigger was removed keeps its events, but nothing drains it any more.
     */
    const hasWebhook = async (analysisNode) => {
        const triggers = await analysisModule.spinalAnalyticNodeManagerService.getTriggerConfigs(analysisNode);
        return triggers.some((trigger) => trigger?.type === 'WEBHOOK');
    };
    /**
     * Records the retry or discard of a dead letter for the organ: 202 when asked, 404 when no dead
     * letter has that id (any more), 409 when no organ reads the inbox, 501 with an older module.
     */
    const requestDeadLetter = async (req, res, action) => {
        const service = withInbox(res);
        if (!service)
            return;
        if (!service.requestDeadLetter) {
            return res.status(501).send(`The analysis module ${analysisModule.VERSION ?? ''} cannot hand a dead letter to the organ: update it`);
        }
        const eventId = req.params.eventId;
        const analysisNode = await load(req, req.params.analyticId);
        if (!(await hasWebhook(analysisNode)))
            return res.status(409).send('no WEBHOOK trigger: no organ reads this inbox');
        if ((await service.requestDeadLetter(analysisNode, eventId, action)) === 'missing') {
            return res.status(404).send(`No dead letter "${eventId}" for this analytic`);
        }
        return res.status(202).json({ data: { eventId, requested: action }, meta });
    };
    /**
     * @swagger
     * /api/v1/analysis/analytics/{analyticId}/inbox:
     *   get:
     *     security:
     *       - bearerAuth:
     *           - read
     *     summary: The webhook inbox of an analytic
     *     description: >
     *       Its counts (received, duplicates, ignored, done, failed runs, waiting, dead letters, the oldest waiting,
     *       the next retry), the events waiting or running (no payload), and the dead letters with their payload
     *       (the first 4 000 characters). A dead letter whose retry or discard was asked and that the organ has not
     *       applied yet carries "request": { action ("retry" or "discard"), at (epoch ms) }. An analytic that never
     *       had a WEBHOOK trigger has an empty inbox; the inbox of one whose WEBHOOK trigger was removed keeps its
     *       events and dead letters, and nothing drains them any more.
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
     *         description: "{ stats, events, deadLetters }"
     *       501:
     *         description: The analysis module has no webhook inbox
     */
    app.get('/api/v1/analysis/analytics/:analyticId/inbox', async (req, res) => {
        try {
            const service = withInbox(res);
            if (!service)
                return;
            const analysisNode = await load(req, req.params.analyticId);
            const [stats, events, dead] = await Promise.all([
                service.stats(analysisNode),
                service.list(analysisNode),
                service.deadLetters(analysisNode, true),
            ]);
            const deadLetters = dead.map((letter) => ({ ...letter, payload: shortPayload(letter.payload) }));
            return res.json({ data: { stats: stats ?? null, events, deadLetters }, meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
    /**
     * @swagger
     * /api/v1/analysis/analytics/{analyticId}/inbox/dead/{eventId}/retry:
     *   post:
     *     security:
     *       - bearerAuth:
     *           - write
     *     summary: Ask the organ to run a dead letter again
     *     description: >
     *       Only the organ writes the inbox: the retry is recorded on the dead letter, and the organ puts the event
     *       back in the inbox, its attempts at 0, at its next look (within its sync period), then runs it. Until then
     *       GET …/inbox shows the letter with "request". While the inbox is full the request waits. Use it once the
     *       cause of the failure is fixed.
     *     tags:
     *       - Analysis
     *     parameters:
     *       - in: path
     *         name: analyticId
     *         required: true
     *         schema:
     *           type: string
     *       - in: path
     *         name: eventId
     *         required: true
     *         schema:
     *           type: string
     *     responses:
     *       202:
     *         description: "Asked: { data: { eventId, requested: \"retry\" } }"
     *       404:
     *         description: No such dead letter (any more)
     *       409:
     *         description: The analytic has no WEBHOOK trigger, so no organ reads its inbox
     *       501:
     *         description: The analysis module cannot hand a dead letter to the organ (update it)
     */
    app.post('/api/v1/analysis/analytics/:analyticId/inbox/dead/:eventId/retry', async (req, res) => {
        try {
            return await requestDeadLetter(req, res, 'retry');
        }
        catch (error) {
            return handleError(res, error);
        }
    });
    /**
     * @swagger
     * /api/v1/analysis/analytics/{analyticId}/inbox/dead/{eventId}:
     *   delete:
     *     security:
     *       - bearerAuth:
     *           - write
     *     summary: Ask the organ to set a dead letter aside for good
     *     description: >
     *       Only the organ writes the inbox: the discard is recorded on the dead letter, and the organ empties its
     *       slot at its next look (within its sync period). The event is never run (its cause will not be fixed, or
     *       it was handled by hand). Until then GET …/inbox shows the letter with "request".
     *     tags:
     *       - Analysis
     *     parameters:
     *       - in: path
     *         name: analyticId
     *         required: true
     *         schema:
     *           type: string
     *       - in: path
     *         name: eventId
     *         required: true
     *         schema:
     *           type: string
     *     responses:
     *       202:
     *         description: "Asked: { data: { eventId, requested: \"discard\" } }"
     *       404:
     *         description: No such dead letter (any more)
     *       409:
     *         description: The analytic has no WEBHOOK trigger, so no organ reads its inbox
     *       501:
     *         description: The analysis module cannot hand a dead letter to the organ (update it)
     */
    app.delete('/api/v1/analysis/analytics/:analyticId/inbox/dead/:eventId', async (req, res) => {
        try {
            return await requestDeadLetter(req, res, 'discard');
        }
        catch (error) {
            return handleError(res, error);
        }
    });
};
//# sourceMappingURL=inboxAnalytic.js.map