import * as express from 'express';
import { getProfileId } from '../../../utilities/requestUtilities';
import { ISpinalAPIMiddleware } from '../../../interfaces';
import * as analysisModule from 'spinal-model-analysis';
import { SpinalGraphService } from 'spinal-env-viewer-graph-service';
import { SpinalNode } from 'spinal-model-graph';

/**
 * The webhook inbox of an analytic with a WEBHOOK trigger (spinal-model-analysis 3.19.0): the
 * partner's notifications the organ keeps and runs one at a time, and the dead letters — the
 * events whose runs failed `maxAttempts` times. Read here, a dead letter is run again (after its
 * cause was fixed) or set aside for good. The logic lives in the module (AnalysisInboxService).
 */
type InboxService = {
  stats(node: SpinalNode<any>): Promise<unknown>;
  list(node: SpinalNode<any>): Promise<unknown[]>;
  deadLetters(node: SpinalNode<any>, withPayload?: boolean): Promise<Array<{ payload?: unknown }>>;
  retryDead(node: SpinalNode<any>, eventId: string): Promise<boolean>;
  discardDead?(node: SpinalNode<any>, eventId: string): Promise<boolean>;
};

/** The longest payload of a dead letter given back (characters): what to understand its failure. */
const MAX_PAYLOAD_CHARS = 4000;

module.exports = function (logger: any, app: express.Express, spinalAPIMiddleware: ISpinalAPIMiddleware) {
  const meta = { analysisModuleVersion: analysisModule.VERSION };
  const inbox = (analysisModule as any).spinalAnalysisInboxService as InboxService | undefined;

  const handleError = (res: express.Response, error: any) => {
    if (error?.code && error?.message) return res.status(error.code).send(error.message);
    if (error?.message) return res.status(400).send(error.message);
    console.error(error);
    return res.status(400).send(error);
  };

  const load = async (req: express.Request, id: string): Promise<SpinalNode<any>> => {
    const node: SpinalNode<any> = await spinalAPIMiddleware.load(parseInt(id, 10), getProfileId(req));
    SpinalGraphService._addNode(node);
    return node;
  };

  const withInbox = (res: express.Response): InboxService | undefined => {
    if (!inbox) res.status(501).send(`The analysis module ${analysisModule.VERSION ?? ''} has no webhook inbox (3.19.0 and later)`);
    return inbox;
  };

  const shortPayload = (payload: unknown) => {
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
      if (!service) return;
      const analysisNode = await load(req, req.params.analyticId);
      const [stats, events, dead] = await Promise.all([
        service.stats(analysisNode),
        service.list(analysisNode),
        service.deadLetters(analysisNode, true),
      ]);
      const deadLetters = dead.map((letter) => ({ ...letter, payload: shortPayload(letter.payload) }));
      return res.json({ data: { stats: stats ?? null, events, deadLetters }, meta });
    } catch (error: any) {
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
      if (!service) return;
      const analysisNode = await load(req, req.params.analyticId);
      const known = (await service.deadLetters(analysisNode)).some((letter: any) => letter.id === req.params.eventId);
      if (!known) return res.status(404).send(`No dead letter "${req.params.eventId}" for this analytic`);
      if (!(await service.retryDead(analysisNode, req.params.eventId))) return res.status(503).send('The inbox is full: retry later');
      return res.json({ data: { eventId: req.params.eventId, retried: true }, meta });
    } catch (error: any) {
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
      if (!service) return;
      if (!service.discardDead) return res.status(501).send('This analysis module cannot discard a dead letter: update it');
      const analysisNode = await load(req, req.params.analyticId);
      if (!(await service.discardDead(analysisNode, req.params.eventId))) {
        return res.status(404).send(`No dead letter "${req.params.eventId}" for this analytic`);
      }
      return res.json({ data: { eventId: req.params.eventId, discarded: true }, meta });
    } catch (error: any) {
      return handleError(res, error);
    }
  });
};
