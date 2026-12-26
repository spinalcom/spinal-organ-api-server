"use strict";
/*
 * Copyright 2023 SpinalCom - www.spinalcom.com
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
exports.getEndpointsInfo = getEndpointsInfo;
exports.getEndpointsInfoFormat2 = getEndpointsInfoFormat2;
const consumeBatch_1 = require("./consumeBatch");
const spinal_env_viewer_graph_service_1 = require("spinal-env-viewer-graph-service");
const spinal_env_viewer_plugin_documentation_service_1 = require("spinal-env-viewer-plugin-documentation-service");
const spinal_model_bmsnetwork_1 = require("spinal-model-bmsnetwork");
const ENDPOINT_BATCH_SIZE = 100;
const BMS_ENDPOINT_RELATIONS = [
    'hasEndPoint',
    spinal_model_bmsnetwork_1.SpinalBmsDevice.relationName,
    spinal_model_bmsnetwork_1.SpinalBmsEndpoint.relationName,
    spinal_model_bmsnetwork_1.SpinalBmsEndpointGroup.relationName,
];
async function getEndpointsInfo(spinalAPIMiddleware, profilId, dynamicId, includeDetails = false) {
    spinalAPIMiddleware.getGraph();
    const node = await spinalAPIMiddleware.load(dynamicId, profilId);
    // @ts-ignore
    spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(node);
    const endpoints = await spinal_env_viewer_graph_service_1.SpinalGraphService.findNodesByType(node.getId().get(), BMS_ENDPOINT_RELATIONS, spinal_model_bmsnetwork_1.SpinalBmsEndpoint.nodeTypeName);
    // the endpoints of a node are asked to the hub together, not one after the other
    return (0, consumeBatch_1.consumeBatch)(endpoints.map((endpoint) => async () => {
        //const realNode = SpinalGraphService.getRealNode(endpoint.id.get())
        const element = await endpoint.element.load();
        const currentValue = element.currentValue?.get();
        const unit = element.unit?.get();
        let saveTimeSeries = element.saveTimeSeries?.get();
        const hasTimeSeries = endpoint.getRelationNames().includes('hasTimeSeries');
        let controlValue = undefined;
        let timeSeriesMaxDay = undefined;
        if (includeDetails) {
            const controlValueAttribute = await spinal_env_viewer_plugin_documentation_service_1.attributeService.findAttributesByLabel(endpoint, 'controlValue');
            const maxDayAttribute = await spinal_env_viewer_plugin_documentation_service_1.attributeService.findAttributesByLabel(endpoint, 'timeSeries maxDay');
            if (controlValueAttribute) {
                controlValue = controlValueAttribute.value.get();
            }
            if (maxDayAttribute) {
                timeSeriesMaxDay = maxDayAttribute.value.get();
            }
            if (!saveTimeSeries) {
                saveTimeSeries = maxDayAttribute ? 1 : 0;
            }
        }
        const info = {
            dynamicId: endpoint._server_id,
            staticId: endpoint.getId().get(),
            name: endpoint.getName().get(),
            type: endpoint.getType().get(),
            currentValue: currentValue,
            unit: unit,
            saveTimeSeries: saveTimeSeries,
            hasTimeSeries: hasTimeSeries,
            timeseriesRetentionDays: timeSeriesMaxDay,
            controlValue: controlValue,
            lastUpdate: endpoint.info?.directModificationDate?.get(),
        };
        return info;
    }), ENDPOINT_BATCH_SIZE);
}
async function getEndpointsInfoFormat2(spinalAPIMiddleware, profilId, dynamicId) {
    spinalAPIMiddleware.getGraph();
    const node = await spinalAPIMiddleware.load(dynamicId, profilId);
    // @ts-ignore
    spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(node);
    const endpoints = await spinal_env_viewer_graph_service_1.SpinalGraphService.findNodesByType(node.getId().get(), BMS_ENDPOINT_RELATIONS, spinal_model_bmsnetwork_1.SpinalBmsEndpoint.nodeTypeName);
    return (0, consumeBatch_1.consumeBatch)(endpoints.map((endpoint) => async () => {
        const element = await endpoint.element.load();
        const currentValue = element.currentValue?.get();
        const unit = element.unit?.get();
        const info = {
            dynamicId: endpoint._server_id,
            staticId: endpoint.getId().get(),
            name: endpoint.getName().get(),
            type: endpoint.getType().get(),
            value: currentValue,
            unit: unit,
        };
        return info;
    }), ENDPOINT_BATCH_SIZE);
}
exports.default = getEndpointsInfo;
//# sourceMappingURL=getEndpointInfo.js.map