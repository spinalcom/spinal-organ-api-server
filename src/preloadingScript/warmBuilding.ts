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

import { getHeapStatistics } from 'v8';
import { SpinalNode } from 'spinal-model-graph';
import { SpinalGraphService } from 'spinal-env-viewer-graph-service';
import { serviceDocumentation } from 'spinal-env-viewer-plugin-documentation-service';
import {
  BUILDING_RELATION,
  CONTEXT_TYPE,
  EQUIPMENT_RELATION,
  FLOOR_RELATION,
  REFERENCE_RELATION,
  ROOM_RELATION,
  SITE_RELATION,
  ZONE_RELATION,
} from 'spinal-env-viewer-context-geographic-service/build/constants';
import type { ISpinalAPIMiddleware } from '../interfaces/ISpinalAPIMiddleware';
import { waitForIdle } from './snapshotPreloader';

// What the pages of a building read, and nothing else : the spatial tree with the objects of the 3D model, the
// groups of rooms and of equipment. The endpoints are left out on purpose : a node that is loaded is followed, the
// hub would send this program every value of every sensor.
const SPATIAL_RELATIONS = [
  SITE_RELATION,
  BUILDING_RELATION,
  FLOOR_RELATION,
  ZONE_RELATION,
  ROOM_RELATION,
  EQUIPMENT_RELATION,
  REFERENCE_RELATION,
  `${REFERENCE_RELATION}.ROOM`,
];
const GROUP_CONTEXT_TYPES = ['BIMObjectGroupContext', 'geographicRoomGroupContext'];
const GROUP_RELATIONS = ['hasCategory', 'hasGroup', 'groupHasBIMObject', 'groupHasgeographicRoom'];
/** the nodes whose position or area the pages show */
const PLACED_TYPES = ['geographicRoom', 'BIMObject'];

/** nodes read at the same time ; the requests of the users are waited for between two batches */
const BATCH_SIZE = 200;
/** share of the memory node may use above which nothing more is loaded */
const HEAP_LIMIT = 0.7;
const PAUSE = 20;

export interface IWarmBuildingStats {
  /** nodes of the building and of its groups now in memory */
  nodes: number;
  /** nodes whose children or attributes could not be read */
  failed: number;
  /** false when it stopped before the end, for lack of memory */
  complete: boolean;
  durationMs: number;
}

export interface IWarmBuildingOptions {
  /** ms without any request before a batch is loaded */
  idleDelay?: number;
  /** true when there is no room for more ; the memory of node by default */
  isFull?: () => boolean;
}

/** KEEP_BUILDING_IN_MEMORY=1 : off by default, the program then holds the whole building */
export function keepBuildingInMemory(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.KEEP_BUILDING_IN_MEMORY?.trim() === '1';
}

function heapIsFull(): boolean {
  const { used_heap_size, heap_size_limit } = getHeapStatistics();
  return used_heap_size > heap_size_limit * HEAP_LIMIT;
}

let running = false;

/**
 * Loads the building the profile sees, so that the first user of a page does not wait for the hub : the floors, the
 * rooms, the equipment, their groups and their positions. They stay in the FileSystem and the hub sends their
 * changes, as for any node a request loaded.
 *
 * It works in the gaps between the requests, and stops when the memory runs short : what is missing is loaded by the
 * requests, as without it.
 *
 * @return null when a run is already in progress
 */
export async function warmBuilding(
  spinalAPIMiddleware: ISpinalAPIMiddleware,
  profileId: string,
  options: IWarmBuildingOptions = {}
): Promise<IWarmBuildingStats | null> {
  if (running) return null;
  running = true;
  const startedAt = Date.now();
  const stats: IWarmBuildingStats = { nodes: 0, failed: 0, complete: true, durationMs: 0 };
  const idleDelay = options.idleDelay ?? spinalAPIMiddleware.config?.preload?.idleDelay ?? 2000;
  const isFull = options.isFull ?? heapIsFull;

  // false once there is no memory left for more
  const inBatches = async <T>(items: T[], load: (item: T) => Promise<unknown>): Promise<boolean> => {
    for (let i = 0; i < items.length; i += BATCH_SIZE) {
      if (isFull()) return false;
      await waitForIdle(idleDelay);
      const results = await Promise.allSettled(items.slice(i, i + BATCH_SIZE).map(load));
      stats.failed += results.filter((r) => r.status === 'rejected').length;
      // the requests received meanwhile go first
      await new Promise((resolve) => setTimeout(resolve, PAUSE));
    }
    return true;
  };

  const seen = new Set<SpinalNode<any>>();
  const loadTree = async (roots: SpinalNode<any>[], relations: string[]): Promise<boolean> => {
    let level = roots;
    while (level.length) {
      level.forEach((node) => seen.add(node));
      const next = new Set<SpinalNode<any>>();
      const complete = await inBatches(level, async (node) => {
        const names = node.getRelationNames().filter((name) => relations.includes(name));
        if (!names.length) return;
        for (const child of await node.getChildren(names)) {
          (SpinalGraphService as any)._addNode(child);
          if (!seen.has(child)) next.add(child);
        }
      });
      if (!complete) return false;
      level = Array.from(next);
    }
    return true;
  };

  try {
    const graph = await spinalAPIMiddleware.getProfileGraph(profileId);
    const contexts: SpinalNode<any>[] = await graph.getChildren('hasContext');
    const ofType = (types: string[]) => contexts.filter((c) => types.includes(c.getType().get()));

    stats.complete =
      (await loadTree(ofType([CONTEXT_TYPE]), SPATIAL_RELATIONS)) &&
      (await loadTree(ofType(GROUP_CONTEXT_TYPES), GROUP_RELATIONS)) &&
      (await inBatches(
        Array.from(seen).filter((node) => PLACED_TYPES.includes(node.getType().get())),
        (node) => serviceDocumentation.findOneAttributeInCategory(node, 'Spatial', 'XYZ center')
      ));
    return stats;
  } finally {
    running = false;
    stats.nodes = seen.size;
    stats.durationMs = Date.now() - startedAt;
    console.log(
      `[building in memory] ${stats.nodes} nodes in ${Math.round(stats.durationMs / 1000)} s, ` +
        `${stats.failed} not read, ${Math.round(process.memoryUsage().rss / 1048576)} MB used` +
        (stats.complete ? '' : ' ; stopped before the end : not enough memory')
    );
  }
}
