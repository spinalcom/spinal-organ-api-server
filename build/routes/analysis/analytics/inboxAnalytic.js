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
     * @swagger
     * /api/v1/analysis/analytics/{analyticId}/inbox:
     *   get:
     *     security:
     *       - bearerAuth:
     *           - read
     *     summary: The webhook inbox of an analytic
     *     description: Its counts (received, duplicates, ignored, done, failed runs, waiting, dead letters, the oldest waiting, the next retry), the events waiting or running (no payload), and the dead letters with their payload (the first 4 000 characters). An analytic without a WEBHOOK trigger has an empty inbox.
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
     *     summary: Run a dead letter again
     *     description: The event goes back to the inbox with its attempts at 0; the organ runs it at its next look (after its cause was fixed).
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
     *       200:
     *         description: Back in the inbox
     *       404:
     *         description: No such dead letter (any more)
     *       503:
     *         description: The inbox is full
     */
    app.post('/api/v1/analysis/analytics/:analyticId/inbox/dead/:eventId/retry', async (req, res) => {
        try {
            const service = withInbox(res);
            if (!service)
                return;
            const analysisNode = await load(req, req.params.analyticId);
            const known = (await service.deadLetters(analysisNode)).some((letter) => letter.id === req.params.eventId);
            if (!known)
                return res.status(404).send(`No dead letter "${req.params.eventId}" for this analytic`);
            if (!(await service.retryDead(analysisNode, req.params.eventId)))
                return res.status(503).send('The inbox is full: retry later');
            return res.json({ data: { eventId: req.params.eventId, retried: true }, meta });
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
     *     summary: Set a dead letter aside for good
     *     description: Its slot is emptied; the event is never run (its cause will not be fixed, or it was handled by hand).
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
     *       200:
     *         description: Discarded
     *       404:
     *         description: No such dead letter (any more)
     */
    app.delete('/api/v1/analysis/analytics/:analyticId/inbox/dead/:eventId', async (req, res) => {
        try {
            const service = withInbox(res);
            if (!service)
                return;
            if (!service.discardDead)
                return res.status(501).send('This analysis module cannot discard a dead letter: update it');
            const analysisNode = await load(req, req.params.analyticId);
            if (!(await service.discardDead(analysisNode, req.params.eventId))) {
                return res.status(404).send(`No dead letter "${req.params.eventId}" for this analytic`);
            }
            return res.json({ data: { eventId: req.params.eventId, discarded: true }, meta });
        }
        catch (error) {
            return handleError(res, error);
        }
    });
};
//# sourceMappingURL=inboxAnalytic.js.map