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
     * /api/v1/endpoint/create:
     *   post:
     *     security:
     *       - bearerAuth:
     *         - write
     *     summary: Create an endpoint under a device
     *     description: >-
     *       Creates a `BmsEndpoint` under an existing `BmsDevice`, in the network context (type
     *       `Network`) the device belongs to. Nothing else is created.
     *     tags:
     *       - IoTNetwork & Time Series
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required:
     *               - deviceDynamicId
     *               - name
     *               - type
     *               - Unit
     *             properties:
     *               deviceDynamicId:
     *                 type: number
     *                 description: Dynamic ID of the device the endpoint is created under.
     *               name:
     *                 type: string
     *               type:
     *                 type: string
     *                 description: Free-text type of the endpoint (its node type is always `BmsEndpoint`).
     *               Unit:
     *                 type: string
     *                 description: Unit of the measured value. Note the capital U (`unit` is also accepted).
     *     responses:
     *       200:
     *         description: The endpoint was created.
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
     *           Invalid body, the node is not a `BmsDevice`, the device is in no network context, or
     *           the endpoint could not be created.
     *       401:
     *         description: The profile is not allowed to write on this device.
     */
    app.post('/api/v1/endpoint/create', async (req, res) => {
        try {
            const body = req.body ?? {};
            const deviceDynamicId = Number(body.deviceDynamicId);
            if (!Number.isInteger(deviceDynamicId)) {
                return res.status(400).send('deviceDynamicId must be an integer');
            }
            if (typeof body.name !== 'string' || body.name.trim() === '') {
                return res.status(400).send('name is required');
            }
            const profileId = (0, requestUtilities_1.getProfileId)(req);
            const device = await spinalAPIMiddleware.load(deviceDynamicId, profileId);
            if (device?.getType().get() !== spinal_model_bmsnetwork_1.SpinalBmsDevice.nodeTypeName) {
                return res.status(400).send(`the node is not a ${spinal_model_bmsnetwork_1.SpinalBmsDevice.nodeTypeName}`);
            }
            const networkContext = await (0, networkService_1.findNetworkContextOfNode)(spinalAPIMiddleware, profileId, device);
            if (!networkContext) {
                return res.status(400).send('the device does not belong to any network context');
            }
            const networkService = (0, networkService_1.createNetworkServiceForContext)(networkContext, device);
            const endpoint = {
                name: body.name,
                type: body.type,
                unit: body.Unit ?? body.unit ?? '',
                nodeTypeName: spinal_model_bmsnetwork_1.SpinalBmsEndpoint.nodeTypeName,
            };
            const info = await networkService.createNewBmsEndpoint(device.getId().get(), endpoint);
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
//# sourceMappingURL=createEndPoint.js.map