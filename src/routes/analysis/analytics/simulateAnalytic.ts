import * as express from 'express';
import { getProfileId } from '../../../utilities/requestUtilities';
import { ISpinalAPIMiddleware } from '../../../interfaces';
import {
  AnalysisConfigError,
  IAnalysisConfigJSON,
  serializeExecutionResult,
  spinalAnalysisExecutionService,
  spinalAnalysisSimulationService,
  VERSION,
} from 'spinal-model-analysis';
import { SpinalGraphService } from 'spinal-env-viewer-graph-service';
import { SpinalNode } from 'spinal-model-graph';

/**
 * Runs that write nothing (spinal-model-analysis: AnalysisRunOptions.dryRun, AnalysisSimulationService):
 * - POST /analysis/simulate runs an analysis config that is not created — the builder's « Simuler »;
 * - POST /analysis/analytics/:id/dry-run runs an analytic as it is saved.
 * Both run on the building's real nodes. The blocks that change something (attributes, current
 * values, nodes, links, files, mails, tickets, HTTP calls other than GET) do not run: the result
 * says what each would have been given (blockFailures, reason "dryRun"). The timeseries blocks list
 * the points they would have written (dryRun.writes). Nothing is kept in the analytic's history.
 *
 * Declared "write" like POST /execute, though they write nothing: they can make this server send
 * HTTP GET requests and pings (CURL_REQUEST GET, PING run).
 */
module.exports = function (logger: any, app: express.Express, spinalAPIMiddleware: ISpinalAPIMiddleware) {
  const meta = { analysisModuleVersion: VERSION };

  const handleError = (res: express.Response, error: any) => {
    if (error instanceof AnalysisConfigError || Array.isArray(error?.errors)) {
      return res.status(400).json({ errors: error.errors });
    }
    if (error?.code && error?.message) return res.status(error.code).send(error.message);
    if (error?.message) return res.status(400).send(error.message);
    console.error(error);
    return res.status(400).send(error);
  };

  /** "trace" from a body: false, { maxRuns }, or everything (default). */
  const traceParam = (asked: unknown) => {
    if (asked === false) return false;
    const maxRuns = asked && typeof asked === 'object' ? Number((asked as any).maxRuns) : NaN;
    return Number.isFinite(maxRuns) ? { maxRuns } : true;
  };

  /**
   * @swagger
   * /api/v1/analysis/simulate:
   *   post:
   *     security:
   *       - bearerAuth:
   *           - write
   *     summary: Simulate an analysis config that is not created
   *     description: >
   *       Runs the config — the same JSON as POST /analysis/contexts/{contextId}/analytics — on the building's
   *       real nodes, writing nothing and creating nothing. The blocks that change something do not run; the
   *       result says what each would have been given (blockFailures, reason "dryRun"), and dryRun.writes lists
   *       the points the timeseries blocks would have written. A config the creation would refuse is refused
   *       the same way (400, { errors }). Triggers are not checked: they do not change a run.
   *     tags:
   *       - Analysis
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - anchorNodeId
   *             properties:
   *               anchorNodeId:
   *                 type: string
   *                 description: server_id (dynamicId) of the node the analysis works from
   *               trace:
   *                 description: false leaves out the detail of the FOREACH / FILTER / IF runs; { "maxRuns" n } keeps n runs per loop (default 50)
   *     responses:
   *       200:
   *         description: The result, as POST /execute returns it, with "dryRun" { writes }
   *       400:
   *         description: The config is refused ({ errors }), or the anchor could not be loaded
   */
  app.post('/api/v1/analysis/simulate', async (req, res) => {
    try {
      const profileId = getProfileId(req);
      const body = (req.body ?? {}) as IAnalysisConfigJSON & { anchorNodeId?: string | number; trace?: unknown };
      const { trace, ...config } = body;

      let anchorTarget: SpinalNode<any> | undefined;
      if (config.anchorNodeId !== undefined && config.anchorNodeId !== null && `${config.anchorNodeId}` !== '') {
        anchorTarget = await spinalAPIMiddleware.load(parseInt(`${config.anchorNodeId}`, 10), profileId);
        SpinalGraphService._addNode(anchorTarget);
      }

      const result = await spinalAnalysisSimulationService.simulate(config as IAnalysisConfigJSON, {
        anchorTarget,
        trace: traceParam(trace),
        // The macros its MACRO blocks call are this BOS's.
        graph: (await spinalAPIMiddleware.getProfileGraph(profileId)) as any,
      });
      return res.json({ data: serializeExecutionResult(result), meta });
    } catch (error: any) {
      return handleError(res, error);
    }
  });

  /**
   * @swagger
   * /api/v1/analysis/analytics/{analyticId}/dry-run:
   *   post:
   *     security:
   *       - bearerAuth:
   *           - write
   *     summary: Run an analytic without writing anything (dry run)
   *     description: >
   *       Runs the analytic as it is saved, on the building's real nodes, like POST /execute — but the blocks
   *       that change something do not run: the result says what each would have been given (blockFailures,
   *       reason "dryRun"), and dryRun.writes lists the points the timeseries blocks would have written.
   *       Not kept in the analytic's execution history.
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
   *       required: false
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             properties:
   *               trace:
   *                 description: false leaves out the detail of the FOREACH / FILTER / IF runs; { "maxRuns" n } keeps n runs per loop (default 50)
   *     responses:
   *       200:
   *         description: The result, as POST /execute returns it, with "dryRun" { writes }
   *       400:
   *         description: The analytic could not be loaded, or the run failed
   */
  app.post('/api/v1/analysis/analytics/:analyticId/dry-run', async (req, res) => {
    try {
      const analysisNode: SpinalNode<any> = await spinalAPIMiddleware.load(parseInt(req.params.analyticId, 10), getProfileId(req));
      SpinalGraphService._addNode(analysisNode);
      const result = await spinalAnalysisExecutionService.executeAnalysis(analysisNode, {
        dryRun: true,
        trace: traceParam(req.body?.trace),
      });
      return res.json({ data: serializeExecutionResult(result), meta });
    } catch (error: any) {
      return handleError(res, error);
    }
  });
};
