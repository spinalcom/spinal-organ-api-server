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
const spinal_model_bmsnetwork_1 = require("spinal-model-bmsnetwork");
const requestUtilities_1 = require("../../../utilities/requestUtilities");
const networkService_1 = require("../networkService");
module.exports = function (logger, app, spinalAPIMiddleware) {
    /**
     * @swagger
     * /api/v1/device/create:
     *   post:
     *     security:
     *       - bearerAuth:
     *         - write
     *     summary: Create a device under a network
     *     description: >-
     *       Creates a `BmsDevice` under an existing `BmsNetwork`, in the network context (type
     *       `Network`) the network belongs to. Nothing else is created.
     *     tags:
     *       - IoTNetwork & Time Series
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required:
     *               - networkDynamicId
     *               - name
     *               - type
     *             properties:
     *               networkDynamicId:
     *                 type: number
     *                 description: Dynamic ID of the network the device is created under.
     *               name:
     *                 type: string
     *               type:
     *                 type: string
     *                 description: Free-text type of the device (its node type is always `BmsDevice`).
     *     responses:
     *       200:
     *         description: The device was created.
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
     *       400:
     *         description: >-
     *           Invalid body, the node is not a `BmsNetwork`, the network is in no network context,
     *           or the device could not be created.
     *       401:
     *         description: The profile is not allowed to write on this network.
     */
    app.post('/api/v1/device/create', async (req, res) => {
        try {
            const body = req.body ?? {};
            const networkDynamicId = Number(body.networkDynamicId);
            if (!Number.isInteger(networkDynamicId)) {
                return res.status(400).send('networkDynamicId must be an integer');
            }
            if (typeof body.name !== 'string' || body.name.trim() === '') {
                return res.status(400).send('name is required');
            }
            const profileId = (0, requestUtilities_1.getProfileId)(req);
            const network = await spinalAPIMiddleware.load(networkDynamicId, profileId);
            if (network?.getType().get() !== spinal_model_bmsnetwork_1.SpinalBmsNetwork.nodeTypeName) {
                return res.status(400).send(`the node is not a ${spinal_model_bmsnetwork_1.SpinalBmsNetwork.nodeTypeName}`);
            }
            const networkContext = await (0, networkService_1.findNetworkContextOfNode)(spinalAPIMiddleware, profileId, network);
            if (!networkContext) {
                return res.status(400).send('the network does not belong to any network context');
            }
            const networkService = (0, networkService_1.createNetworkServiceForContext)(networkContext, network);
            const device = {
                name: body.name,
                type: body.type ?? '',
                nodeTypeName: spinal_model_bmsnetwork_1.SpinalBmsDevice.nodeTypeName,
            };
            const info = await networkService.createNewBmsDevice(network.getId().get(), device);
            return res.json({
                staticId: info.id.get(),
                name: info.name.get(),
                type: info.type.get(),
            });
        }
        catch (error) {
            if (error?.code && error?.message)
                return res.status(error.code).send(error.message);
            return res.status(400).send(error?.message);
        }
    });
};
//# sourceMappingURL=createDevice.js.map