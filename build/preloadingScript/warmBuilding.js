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
exports.keepBuildingInMemory = keepBuildingInMemory;
exports.warmBuilding = warmBuilding;
const v8_1 = require("v8");
const spinal_env_viewer_graph_service_1 = require("spinal-env-viewer-graph-service");
const spinal_env_viewer_plugin_documentation_service_1 = require("spinal-env-viewer-plugin-documentation-service");
const constants_1 = require("spinal-env-viewer-context-geographic-service/build/constants");
const snapshotPreloader_1 = require("./snapshotPreloader");
// What the pages of a building read, and nothing else : the spatial tree with the objects of the 3D model, the
// groups of rooms and of equipment. The endpoints are left out on purpose : a node that is loaded is followed, the
// hub would send this program every value of every sensor.
const SPATIAL_RELATIONS = [
    constants_1.SITE_RELATION,
    constants_1.BUILDING_RELATION,
    constants_1.FLOOR_RELATION,
    constants_1.ZONE_RELATION,
    constants_1.ROOM_RELATION,
    constants_1.EQUIPMENT_RELATION,
    constants_1.REFERENCE_RELATION,
    `${constants_1.REFERENCE_RELATION}.ROOM`,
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
/** KEEP_BUILDING_IN_MEMORY=1 : off by default, the program then holds the whole building */
function keepBuildingInMemory(env = process.env) {
    return env.KEEP_BUILDING_IN_MEMORY?.trim() === '1';
}
function heapIsFull() {
    const { used_heap_size, heap_size_limit } = (0, v8_1.getHeapStatistics)();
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
async function warmBuilding(spinalAPIMiddleware, profileId, options = {}) {
    if (running)
        return null;
    running = true;
    const startedAt = Date.now();
    const stats = { nodes: 0, failed: 0, complete: true, durationMs: 0 };
    const idleDelay = options.idleDelay ?? spinalAPIMiddleware.config?.preload?.idleDelay ?? 2000;
    const isFull = options.isFull ?? heapIsFull;
    // false once there is no memory left for more
    const inBatches = async (items, load) => {
        for (let i = 0; i < items.length; i += BATCH_SIZE) {
            if (isFull())
                return false;
            await (0, snapshotPreloader_1.waitForIdle)(idleDelay);
            const results = await Promise.allSettled(items.slice(i, i + BATCH_SIZE).map(load));
            stats.failed += results.filter((r) => r.status === 'rejected').length;
            // the requests received meanwhile go first
            await new Promise((resolve) => setTimeout(resolve, PAUSE));
        }
        return true;
    };
    const seen = new Set();
    const loadTree = async (roots, relations) => {
        let level = roots;
        while (level.length) {
            level.forEach((node) => seen.add(node));
            const next = new Set();
            const complete = await inBatches(level, async (node) => {
                const names = node.getRelationNames().filter((name) => relations.includes(name));
                if (!names.length)
                    return;
                for (const child of await node.getChildren(names)) {
                    spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(child);
                    if (!seen.has(child))
                        next.add(child);
                }
            });
            if (!complete)
                return false;
            level = Array.from(next);
        }
        return true;
    };
    try {
        const graph = await spinalAPIMiddleware.getProfileGraph(profileId);
        const contexts = await graph.getChildren('hasContext');
        const ofType = (types) => contexts.filter((c) => types.includes(c.getType().get()));
        stats.complete =
            (await loadTree(ofType([constants_1.CONTEXT_TYPE]), SPATIAL_RELATIONS)) &&
                (await loadTree(ofType(GROUP_CONTEXT_TYPES), GROUP_RELATIONS)) &&
                (await inBatches(Array.from(seen).filter((node) => PLACED_TYPES.includes(node.getType().get())), (node) => spinal_env_viewer_plugin_documentation_service_1.serviceDocumentation.findOneAttributeInCategory(node, 'Spatial', 'XYZ center')));
        return stats;
    }
    finally {
        running = false;
        stats.nodes = seen.size;
        stats.durationMs = Date.now() - startedAt;
        console.log(`[building in memory] ${stats.nodes} nodes in ${Math.round(stats.durationMs / 1000)} s, ` +
            `${stats.failed} not read, ${Math.round(process.memoryUsage().rss / 1048576)} MB used` +
            (stats.complete ? '' : ' ; stopped before the end : not enough memory'));
    }
}
//# sourceMappingURL=warmBuilding.js.map