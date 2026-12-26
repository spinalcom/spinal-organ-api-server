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

import { consumeBatch } from './consumeBatch';
import { SpinalGraphService } from 'spinal-env-viewer-graph-service';
import { attributeService } from 'spinal-env-viewer-plugin-documentation-service';
import type { SpinalNode } from 'spinal-model-graph';
import type { ISpinalAPIMiddleware } from '../interfaces';
import type { EndPointNode } from '../routes/interface/EndPointNode';
import {
  SpinalBmsEndpoint,
  SpinalBmsDevice,
  SpinalBmsEndpointGroup,
} from 'spinal-model-bmsnetwork';

const ENDPOINT_BATCH_SIZE = 100;

const BMS_ENDPOINT_RELATIONS = [
  'hasEndPoint',
  SpinalBmsDevice.relationName,
  SpinalBmsEndpoint.relationName,
  SpinalBmsEndpointGroup.relationName,
];

async function getEndpointsInfo(
  spinalAPIMiddleware: ISpinalAPIMiddleware,
  profilId: string,
  dynamicId: number,
  includeDetails = false
): Promise<EndPointNode[] | undefined> {
  spinalAPIMiddleware.getGraph();
  const node: SpinalNode = await spinalAPIMiddleware.load(dynamicId, profilId);
  // @ts-ignore
  SpinalGraphService._addNode(node);
  const endpoints = await SpinalGraphService.findNodesByType(
    node.getId().get(),
    BMS_ENDPOINT_RELATIONS,
    SpinalBmsEndpoint.nodeTypeName
  );
  // the endpoints of a node are asked to the hub together, not one after the other
  return consumeBatch<EndPointNode>(endpoints.map((endpoint: SpinalNode<any>) => async () => {
    //const realNode = SpinalGraphService.getRealNode(endpoint.id.get())

    const element = await endpoint.element.load();
    const currentValue = element.currentValue?.get();
    const unit = element.unit?.get();
    let saveTimeSeries = element.saveTimeSeries?.get();

    const hasTimeSeries = endpoint.getRelationNames().includes('hasTimeSeries');
    let controlValue = undefined;
    let timeSeriesMaxDay = undefined;

    if (includeDetails) {
      const controlValueAttribute =
        await attributeService.findAttributesByLabel(endpoint, 'controlValue');
      const maxDayAttribute = await attributeService.findAttributesByLabel(
        endpoint,
        'timeSeries maxDay'
      );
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

    const info: any = {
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

async function getEndpointsInfoFormat2(
  spinalAPIMiddleware: ISpinalAPIMiddleware,
  profilId: string,
  dynamicId: number
): Promise<EndPointNode[] | undefined> {
  spinalAPIMiddleware.getGraph();
  const node: SpinalNode = await spinalAPIMiddleware.load(dynamicId, profilId);
  // @ts-ignore
  SpinalGraphService._addNode(node);
  const endpoints = await SpinalGraphService.findNodesByType(
    node.getId().get(),
    BMS_ENDPOINT_RELATIONS,
    SpinalBmsEndpoint.nodeTypeName
  );
  return consumeBatch<EndPointNode>(endpoints.map((endpoint: SpinalNode<any>) => async () => {
    const element = await endpoint.element.load();
    const currentValue = element.currentValue?.get();
    const unit = element.unit?.get();
    const info: EndPointNode = {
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

export { getEndpointsInfo, getEndpointsInfoFormat2 };
export default getEndpointsInfo;
