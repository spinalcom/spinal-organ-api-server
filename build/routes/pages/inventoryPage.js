"use strict";
/*
 * Copyright 2026 SpinalCom - www.spinalcom.com
 *
 * This file is part of SpinalCore.
 *
 * Please read all of the following terms and conditions
 * of the Software license Agreement ("Agreement")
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
const spinal_env_viewer_graph_service_1 = require("spinal-env-viewer-graph-service");
const spinal_env_viewer_plugin_group_manager_service_1 = __importDefault(require("spinal-env-viewer-plugin-group-manager-service"));
const requestUtilities_1 = require("../../utilities/requestUtilities");
const getNodeInfo_1 = require("../../utilities/getNodeInfo");
const getInventory_1 = require("../../utilities/getInventory");
// the options the inventory route of each type of node takes in its query string : the others are ignored there too
const OPTIONS = {
    building: ['includePosition', 'includeArea', 'onlyDynamicId', 'includeUnassignedItems', 'onlyCounts'],
    floor: ['includePosition', 'includeArea', 'onlyDynamicId', 'includeUnassignedItems'],
    room: ['includePosition', 'onlyDynamicId'],
};
const LEVELS = {
    geographicBuilding: 'building',
    geographicFloor: 'floor',
    geographicRoom: 'room',
};
const INVENTORIES = {
    building: getInventory_1.getBuildingInventory,
    floor: getInventory_1.getFloorInventory,
    room: getInventory_1.getRoomInventory,
};
function parseId(value, name, required = false) {
    if (value === undefined || value === null || value === '') {
        if (required)
            throw { code: 400, message: `${name} is required` };
        return undefined;
    }
    const id = Number(value);
    if (!Number.isInteger(id) || id <= 0)
        throw { code: 400, message: `${name} must be a dynamic id` };
    return id;
}
function describe(node) {
    return {
        dynamicId: node._server_id,
        staticId: node.getId().get(),
        name: node.getName().get(),
        type: node.getType().get(),
        color: node.info.color?.get(),
        icon: node.info.icon?.get(),
    };
}
/** the nodes of a list of the group service, described as category_list and group_list do */
function describeAll(list) {
    return list.map((info) => describe(spinal_env_viewer_graph_service_1.SpinalGraphService.getRealNode(info.id.get())));
}
module.exports = function (logger, app, spinalAPIMiddleware) {
    /**
     * @swagger
     * /api/v1/pages/inventory:
     *   post:
     *     security:
     *       - bearerAuth:
     *         - readOnly
     *     summary: Everything an inventory page shows, in one call
     *     description: >-
     *       Gives together what a page of inventory asks one call after the other : the selected node
     *       (`node/{id}/read`), the contexts (`context/list`), the categories of the chosen context
     *       (`groupeContext/{id}/category_list`), the groups of the chosen category (`group_list`) and the
     *       inventory of the node (`building/inventory`, `floor/{id}/inventory` or `room/{id}/inventory`).
     *       Every part is the answer of the call it replaces.
     *
     *
     *       A part that was not asked for, or that could not be read, is left out : `errors` says why, and
     *       the call of that part gives its own error.
     *     tags:
     *       - Geographic Context
     *     requestBody:
     *       required: true
     *       content:
     *         application/json:
     *           schema:
     *             type: object
     *             required:
     *               - nodeId
     *             properties:
     *               nodeId:
     *                 type: integer
     *                 format: int64
     *                 description: Dynamic ID of the building, the floor or the room selected.
     *               contextId:
     *                 type: integer
     *                 format: int64
     *                 description: Dynamic ID of the group context. Without it there is no category, group nor inventory.
     *               categoryId:
     *                 type: integer
     *                 format: int64
     *                 description: Dynamic ID of the category. Without it there is no group nor inventory.
     *               options:
     *                 type: object
     *                 description: >-
     *                   The options of the inventory for each type of node (`building`, `floor`, `room`), those of the
     *                   inventory calls. No inventory is made for a type that is not given.
     *     responses:
     *       200:
     *         description: The parts of the page.
     *       400:
     *         description: An id is missing or is not a dynamic id, or the node could not be read.
     *       401:
     *         description: The profile is not allowed to read the node.
     */
    app.post('/api/v1/pages/inventory', async (req, res) => {
        try {
            const profileId = (0, requestUtilities_1.getProfileId)(req);
            const nodeId = parseId(req.body?.nodeId, 'nodeId', true);
            const contextId = parseId(req.body.contextId, 'contextId');
            const categoryId = parseId(req.body.categoryId, 'categoryId');
            const errors = {};
            const part = async (name, read) => {
                try {
                    return await read();
                }
                catch (error) {
                    errors[name] = error?.message || 'not loaded';
                    return undefined;
                }
            };
            // the node first : without the right to read it there is no page
            const node = await (0, getNodeInfo_1.getNodeInfo)(spinalAPIMiddleware, profileId, nodeId);
            const graph = await spinalAPIMiddleware.getProfileGraph(profileId);
            const contextNodes = await graph.getChildren(graph.getRelationNames());
            const context = contextId === undefined ? undefined : contextNodes.find((c) => c._server_id === contextId);
            if (contextId !== undefined && !context)
                errors.categories = 'context not found';
            const level = LEVELS[node.type];
            const options = level && req.body.options?.[level];
            const [categories, groups, inventory] = await Promise.all([
                context && part('categories', async () => {
                    spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(context);
                    return describeAll(await spinal_env_viewer_plugin_group_manager_service_1.default.getCategories(context.getId().get()));
                }),
                context && categoryId !== undefined ? part('groups', async () => {
                    const category = await spinalAPIMiddleware.load(categoryId, profileId);
                    if (!category.belongsToContext(context)) {
                        throw new Error('The category does not belong to the context');
                    }
                    spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(category);
                    return describeAll(await spinal_env_viewer_plugin_group_manager_service_1.default.getGroups(category.getId().get()));
                }) : undefined,
                context && categoryId !== undefined && options ? part('inventory', () => {
                    const reqInfo = { contextId, categoryId };
                    for (const name of OPTIONS[level])
                        reqInfo[name] = options[name] === true;
                    return INVENTORIES[level](spinalAPIMiddleware, profileId, context, nodeId, reqInfo);
                }) : undefined,
            ]);
            return res.json({
                node,
                contexts: contextNodes.map(describe),
                categories,
                groups,
                inventory,
                errors: Object.keys(errors).length ? errors : undefined,
            });
        }
        catch (error) {
            if (error?.code && error.message)
                return res.status(error.code).send(error.message);
            return res.status(400).send(error?.message || 'ko');
        }
    });
};
//# sourceMappingURL=inventoryPage.js.map