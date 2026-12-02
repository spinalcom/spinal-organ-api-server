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
const requestUtilities_1 = require("../../../utilities/requestUtilities");
const networkService_1 = require("../networkService");
module.exports = function (logger, app, spinalAPIMiddleware) {
    /**
     * @swagger
     * /api/v1/Network/create:
     *   post:
     *     security:
     *       - bearerAuth:
     *         - write
     *     summary: Create a network in a network context
     *     description: >-
     *       Adds a `BmsNetwork` to an existing context of type `Network`. If the context already has a
     *       network with this name, that network is returned and nothing is created.
     *     tags:
     *       - IoTNetwork & Time Series
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required:
     *               - IoTNetworkContext_DynamicId
     *               - NetworkName
     *               - NetworkTypeName
     *             properties:
     *               IoTNetworkContext_DynamicId:
     *                 type: number
     *                 description: Dynamic ID of the network context the network is created in.
     *               NetworkName:
     *                 type: string
     *               NetworkTypeName:
     *                 type: string
     *                 description: Free-text type of the network.
     *     responses:
     *       200:
     *         description: The network (created, or the existing one with this name).
     *         content:
     *           application/json:
     *             schema:
     *               type: object
     *               properties:
     *                 staticId:
     *                   type: string
     *                 name:
     *                   type: string
     *                 type:
     *                   type: string
     *                 created:
     *                   type: boolean
     *                   description: false when a network with this name already existed.
     *       400:
     *         description: >-
     *           Invalid body, the node is not a context of type `Network`, or the network could not be
     *           created.
     *       401:
     *         description: The profile is not allowed to write on this context.
     */
    app.post('/api/v1/Network/create', async (req, res) => {
        try {
            const body = req.body ?? {};
            const contextDynamicId = Number(body.IoTNetworkContext_DynamicId);
            if (!Number.isInteger(contextDynamicId)) {
                return res.status(400).send('IoTNetworkContext_DynamicId must be an integer');
            }
            if (typeof body.NetworkName !== 'string' || body.NetworkName.trim() === '') {
                return res.status(400).send('NetworkName is required');
            }
            const profileId = (0, requestUtilities_1.getProfileId)(req);
            const context = await spinalAPIMiddleware.load(contextDynamicId, profileId);
            // The id given used to be trusted as is: any context (a workflow...) got a network.
            if (context?.getType().get() !== networkService_1.NETWORK_CONTEXT_TYPE) {
                return res.status(400).send(`the node is not a context of type ${networkService_1.NETWORK_CONTEXT_TYPE}`);
            }
            const { network, created } = await (0, networkService_1.findOrCreateBmsNetwork)(context, body.NetworkName, body.NetworkTypeName ?? '');
            return res.json({
                staticId: network.getId().get(),
                name: network.getName().get(),
                type: network.getType().get(),
                created,
            });
        }
        catch (error) {
            if (error?.code && error?.message)
                return res.status(error.code).send(error.message);
            return res.status(400).send(error?.message);
        }
    });
};
//# sourceMappingURL=createBmsNetwork.js.map