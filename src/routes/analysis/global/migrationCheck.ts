import * as express from 'express';
import { getProfileId } from '../../../utilities/requestUtilities';
import { ISpinalAPIMiddleware } from '../../../interfaces';
import { spinalAnalysisMigrationService, VERSION } from 'spinal-model-analysis';
import { SpinalGraphService } from 'spinal-env-viewer-graph-service';
import { SpinalNode } from 'spinal-model-graph';

/**
 * The migration check (spinal-model-analysis: AnalysisMigrationService): the stored analytics that
 * a save would now refuse — the module's checks have grown stricter since some were saved — and,
 * for each, the fixes proposed and the config with them applied. Read only: nothing is saved; the
 * fixed config is for a person to review, then save with PUT /analysis/analytics/{analyticId}.
 */
module.exports = function (logger: any, app: express.Express, spinalAPIMiddleware: ISpinalAPIMiddleware) {
  const meta = { analysisModuleVersion: VERSION };

  const handleError = (res: express.Response, error: any) => {
    if (error?.code && error?.message) return res.status(error.code).send(error.message);
    if (error?.message) return res.status(400).send(error.message);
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
      const profileId = getProfileId(req);
      const { contextId, locale } = req.query as { contextId?: string; locale?: string };
      let contexts: SpinalNode<any>[] | undefined;
      if (contextId !== undefined && `${contextId}` !== '') {
        const contextNode: SpinalNode<any> = await spinalAPIMiddleware.load(parseInt(`${contextId}`, 10), profileId);
        SpinalGraphService._addNode(contextNode);
        contexts = [contextNode];
      }
      const graph = contexts ? undefined : await spinalAPIMiddleware.getProfileGraph(profileId);
      const report = await spinalAnalysisMigrationService.checkStoredAnalytics(graph as any, { locale, contexts: contexts as any });
      return res.json({ data: report, meta });
    } catch (error: any) {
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
      const analysisNode: SpinalNode<any> = await spinalAPIMiddleware.load(parseInt(req.params.analyticId, 10), getProfileId(req));
      SpinalGraphService._addNode(analysisNode);
      const check = await spinalAnalysisMigrationService.checkStoredAnalytic(analysisNode as any, {
        locale: (req.query as { locale?: string }).locale,
      });
      return res.json({ data: check, meta });
    } catch (error: any) {
      return handleError(res, error);
    }
  });
};
