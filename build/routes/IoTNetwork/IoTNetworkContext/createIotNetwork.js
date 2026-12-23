"use strict";
/*
 * Copyright 2020 SpinalCom - www.spinalcom.com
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
Object.defineProperty(exports, "__esModule", { value: true });
const graphHub_1 = require("../../../utilities/graphHub");
const spinal_core_connectorjs_1 = require("spinal-core-connectorjs");
const spinal_model_graph_1 = require("spinal-model-graph");
const requestUtilities_1 = require("../../../utilities/requestUtilities");
const networkService_1 = require("../networkService");
const NETWORK_TYPE = 'NetworkVirtual';
module.exports = function (logger, app, spinalAPIMiddleware) {
    /**
     * @swagger
     * /api/v1/IoTNetworkContext/create:
     *   post:
     *     security:
     *       - bearerAuth:
     *         - write
     *     summary: Create a network context with its first network
     *     description: >-
     *       Creates a context of type `Network` holding one `NetworkVirtual` network, and adds the
     *       context to the profile graph so the caller can see it right away.
     *
     *
     *       Calling this twice with the same names reuses the existing `Network` context and network
     *       rather than failing. A `contextName` already used by a context of another type (a workflow,
     *       a group...) is refused with a 409, so no network is ever added to such a context.
     *     tags:
     *       - IoTNetwork & Time Series
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required:
     *               - contextName
     *               - networkName
     *             properties:
     *               contextName:
     *                 type: string
     *                 description: Name of the context to create. Its type is always `Network`.
     *               networkName:
     *                 type: string
     *                 description: Name of the first network. Its type is always `NetworkVirtual`.
     *     responses:
     *       200:
     *         description: The created context and network, each with its `dynamicId`.
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 context:
     *                   type: object
     *                   description: The `info` of the context node, plus its `dynamicId`.
     *                 network:
     *                   type: object
     *                   description: The `info` of the network node, plus its `dynamicId`.
     *       400:
     *         description: Invalid body, or the context or the network could not be created.
     *       401:
     *         description: The profile is not allowed to write on the graph.
     *       409:
     *         description: A context of another type than `Network` already has this name.
     */
    app.post('/api/v1/IoTNetworkContext/create', async (req, res) => {
        try {
            const { contextName, networkName } = req.body ?? {};
            if (typeof contextName !== 'string' || contextName.trim() === '') {
                return res.status(400).send('contextName is required');
            }
            if (typeof networkName !== 'string' || networkName.trim() === '') {
                return res.status(400).send('networkName is required');
            }
            // Look the context up by name AND type: NetworkService.init() took the first context
            // with this name, whatever its type, and added the network to it.
            const graph = await spinalAPIMiddleware.getGraph();
            const sameName = (await graph.getChildren('hasContext')).filter((ctx) => ctx.getName().get() === contextName);
            const otherType = sameName.find((ctx) => ctx.getType().get() !== networkService_1.NETWORK_CONTEXT_TYPE);
            if (otherType) {
                return res
                    .status(409)
                    .send(`a context named "${contextName}" of type "${otherType.getType().get()}" already exists`);
            }
            let context = sameName[0];
            if (!context) {
                context = new spinal_model_graph_1.SpinalContext(contextName, networkService_1.NETWORK_CONTEXT_TYPE, new spinal_core_connectorjs_1.Model());
                await graph.addContext(context);
            }
            const { network } = await (0, networkService_1.findOrCreateBmsNetwork)(context, networkName, NETWORK_TYPE);
            const profileId = (0, requestUtilities_1.getProfileId)(req);
            const userGraph = await spinalAPIMiddleware.getProfileGraph(profileId);
            const userContexts = await userGraph.getChildren('hasContext');
            if (!userContexts.includes(context))
                await userGraph.addContext(context);
            await (0, graphHub_1.settleChanges)(); // a converted hub gives the ids of new nodes with its answer
            const result = {
                context: {
                    ...(context.info.get()),
                    dynamicId: context._server_id
                },
                network: {
                    ...(network.info.get()),
                    dynamicId: network._server_id
                }
            };
            return res.status(200).json(result);
        }
        catch (error) {
            if (error?.code && error?.message)
                return res.status(error.code).send(error.message);
            return res.status(400).send(error?.message);
        }
    });
};
//# sourceMappingURL=createIotNetwork.js.map