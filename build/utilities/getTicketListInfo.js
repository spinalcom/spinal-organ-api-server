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
Object.defineProperty(exports, "__esModule", { value: true });
exports.getTicketListInfo = getTicketListInfo;
const consumeBatch_1 = require("./consumeBatch");
const spinal_env_viewer_graph_service_1 = require("spinal-env-viewer-graph-service");
const getTicketDetails_1 = require("../utilities/workflow/getTicketDetails");
async function getTicketListInfo(spinalAPIMiddleware, profileId, dynamicId, includeAttachedItems = false) {
    await spinalAPIMiddleware.getGraph();
    const node = await spinalAPIMiddleware.load(dynamicId, profileId);
    //@ts-ignore
    spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(node);
    const ticketList = await node.getChildren('SpinalSystemServiceTicketHasTicket');
    // the tickets of a node are asked to the hub together, not one after the other
    return (0, consumeBatch_1.consumeBatch)(ticketList.map((ticket) => () => {
        //@ts-ignore
        spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(ticket);
        return (0, getTicketDetails_1.getTicketDetails)(spinalAPIMiddleware, profileId, ticket._server_id, includeAttachedItems);
    }), 50);
}
exports.default = getTicketListInfo;
//# sourceMappingURL=getTicketListInfo.js.map