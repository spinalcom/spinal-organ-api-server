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

import { NetworkService } from 'spinal-model-bmsnetwork'
import { SpinalGraphService } from 'spinal-env-viewer-graph-service';
import type { SpinalContext, SpinalNode } from 'spinal-model-graph';
import type { ISpinalAPIMiddleware } from '../../interfaces';

export const NETWORK_CONTEXT_TYPE = 'Network';

let instance = null;
function getInstance(): NetworkService {
  if (instance === null) {
    instance = new NetworkService();
  }
  return instance;
}
export default getInstance

/**
 * The network context (type `Network`) the node really belongs to. A node can
 * also be in other contexts (groups, workflows...), so its first context is not it.
 */
export async function findNetworkContextOfNode(
  spinalAPIMiddleware: ISpinalAPIMiddleware,
  profileId: string,
  node: SpinalNode
): Promise<SpinalContext | undefined> {
  const graph = await spinalAPIMiddleware.getProfileGraph(profileId);
  const contexts = await graph.getChildren('hasContext');
  return contexts.find(
    (context): context is SpinalContext =>
      context.getType().get() === NETWORK_CONTEXT_TYPE &&
      node.belongsToContext(context as SpinalContext)
  );
}

/**
 * A NetworkService bound to a network context, for adding nodes under an existing
 * parent. Unlike the shared instance + init(), it keeps no state between requests
 * and creates nothing in the context ("NetworkVirtual" network).
 */
export function createNetworkServiceForContext(
  context: SpinalContext,
  parent: SpinalNode
): NetworkService {
  //@ts-ignore
  SpinalGraphService._addNode(context);
  //@ts-ignore
  SpinalGraphService._addNode(parent);
  const networkService = new NetworkService(false);
  // contextId is private in NetworkService, it is set by init() otherwise
  (networkService as unknown as { contextId: string }).contextId = context
    .getId()
    .get();
  return networkService;
}
