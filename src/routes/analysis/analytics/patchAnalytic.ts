import * as express from 'express';
import { getProfileId } from '../../../utilities/requestUtilities';
import { ISpinalAPIMiddleware } from '../../../interfaces';
import { spinalAnalysisFactoryService, spinalAnalyticNodeManagerService, VERSION, IAnalysisConfigJSON } from "spinal-model-analysis";
import { SpinalGraphService } from 'spinal-env-viewer-graph-service';
import { SpinalNode } from 'spinal-model-graph';
import { awaitSync } from '../../../utilities/awaitSync';

module.exports = function (logger: any, app: express.Express, spinalAPIMiddleware: ISpinalAPIMiddleware) {

  /**
   * @swagger
   * /api/v1/analysis/analytics/{analyticId}:
   *   patch:
   *     security:
   *       - bearerAuth:
   *           - write
   *     summary: Partially update an analytic's metadata (name / description / concurrency / status / errorPolicy / reports)
   *     description: >
   *       Updates only the metadata fields present in the body — analysisName, description,
   *       concurrency, status and/or errorPolicy — leaving the workflows, anchor and triggers
   *       untouched. Use the PUT route for a full replace (which rebuilds the workflows). Unlike
   *       PUT, this does not bump the analysis revision: none of these fields require the organ to
   *       rebuild triggers/bindings (status is handled by the active-gate, concurrency and
   *       errorPolicy are read per run). Any other fields in the body (workflows, anchor,
   *       triggers) are ignored.
   *     tags:
   *       - Analysis
   *     parameters:
   *       - in: path
   *         name: analyticId
   *         required: true
   *         schema:
   *           type: string
   *           description: server_id of the analytic to patch
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             properties:
   *               analysisName:
   *                 type: string
   *               description:
   *                 type: string
   *               concurrency:
   *                 type: object
   *               status:
   *                 type: string
   *                 enum: [Active, Inactive]
   *               errorPolicy:
   *                 type: string
   *                 enum: [continue, stop]
   *               reports:
   *                 type: object
   *                 description: Execution reports kept — the fields given change, the others stay
   *                 properties:
   *                   keep:
   *                     type: integer
   *                   keepFailed:
   *                     type: integer
   *                   detailed:
   *                     type: boolean
   *               mode:
   *                 type: string
   *                 enum: [live, shadow]
   *                 description: shadow — the organ runs it as a dry run on its triggers, keeps its reports and journals what it would send or write
   *               runPolicy:
   *                 type: object
   *                 description: Fields not given keep their value
   *                 properties:
   *                   organOnly:
   *                     type: boolean
   *                     description: Only its assigned organ runs it; « Exécuter » here is refused
   *                   runTimeoutMs:
   *                     type: integer
   *               health:
   *                 type: object
   *                 properties:
   *                   expectWrites:
   *                     type: boolean
   *     responses:
   *       200:
   *         description: Analytic successfully patched (returns the updated details)
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 data:
   *                   type: object
   *                   description: The updated analytic config (IAnalysisConfigJSON)
   *                 meta:
   *                   type: object
   *                   properties:
   *                     analysisModuleVersion:
   *                       type: string
   *       400:
   *         description: The body is invalid, or the analytic could not be loaded or updated.
   */

  app.patch("/api/v1/analysis/analytics/:analyticId", async (req, res, next) => {
    try {
      const profileId = getProfileId(req);
      const analyticId = req.params.analyticId;
      const body = (req.body ?? {}) as Partial<IAnalysisConfigJSON>;

      const analyticNode: SpinalNode<any> = await spinalAPIMiddleware.load(parseInt(analyticId, 10), profileId);
      SpinalGraphService._addNode(analyticNode);

      // Only the metadata fields are patchable here; everything else is ignored.
      const patch: Partial<Pick<IAnalysisConfigJSON, 'analysisName' | 'description' | 'concurrency' | 'status' | 'errorPolicy' | 'reports' | 'mode' | 'runPolicy' | 'health'>> = {};
      if (body.analysisName !== undefined) patch.analysisName = body.analysisName;
      if (body.description !== undefined) patch.description = body.description;
      if (body.concurrency !== undefined) patch.concurrency = body.concurrency;
      if (body.status !== undefined) patch.status = body.status;
      if (body.errorPolicy !== undefined) patch.errorPolicy = body.errorPolicy;
      if (body.reports !== undefined) patch.reports = body.reports;
      // spinal-model-analysis 3.17.0: the shadow mode, the run policy, the health settings.
      if (body.mode !== undefined) patch.mode = body.mode;
      if (body.runPolicy !== undefined) patch.runPolicy = body.runPolicy;
      if (body.health !== undefined) patch.health = body.health;

      await spinalAnalysisFactoryService.patchAnalysis(analyticNode, patch);
      await awaitSync(analyticNode);

      const details = await spinalAnalyticNodeManagerService.getAnalyticDetails(analyticNode);
      return res.json({
        data: details,
        meta: {
          analysisModuleVersion: VERSION
        }
      });

    } catch (error: any) {
      if (error?.code && error?.message) {
        return res.status(error.code).send(error.message);
      }
      if (error?.message) {
        return res.status(400).send(error.message);
      }
      console.error(error);
      return res.status(400).send(error);
    }
  });
}
