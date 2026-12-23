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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const graphHub_1 = require("../../../utilities/graphHub");
const spinal_env_viewer_graph_service_1 = require("spinal-env-viewer-graph-service");
const spinal_env_viewer_task_service_1 = require("spinal-env-viewer-task-service");
const moment_1 = __importDefault(require("moment"));
const requestUtilities_1 = require("../../../utilities/requestUtilities");
module.exports = function (logger, app, spinalAPIMiddleware) {
    /**
     * @swagger
     * /api/v1/event/create:
     *   post:
     *     security:
     *       - bearerAuth:
     *         - write
     *     summary: Create a calendar event
     *     description: >-
     *       Creates an event in a group of an event context and links it to the node it concerns. The
     *       four IDs (`contextId`, `categoryDynamicId`, `groupDynamicId`, `nodeDynamicId`) are all
     *       dynamic IDs and all required : the first three place the event in the calendar tree, the
     *       last says which element it is about.
     *
     *
     *       Set `repeat` to true for a recurring event : `period` gives the unit (`day`, `week`, `month`
     *       or `year`), `count` how many units between two occurrences, and `repeatEnd` when the
     *       recurrence stops - it must be filled in that case. For a one-off event, `repeat` is false.
     *
     *
     *       All dates use the format `DD MM YYYY HH:mm:ss`.
     *     tags:
     *       - Calendar & Event
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required:
     *               - name
     *               - contextId
     *               - categoryDynamicId
     *               - groupDynamicId
     *               - nodeDynamicId
     *               - startDate
     *               - endDate
     *               - description
     *               - repeat
     *               - repeatEnd
     *               - count
     *               - period
     *             properties:
     *               name:
     *                 type: string
     *               contextId:
     *                 type: number
     *                 description: Dynamic ID of the event context.
     *               categoryDynamicId:
     *                 type: number
     *                 description: Dynamic ID of the category inside that context.
     *               groupDynamicId:
     *                 type: number
     *                 description: Dynamic ID of the group inside that category.
     *               nodeDynamicId:
     *                 type: number
     *                 description: Dynamic ID of the element the event is about.
     *               startDate:
     *                 type: string
     *                 default: DD MM YYYY HH:mm:ss
     *               endDate:
     *                 type: string
     *                 default: DD MM YYYY HH:mm:ss
     *               description:
     *                 type: string
     *               repeat:
     *                 type: boolean
     *               repeatEnd:
     *                 type: string
     *                 default: DD MM YYYY HH:mm:ss
     *                 description: When the recurrence stops. Required when `repeat` is true.
     *               count:
     *                 type: number
     *                 description: Number of `period` units between two occurrences.
     *               period:
     *                 type: string
     *                 description: Unit of the recurrence.
     *                 enum: [day, week, month, year]
     *     responses:
     *       200:
     *         description: The created event.
     *         content:
     *           application/json:
     *             schema:
     *                $ref: '#/components/schemas/Event'
     *       400:
     *         description: >-
     *           One of the four nodes could not be resolved, the category or group does not belong to the
     *           context, or a date could not be parsed.
     *       401:
     *         description: The profile is not allowed to write on the context or the node.
     *       500:
     *         description: Unexpected error while processing the request.
     */
    app.post('/api/v1/event/create', async (req, res, next) => {
        try {
            const profileId = (0, requestUtilities_1.getProfileId)(req);
            const context = await spinalAPIMiddleware.load(parseInt(req.body.contextId, 10), profileId);
            //@ts-ignore
            spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(context);
            const groupe = await spinalAPIMiddleware.load(parseInt(req.body.groupDynamicId, 10), profileId);
            //@ts-ignore
            spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(groupe);
            const node = await spinalAPIMiddleware.load(parseInt(req.body.nodeDynamicId, 10), profileId);
            //@ts-ignore
            spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(node);
            const category = await spinalAPIMiddleware.load(parseInt(req.body.categoryDynamicId, 10), profileId);
            //@ts-ignore
            spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(category);
            if (context instanceof spinal_env_viewer_graph_service_1.SpinalContext) {
                if (context.getType().get() === spinal_env_viewer_task_service_1.CONTEXT_TYPE) {
                    const eventInfo = {
                        contextId: context.getId().get(),
                        groupId: groupe.getId().get(),
                        categoryId: category.getId().get(),
                        nodeId: node.getId().get(),
                        startDate: (0, moment_1.default)(req.body.startDate, 'DD MM YYYY HH:mm:ss', true).toISOString(),
                        description: req.body.description,
                        endDate: (0, moment_1.default)(req.body.endDate, 'DD MM YYYY HH:mm:ss', true).toISOString(),
                        periodicity: {
                            count: req.body.count,
                            period: spinal_env_viewer_task_service_1.Period[req.body.period],
                        },
                        repeat: req.body.repeat,
                        name: req.body.name,
                        creationDate: (0, moment_1.default)(Date.now(), 'DD MM YYYY HH:mm:ss', true).toISOString(),
                        repeatEnd: (0, moment_1.default)(req.body.repeatEnd, 'DD MM YYYY HH:mm:ss', true).toISOString(),
                    };
                    const user = { username: 'string', userId: 0 };
                    let result = await spinal_env_viewer_task_service_1.SpinalEventService.createEvent(context.getId().get(), groupe.getId().get(), node.getId().get(), eventInfo, user);
                    if (!Array.isArray(result))
                        result = [result];
                    await (0, graphHub_1.settleChanges)(); // a converted hub gives the ids of new nodes with its answer
                    const infos = result.map((ticketCreated) => {
                        const node = spinal_env_viewer_graph_service_1.SpinalGraphService.getRealNode(ticketCreated.id.get());
                        return {
                            dynamicId: node._server_id,
                            staticId: ticketCreated.id.get(),
                            name: ticketCreated.name.get(),
                            type: ticketCreated.type.get(),
                            groupeId: ticketCreated.groupId.get(),
                            categoryId: ticketCreated.categoryId.get(),
                            nodeId: ticketCreated.nodeId.get(),
                            startDate: ticketCreated.startDate.get(),
                            endDate: ticketCreated.endDate.get(),
                            creationDate: ticketCreated.creationDate.get(),
                            user: {
                                username: ticketCreated.user.username.get(),
                                email: ticketCreated.user.email == undefined
                                    ? undefined
                                    : ticketCreated.user.email.get(),
                                gsm: ticketCreated.user.gsm == undefined
                                    ? undefined
                                    : ticketCreated.user.gsm.get(),
                            },
                        };
                    });
                    return res.status(200).json(infos);
                }
                else {
                    return res
                        .status(400)
                        .send('this context is not a SpinalEventGroupContext');
                }
            }
            else {
                res.status(400).send('node not found in context');
            }
        }
        catch (error) {
            if (error.code && error.message)
                return res.status(error.code).send(error.message);
            res.status(500).send(error.message);
        }
        res.json();
    });
};
//# sourceMappingURL=createEvent.js.map