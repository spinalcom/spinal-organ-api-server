import { ISpinalAPIMiddleware } from '../interfaces';
import {
    SpinalNode,
    SpinalGraphService,
} from 'spinal-env-viewer-graph-service';

import { serviceDocumentation } from 'spinal-env-viewer-plugin-documentation-service';

type InventoryRequestInfo = {
    context?: string;
    contextId?: number;
    category?: string;
    categoryId?: number;
    groups?: string[];
    groupIds?: number[];
    includePosition?: boolean;
    includeArea?: boolean;
    onlyDynamicId?: boolean;
    includeUnassignedItems?: boolean;
    onlyCounts?: boolean;
};

function parseOptionalId(value: any): number | undefined {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) return Number(value);
    return undefined;
}

function parseOptionalIds(values: any): number[] | undefined {
    if (!Array.isArray(values)) return undefined;
    const ids = values.map(parseOptionalId).filter((id): id is number => id !== undefined);
    return ids.length > 0 ? ids : undefined;
}


async function getRoomInventory(
    spinalAPIMiddleware: ISpinalAPIMiddleware,
    profileId: string,
    groupContext: SpinalNode<any>,
    dynamicId: number,
    reqInfo: InventoryRequestInfo
) {

    const room: SpinalNode<any> = await spinalAPIMiddleware.load(dynamicId, profileId);
    //@ts-ignore
    SpinalGraphService._addNode(room);
    if (room.getType().get() !== "geographicRoom") {
        throw new Error("node is not of type geographicRoom");
    }

    const mapAdditionalInfo = new Map();

    if (groupContext.getType().get() !== 'BIMObjectGroupContext') {
        throw new Error("groupContext is not of type BIMObjectGroupContext");
    }

    const equipmentList: any[] = await room.getChildren("hasBimObject");



    const classifiedItems = await classifyItemsByGroup(equipmentList, groupContext, reqInfo, mapAdditionalInfo);
    return classifiedItems;
}

async function getBuildingInventory(
    spinalAPIMiddleware: ISpinalAPIMiddleware,
    profileId: string,
    groupContext: SpinalNode<any>,
    dynamicId: number,
    reqInfo: InventoryRequestInfo
) {
    const building: SpinalNode<any> = await spinalAPIMiddleware.load(dynamicId, profileId);
    //@ts-ignore
    SpinalGraphService._addNode(building);
    if (building.getType().get() !== "geographicBuilding") {
        throw new Error("node is not of type geographicBuilding");
    }

    // For building its faster to classify by the group context directly without going through floors and rooms
    return await classifyItemsByContext(groupContext, reqInfo);
}

// Counts the children of a node under a given relation name without loading them.
// Reads the count straight from the relation, like corseChildrenAndParentNode does.
function getRelationChildrenCount(node: SpinalNode<any>, relationName: string): number {
    for (const [, relationTypeMap] of node.children) {
        for (const [relName, relation] of relationTypeMap) {
            if (relName === relationName) return relation.getNbChildren();
        }
    }
    return 0;
}

// For the building scope, we walk the group context (context -> category -> group)
// instead of the spatial tree (floor -> room -> equipment), which avoids loading every
// room and equipment of the building.
// When reqInfo.onlyCounts is true we go one step further and never load the items either:
// each group only reports the number of items it holds (via getNbChildren). Otherwise the
// items are loaded and detailed like the other inventories.
async function classifyItemsByContext(groupContext: SpinalNode<any>, reqInfo: any) {
    const groupIds = parseOptionalIds(reqInfo.groupIds);
    const categoryId = parseOptionalId(reqInfo.categoryId);
    const onlyCounts = reqInfo.onlyCounts === true;

    const isRoomContext = groupContext.getType().get() === 'geographicRoomGroupContext';
    const groupToItemRelation = isRoomContext ? "groupHasgeographicRoom" : "groupHasBIMObject";
    if (!isRoomContext) {
        reqInfo.includeArea = false; // safety check, area is only relevant for rooms
    }

    const res = [];

    let categories: any[] = await groupContext.getChildren("hasCategory");
    if (categoryId !== undefined) {
        categories = categories.filter(e => e._server_id === categoryId);
    } else if (reqInfo.category) {
        categories = categories.filter(e => e.getName().get() === reqInfo.category);
    }

    for (const category of categories) {
        let groups: any[] = await category.getChildren("hasGroup");
        if (groupIds && groupIds.length > 0) {
            groups = groups.filter(e => groupIds.includes(e._server_id));
        } else if (reqInfo.groups && reqInfo.groups.length > 0) {
            groups = groups.filter(e => reqInfo.groups.includes(e.getName().get()));
        }

        for (const group of groups) {
            const groupEntry: any = {
                name: group.getName().get(),
                dynamicId: group._server_id,
                type: group.getType().get(),
                color: group.info.color?.get(),
                icon: group.info.icon?.get(),
            };

            if (onlyCounts) {
                groupEntry.itemsCount = getRelationChildrenCount(group, groupToItemRelation);
            } else {
                const items: any[] = await group.getChildren(groupToItemRelation);
                const groupItems = [];
                for (const item of items) {
                    const position = reqInfo.includePosition ? await getCoordinate(item) : undefined;
                    const area = reqInfo.includeArea ? await getArea(item) : undefined;
                    groupItems.push({
                        ...getDetail(item, reqInfo),
                        position,
                        area
                    });
                }
                groupEntry.groupItems = groupItems;
            }

            res.push(groupEntry);
        }
    }

    return res;
}

async function getFloorInventory(
    spinalAPIMiddleware: ISpinalAPIMiddleware,
    profileId: string,
    groupContext: SpinalNode<any>,
    dynamicId: number,
    reqInfo: InventoryRequestInfo
) {

    const floor: SpinalNode<any> = await spinalAPIMiddleware.load(dynamicId, profileId);
    //@ts-ignore
    SpinalGraphService._addNode(floor);
    if (floor.getType().get() !== "geographicFloor") {
        throw new Error("node is not of type geographicFloor");
    }

    const mapAdditionalInfo = new Map();

    const rooms = await floor.getChildren("hasGeographicRoom");

    if (groupContext.getType().get() === 'geographicRoomGroupContext') {
        const roomGroups = await groupsOfItemsOnHub(spinalAPIMiddleware, groupContext, reqInfo);
        return await classifyItemsByGroup(rooms, groupContext, reqInfo, mapAdditionalInfo, roomGroups);
    }

    reqInfo.includeArea = false; // safety check , area is only relevant for rooms

    // the hub's graph search when it has one: a few requests, not one per room and several per item
    const onHub = await floorItemsOnHub(spinalAPIMiddleware, rooms, groupContext, reqInfo, mapAdditionalInfo);
    if (onHub) return onHub;



    const equipmentList: any[] = [];

    for (const room of rooms) {
        const equipments = await room.getChildren("hasBimObject");
        for (const equipment of equipments) {
            const additionalInfo = {};
            additionalInfo['room'] = {
                dynamicId: room._server_id,
                name: room.getName().get()
            };
            mapAdditionalInfo.set(equipment._server_id, additionalInfo);
        }
        equipmentList.push(...equipments)

    }

    const classifiedItems = await classifyItemsByGroup(equipmentList, groupContext, reqInfo, mapAdditionalInfo);
    return classifiedItems;

}

async function cleanEmptyParentRelations(node: SpinalNode<any>) {
    const par = node.parents['groupHasBIMObject'];
    for (const pointeur of par) {
        try {
            await (await pointeur.ptr.load()).parent.ptr.load()
        }

        catch (e) {
            node._removeParent(pointeur)
        }
    }
    console.log("** Done **")
}

// groupsOfItem (graph search, groupsOfItemsOnHub): the groups of the category (and of reqInfo.groups / groupIds) that
// list each item, by item server id. Without it each item's groups are read from its parents, one item after the other
async function classifyItemsByGroup(itemList: SpinalNode<any>[], groupContext: SpinalNode<any>, reqInfo: any, mapAdditionalInfo, groupsOfItem?: Map<number, SpinalNode<any>[]>) {
    const groupIds = parseOptionalIds(reqInfo.groupIds);
    const categoryId = parseOptionalId(reqInfo.categoryId);
    const res = [];
    const assignedItemIds = new Set<number>();
    for (const item of itemList) {
        if (groupsOfItem) {
            // the graph search: the groups of the category listing this item, already filtered
            for (const parentGroup of groupsOfItem.get(item._server_id) ?? []) {
                await addItemToGroup(res, parentGroup, item, reqInfo, mapAdditionalInfo);
                assignedItemIds.add(item._server_id);
            }
            continue;
        }
        let parentGroups = groupContext.getType().get() === 'geographicRoomGroupContext' ? await item.getParentsInContext(groupContext, "groupHasgeographicRoom") : await item.getParentsInContext(groupContext, "groupHasBIMObject");
        if (groupIds && groupIds.length > 0) {
            parentGroups = parentGroups.filter(e => groupIds.includes(e._server_id));
        } else if (reqInfo.groups && reqInfo.groups.length > 0) {
            parentGroups = parentGroups.filter(e => reqInfo.groups.includes(e.getName().get()));
        }
        for (const parentGroup of parentGroups) {
            const parentCategories = await parentGroup.getParentsInContext(groupContext, "hasGroup");
            const parentCategory = categoryId !== undefined
                ? parentCategories.find(e => e._server_id === categoryId)
                : parentCategories.find(e => e.getName().get() === reqInfo.category);
            if (!parentCategory) continue;
            assignedItemIds.add(item._server_id);
            if (!res.find(e => e.name === parentGroup.getName().get())) {
                res.push({
                    name: parentGroup.getName().get(),
                    dynamicId: parentGroup._server_id,
                    type: parentGroup.getType().get(),
                    color: parentGroup.info.color?.get(),
                    icon: parentGroup.info.icon?.get(),
                    groupItems: []
                })
            }
            const group = res.find(e => e.name === parentGroup.getName().get());
            const additionalInfo = mapAdditionalInfo.get(item._server_id);
            const position = reqInfo.includePosition ? await getCoordinate(item) : undefined;
            const area = reqInfo.includeArea ? await getArea(item) : undefined;
            group.groupItems.push({
                ...getDetail(item, reqInfo),
                ...additionalInfo,
                position,
                area
            });


        }
    }

    if (reqInfo.includeUnassignedItems) {
        const unassignedItems = [];
        for (const item of itemList) {
            if (!assignedItemIds.has(item._server_id)) {
                const additionalInfo = mapAdditionalInfo.get(item._server_id);
                const position = reqInfo.includePosition ? await getCoordinate(item) : undefined;
                const area = reqInfo.includeArea ? await getArea(item) : undefined;
                unassignedItems.push({
                    ...getDetail(item, reqInfo),
                    ...additionalInfo,
                    position,
                    area
                });
            }
        }
        if (unassignedItems.length > 0) {
            res.push({
                name: 'unassignedItems',
                groupItems: unassignedItems
            });
        }
    }

    return res;
}

// the entry of the group in res (made at its first item), the item added to it: what the walk of
// classifyItemsByGroup does for each group of an item
async function addItemToGroup(res: any[], parentGroup: SpinalNode<any>, item: SpinalNode<any>, reqInfo: any, mapAdditionalInfo) {
    if (!res.find(e => e.name === parentGroup.getName().get())) {
        res.push({
            name: parentGroup.getName().get(),
            dynamicId: parentGroup._server_id,
            type: parentGroup.getType().get(),
            color: parentGroup.info.color?.get(),
            icon: parentGroup.info.icon?.get(),
            groupItems: []
        })
    }
    const group = res.find(e => e.name === parentGroup.getName().get());
    const additionalInfo = mapAdditionalInfo.get(item._server_id);
    const position = reqInfo.includePosition ? await getCoordinate(item) : undefined;
    const area = reqInfo.includeArea ? await getArea(item) : undefined;
    group.groupItems.push({
        ...getDetail(item, reqInfo),
        ...additionalInfo,
        position,
        area
    });
}

// Graph search on the hub (SpinalHub 4.6.6 alpha and later with spinal-core-connectorjs 2.8+, FileSystem.find_nodes):
// the server ids of the children of each root under one relation, all the searches sent at once. Undefined when the
// connector or the hub has no graph search (GraphSearchError 'unsupported'), refuses it, or a search was cut by the
// limit or the budget of the hub: the caller walks as before.
async function childIdsOnHub(spinalAPIMiddleware: ISpinalAPIMiddleware, roots: SpinalNode<any>[], relation: string): Promise<number[][] | undefined> {
    const conn: any = spinalAPIMiddleware.conn;
    if (!conn || typeof conn.find_nodes !== 'function') return undefined;
    try {
        const found: { ids: number[]; truncated: boolean }[] = await Promise.all(
            roots.map((root) => conn.find_nodes(root, { relations: [relation], maxDepth: 1, limit: 100000 }))
        );
        if (found.some((r) => r.truncated)) return undefined;
        // the root itself is at depth 0
        return found.map((r, i) => r.ids.filter((id) => id !== roots[i]._server_id));
    } catch (e) {
        return undefined;
    }
}

// The groups listing each item (by its server id), for the category and the groups of reqInfo, through the graph
// search: one search per group, all sent at once, in place of the parents of each item read one after the other.
// Read from the groups' lists: a parent link an item kept to a group that no longer lists it (which the walk followed)
// is not followed. Undefined: no graph search, the caller walks.
async function groupsOfItemsOnHub(spinalAPIMiddleware: ISpinalAPIMiddleware, groupContext: SpinalNode<any>, reqInfo: any): Promise<Map<number, SpinalNode<any>[]> | undefined> {
    const conn: any = spinalAPIMiddleware.conn;
    if (!conn || typeof conn.find_nodes !== 'function') return undefined;
    const groupIds = parseOptionalIds(reqInfo.groupIds);
    const categoryId = parseOptionalId(reqInfo.categoryId);
    const relation = groupContext.getType().get() === 'geographicRoomGroupContext' ? "groupHasgeographicRoom" : "groupHasBIMObject";
    // the categories the walk matches (by id, else by name; neither given: none, as the walk)
    const categories = (await groupContext.getChildren("hasCategory")).filter(e => categoryId !== undefined
        ? e._server_id === categoryId
        : e.getName().get() === reqInfo.category);
    const groupsOfItem = new Map<number, SpinalNode<any>[]>();
    for (const category of categories) {
        let groups: SpinalNode<any>[] = await category.getChildren("hasGroup");
        if (groupIds && groupIds.length > 0) {
            groups = groups.filter(e => groupIds.includes(e._server_id));
        } else if (reqInfo.groups && reqInfo.groups.length > 0) {
            groups = groups.filter(e => reqInfo.groups.includes(e.getName().get()));
        }
        const items = await childIdsOnHub(spinalAPIMiddleware, groups, relation);
        if (!items) return undefined;
        items.forEach((ids, i) => {
            for (const id of ids) {
                const list = groupsOfItem.get(id) ?? [];
                if (!list.includes(groups[i])) list.push(groups[i]);
                groupsOfItem.set(id, list);
            }
        });
    }
    return groupsOfItem;
}

// getFloorInventory for a BIMObject group context through the graph search: the items of each room and the groups
// listing them in a few requests, only the items that land in a group (or all of them with includeUnassignedItems)
// loaded. Same groups and items as the walk, in the order of the rooms. Undefined: no graph search, the caller walks.
async function floorItemsOnHub(spinalAPIMiddleware: ISpinalAPIMiddleware, rooms: SpinalNode<any>[], groupContext: SpinalNode<any>, reqInfo: any, mapAdditionalInfo) {
    const conn: any = spinalAPIMiddleware.conn;
    const perRoom = await childIdsOnHub(spinalAPIMiddleware, rooms, "hasBimObject");
    if (!perRoom) return undefined;
    const groupsOfItem = await groupsOfItemsOnHub(spinalAPIMiddleware, groupContext, reqInfo);
    if (!groupsOfItem) return undefined;
    const ids: number[] = [];
    perRoom.forEach((roomItems, i) => {
        for (const id of roomItems) {
            mapAdditionalInfo.set(id, { room: { dynamicId: rooms[i]._server_id, name: rooms[i].getName().get() } });
            ids.push(id);
        }
    });
    const wanted = [...new Set(ids.filter((id) => reqInfo.includeUnassignedItems || groupsOfItem.has(id)))];
    const loaded: (SpinalNode<any> | undefined)[] = await conn.load_ptrs(wanted);
    const byId = new Map<number, SpinalNode<any>>();
    wanted.forEach((id, i) => { if (loaded[i]) byId.set(id, loaded[i]); });
    const itemList = ids.map((id) => byId.get(id)).filter((n): n is SpinalNode<any> => n !== undefined);
    return await classifyItemsByGroup(itemList, groupContext, reqInfo, mapAdditionalInfo, groupsOfItem);
}

async function getCoordinate(equipment: SpinalNode<any>) {
    const coordinate = await serviceDocumentation.findOneAttributeInCategory(equipment, 'Spatial', 'XYZ center')
    if (coordinate === -1) return { x: null, y: null, z: null };

    const [x, y, z] = (coordinate.value.get() as string).split(';').map(Number);
    return { x, y, z };

}

function getDetail(obj: SpinalNode<any>, reqInfo?: any) {
    const infoObject = {
        staticId: reqInfo.onlyDynamicId ? undefined : obj.getId().get(),
        dynamicId: obj._server_id,
        name: reqInfo.onlyDynamicId ? undefined : obj.getName().get(),
        type: reqInfo.onlyDynamicId ? undefined : obj.getType().get(),
        dbid: reqInfo.onlyDynamicId ? undefined : obj.info.dbid?.get(),
        bimFileId: reqInfo.onlyDynamicId ? undefined : obj.info.bimFileId?.get(),
        color: reqInfo.onlyDynamicId ? undefined : obj.info.color?.get()
    };
    return infoObject;
}

async function getArea(room: SpinalNode<any>) {
    const areaAttribute = await serviceDocumentation.findOneAttributeInCategory(room, 'Spatial', 'area')
    if (areaAttribute === -1) return null;

    const area = areaAttribute.value.get();
    return area;
}

export { getBuildingInventory, getFloorInventory, getRoomInventory };
