import * as express from 'express';
import { getProfileId } from '../../../utilities/requestUtilities';
import { ISpinalAPIMiddleware } from '../../../interfaces';
import {
  spinalAnalysisHealthService,
  spinalAnalysisReportService,
  spinalAnalyticNodeManagerService,
  listOrganStatuses,
  VERSION,
} from 'spinal-model-analysis';
import type { IAnalysisHealth, IOrganStatus } from 'spinal-model-analysis';
import { SpinalGraphService } from 'spinal-env-viewer-graph-service';
import { SpinalNode } from 'spinal-model-graph';

/**
 * The run health of the analytics (spinal-model-analysis 3.12.0: AnalysisHealthService): whether
 * each one runs as it should — its last run, last success and failure, how long its runs take,
 * whether a run was due and did not happen, whether it still writes anything, whether an organ
 * runs it. Read only, and cheap: no report and no workflow is loaded. The rules are in the
 * module (runHealth); these routes load and pass on.
 */
module.exports = function (logger: any, app: express.Express, spinalAPIMiddleware: ISpinalAPIMiddleware) {
  const meta = { analysisModuleVersion: VERSION };

  const handleError = (res: express.Response, error: any) => {
    if (error?.code && error?.message) return res.status(error.code).send(error.message);
    if (error?.message) return res.status(400).send(error.message);
    console.error(error);
    return res.status(400).send(error);
  };

  /** The organs' records (what each runs, its sign of life), or null when they cannot be read. */
  const readOrgans = async (now: number): Promise<IOrganStatus[] | null> => {
    try {
      return await listOrganStatuses((spinalAPIMiddleware as any).conn, now);
    } catch (error: any) {
      logger?.warn?.(`[health] organ records unreadable: ${error?.message ?? error}`);
      return null;
    }
  };

  /** How many of its last runs each analytic comes with: ?recent=, 30 by default, 60 at most. */
  const recentLimit = (value: unknown): number => {
    const asked = Number(value);
    return Number.isFinite(asked) && asked >= 0 ? Math.min(60, Math.floor(asked)) : 30;
  };

  const trim = (health: IAnalysisHealth, recent: number): IAnalysisHealth =>
    health.stats && health.stats.recent.length > recent
      ? { ...health, stats: { ...health.stats, recent: recent > 0 ? health.stats.recent.slice(-recent) : [] } }
      : health;

  /**
   * @swagger
   * /api/v1/analysis/health:
   *   get:
   *     security:
   *       - bearerAuth:
   *           - readOnly
   *     summary: The run health of the analytics — which ones fail, are late, or no longer produce anything
   *     description: >
   *       For every analytic of the analysis contexts (or of one context): "state" is ok, inactive, or the code
   *       of its most serious problem — stuck (a run in progress that never ended), organ-down (the organs that
   *       run it stopped), unassigned (no organ is assigned it), failing (its last run is in error), late (a run
   *       was due and did not happen), no-trigger, no-work-node, stopped-writing (its runs wrote at each run and
   *       no longer do), partial, overlapping (its triggers fire faster than it runs), never-ran. "problems" lists
   *       them all with the figures behind each (times in epoch ms, durations in ms). "stats" are the analytic's
   *       run statistics (totals, last run, last success, last failure and its reason, last write, its last runs),
   *       "durations" their last / average / 95th percentile / max, "schedule" the time trigger it is expected by.
   *       "organs" (top level) are the analysis organs with their sign of life. The most serious first. Nothing
   *       is written.
   *     tags:
   *       - Analysis
   *     parameters:
   *       - in: query
   *         name: contextId
   *         required: false
   *         schema:
   *           type: string
   *           description: server_id of one analysis context (default all)
   *       - in: query
   *         name: recent
   *         required: false
   *         schema:
   *           type: integer
   *           description: how many of its last runs each analytic comes with (default 30, at most 60, 0 for none)
   *     responses:
   *       200:
   *         description: "{ moduleVersion, checkedAt, now, organs, counts: { error, warning, info, ok, inactive }, analytics: [...] }"
   *       400:
   *         description: The graph or the context could not be loaded
   */
  app.get('/api/v1/analysis/health', async (req, res) => {
    try {
      const profileId = getProfileId(req);
      const { contextId, recent } = req.query as { contextId?: string; recent?: string };
      let contexts: SpinalNode<any>[] | undefined;
      if (contextId !== undefined && `${contextId}` !== '') {
        const contextNode: SpinalNode<any> = await spinalAPIMiddleware.load(parseInt(`${contextId}`, 10), profileId);
        SpinalGraphService._addNode(contextNode);
        contexts = [contextNode];
      }
      const graph = contexts ? undefined : await spinalAPIMiddleware.getProfileGraph(profileId);
      const now = Date.now();
      const report = await spinalAnalysisHealthService.checkAnalyses(graph as any, {
        contexts: contexts as any,
        now,
        organs: await readOrgans(now),
      });
      const limit = recentLimit(recent);
      return res.json({ data: { ...report, analytics: report.analytics.map((health) => trim(health, limit)) }, meta });
    } catch (error: any) {
      return handleError(res, error);
    }
  });

  /**
   * @swagger
   * /api/v1/analysis/analytics/{analyticId}/health:
   *   get:
   *     security:
   *       - bearerAuth:
   *           - readOnly
   *     summary: The run health of one analytic
   *     description: One entry of GET /analysis/health, with the analytic's last 60 runs. Nothing is written.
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
   *         description: "{ analysisId, analysisName, contextName, active, state, severity, problems, triggers, schedule, stats?, durations?, runningSince?, organs?, lastReport? }"
   *       400:
   *         description: The analytic could not be loaded
   */
  app.get('/api/v1/analysis/analytics/:analyticId/health', async (req, res) => {
    try {
      const analysisNode: SpinalNode<any> = await spinalAPIMiddleware.load(parseInt(req.params.analyticId, 10), getProfileId(req));
      SpinalGraphService._addNode(analysisNode);
      let contextNode: SpinalNode<any> | undefined;
      try {
        contextNode = await spinalAnalyticNodeManagerService.getContextOfAnalytic(analysisNode as any) as any;
      } catch {
        contextNode = undefined;
      }
      const now = Date.now();
      const health = await spinalAnalysisHealthService.checkAnalysis(analysisNode as any, {
        now,
        organs: await readOrgans(now),
        contextNode: contextNode as any,
      });
      return res.json({ data: health, meta });
    } catch (error: any) {
      return handleError(res, error);
    }
  });

  /**
   * @swagger
   * /api/v1/analysis/analytics/{analyticId}/health:
   *   delete:
   *     security:
   *       - bearerAuth:
   *           - write
   *     summary: Forget an analytic's run statistics
   *     description: Counting starts again at its next run. Its execution reports are kept (DELETE …/reports empties those).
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
   *         description: "{ reset: whether there were statistics }"
   */
  app.delete('/api/v1/analysis/analytics/:analyticId/health', async (req, res) => {
    try {
      const analysisNode: SpinalNode<any> = await spinalAPIMiddleware.load(parseInt(req.params.analyticId, 10), getProfileId(req));
      SpinalGraphService._addNode(analysisNode);
      const reset = await spinalAnalysisReportService.resetRunStats(analysisNode as any);
      return res.json({ data: { reset }, meta });
    } catch (error: any) {
      return handleError(res, error);
    }
  });
};
