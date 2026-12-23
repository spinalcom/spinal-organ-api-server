/*
 * Copyright 2021 SpinalCom - www.spinalcom.com
 *
 * This file is part of SpinalCore.
 *
 * Please read all of the following terms and conditions
 * of the Free Software license Agreement ("Agreement")
 * carefully.
 *
 * This Agreement is a legally binding contract between
 * the Licensee (as defined below) and SpinalCom that
 * sets forth the terms and conditions that govern your
 * use of the Program. By installing and/or using the
 * Program, you agree to abide by all the terms and
 * conditions stated or referenced herein.
 *
 * If you do not agree to abide by these terms and
 * conditions, do not demonstrate your acceptance and do
 * not install or use the Program.
 * You should have received a copy of the license along
 * with this file. If not, see
 * <http://resources.spinalcom.com/licenses.pdf>.
 */

// import spinalAPIMiddleware from '../../../spinalAPIMiddleware';
import { settleChanges, addContextToProfileGraph } from '../../../utilities/graphHub';
import * as express from 'express';
import groupManagerService from "spinal-env-viewer-plugin-group-manager-service"
import { EQUIPMENT_TYPE } from "spinal-env-viewer-context-geographic-service/build/constants";
import { SpinalContext, SpinalNode, SpinalGraphService } from 'spinal-env-viewer-graph-service'
import { getProfileId } from '../../../utilities/requestUtilities';
import { ISpinalAPIMiddleware } from '../../../interfaces';
module.exports = function (logger, app: express.Express, spinalAPIMiddleware: ISpinalAPIMiddleware) {
  /**
 * @swagger
 * /api/v1/equipementsGroup/create:
 *   post:
 *     security:
 *       - bearerAuth:
 *         - read
 *     description: create equipements Group context
 *     summary: create equipements Group context
 *     tags:
 *       - Equipements Group
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - contextName
 *             properties:
 *                contextName:
 *                 type: string
 *     responses:
 *       200:
 *         description: Create Successfully
 *       400:
 *         description: Bad request
*/


  app.post("/api/v1/equipementsGroup/create", async (req, res, next) => {

    try {
      const profileId = getProfileId(req);
      const userGraph = await spinalAPIMiddleware.getProfileGraph(profileId);
      if (!userGraph) res.status(406).send(`No graph found for ${profileId}`);

      const graph = await spinalAPIMiddleware.getGraph();
      await SpinalGraphService.setGraph(graph);
      
      const context = await groupManagerService.createGroupContext(req.body.contextName, EQUIPMENT_TYPE)

      await addContextToProfileGraph(userGraph, context);

      await settleChanges(); // a hub that keeps its nodes: the ids of the new nodes are known once it answered
      res.status(200).json({
        name: context.getName().get(),
        staticId: context.getId().get(),
        dynamicId: context._server_id,
        type: context.getType().get()
      });

    } catch (error) {
      console.error(error)
      if (error.code && error.message) return res.status(error.code).send(error.message);
      res.status(400).send(error.message)
    }
  })

}
