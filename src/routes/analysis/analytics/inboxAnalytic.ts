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
 *
 * Only the organ that owns the hook writes the inbox's slots. Its lock holds inside its own
 * process only, so a slot the api-server wrote at the same time would overwrite an event the
 * organ had just stored (or the other way round). The api-server therefore only records a
 * request on the dead letter (requestDeadLetter) and answers 202; the organ applies it under its
 * lock at its next look at the inbox, within its sync period.
 */
type DeadLetterAction = 'retry' | 'discard';

type InboxService = {
  stats(node: SpinalNode<any>): Promise<unknown>;
  list(node: SpinalNode<any>): Promise<unknown[]>;
  deadLetters(node: SpinalNode<any>, withPayload?: boolean): Promise<Array<{ payload?: unknown }>>;
  /** Absent before the module that hands dead letters to the organ: such a module cannot be asked. */
  requestDeadLetter?(node: SpinalNode<any>, eventId: string, action: DeadLetterAction): Promise<'requested' | 'missing'>;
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
   * Whether an organ reads the analytic's inbox: only an analytic with a WEBHOOK trigger has a
   * hook, and the organ applies the requests when it looks at that hook's inbox. The inbox of an
   * analytic whose WEBHOOK trigger was removed keeps its events, but nothing drains it any more.
   */
  const hasWebhook = async (analysisNode: SpinalNode<any>): Promise<boolean> => {
    const triggers = await analysisModule.spinalAnalyticNodeManagerService.getTriggerConfigs(analysisNode);
    return triggers.some((trigger) => trigger?.type === 'WEBHOOK');
  };

  /**
   * Records the retry or discard of a dead letter for the organ: 202 when asked, 404 when no dead
   * letter has that id (any more), 409 when no organ reads the inbox, 501 with an older module.
   */
  const requestDeadLetter = async (req: express.Request, res: express.Response, action: DeadLetterAction) => {
    const service = withInbox(res);
    if (!service) return;
    if (!service.requestDeadLetter) {
      return res.status(501).send(`The analysis module ${analysisModule.VERSION ?? ''} cannot hand a dead letter to the organ: update it`);
    }
    const eventId = req.params.eventId as string;
    const analysisNode = await load(req, req.params.analyticId as string);
    if (!(await hasWebhook(analysisNode))) return res.status(409).send('no WEBHOOK trigger: no organ reads this inbox');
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
      if (!service) return;
      const analysisNode = await load(req, req.params.analyticId as string);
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
    } catch (error: any) {
      return handleError(res, error);
    }
  });
};
