"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getBuildingInventory = getBuildingInventory;
exports.getFloorInventory = getFloorInventory;
exports.getRoomInventory = getRoomInventory;
const consumeBatch_1 = require("./consumeBatch");
const spinal_env_viewer_graph_service_1 = require("spinal-env-viewer-graph-service");
const spinal_env_viewer_plugin_documentation_service_1 = require("spinal-env-viewer-plugin-documentation-service");
function parseOptionalId(value) {
    if (typeof value === "number" && Number.isFinite(value))
        return value;
    if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value)))
        return Number(value);
    return undefined;
}
function parseOptionalIds(values) {
    if (!Array.isArray(values))
        return undefined;
    const ids = values.map(parseOptionalId).filter((id) => id !== undefined);
    return ids.length > 0 ? ids : undefined;
}
// items asked to the hub at the same time, and groups (each one may hold thousands of items)
const ITEM_BATCH_SIZE = 200;
const GROUP_BATCH_SIZE = 20;
// Runs load on every item, batch by batch, and gives the results in the order of the items. Asked together, the hub
// answers a batch in one request ; one item after the other it was one request each.
function inBatches(items, load, size = ITEM_BATCH_SIZE) {
    return (0, consumeBatch_1.consumeBatch)(items.map((item) => () => load(item)), size);
}
async function getRoomInventory(spinalAPIMiddleware, profileId, groupContext, dynamicId, reqInfo) {
    const room = await spinalAPIMiddleware.load(dynamicId, profileId);
    //@ts-ignore
    spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(room);
    if (room.getType().get() !== "geographicRoom") {
        throw new Error("node is not of type geographicRoom");
    }
    const mapAdditionalInfo = new Map();
    if (groupContext.getType().get() !== 'BIMObjectGroupContext') {
        throw new Error("groupContext is not of type BIMObjectGroupContext");
    }
    const equipmentList = await room.getChildren("hasBimObject");
    const classifiedItems = await classifyItemsByGroup(equipmentList, groupContext, reqInfo, mapAdditionalInfo);
    return classifiedItems;
}
async function getBuildingInventory(spinalAPIMiddleware, profileId, groupContext, dynamicId, reqInfo) {
    const building = await spinalAPIMiddleware.load(dynamicId, profileId);
    //@ts-ignore
    spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(building);
    if (building.getType().get() !== "geographicBuilding") {
        throw new Error("node is not of type geographicBuilding");
    }
    // For building its faster to classify by the group context directly without going through floors and rooms
    return await classifyItemsByContext(groupContext, reqInfo);
}
// Counts the children of a node under a given relation name without loading them.
// Reads the count straight from the relation, like corseChildrenAndParentNode does.
function getRelationChildrenCount(node, relationName) {
    for (const [, relationTypeMap] of node.children) {
        for (const [relName, relation] of relationTypeMap) {
            if (relName === relationName)
                return relation.getNbChildren();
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
async function classifyItemsByContext(groupContext, reqInfo) {
    const groupIds = parseOptionalIds(reqInfo.groupIds);
    const categoryId = parseOptionalId(reqInfo.categoryId);
    const onlyCounts = reqInfo.onlyCounts === true;
    const isRoomContext = groupContext.getType().get() === 'geographicRoomGroupContext';
    const groupToItemRelation = isRoomContext ? "groupHasgeographicRoom" : "groupHasBIMObject";
    if (!isRoomContext) {
        reqInfo.includeArea = false; // safety check, area is only relevant for rooms
    }
    const res = [];
    let categories = await groupContext.getChildren("hasCategory");
    if (categoryId !== undefined) {
        categories = categories.filter(e => e._server_id === categoryId);
    }
    else if (reqInfo.category) {
        categories = categories.filter(e => e.getName().get() === reqInfo.category);
    }
    const groupsOfCategories = await inBatches(categories, async (category) => {
        const groups = await category.getChildren("hasGroup");
        if (groupIds && groupIds.length > 0) {
            return groups.filter(e => groupIds.includes(e._server_id));
        }
        else if (reqInfo.groups && reqInfo.groups.length > 0) {
            return groups.filter(e => reqInfo.groups.includes(e.getName().get()));
        }
        return groups;
    });
    const groups = groupsOfCategories.flat();
    const itemsOfGroups = onlyCounts
        ? []
        : await inBatches(groups, (group) => group.getChildren(groupToItemRelation), GROUP_BATCH_SIZE);
    const extras = await getExtras(itemsOfGroups.flat(), reqInfo);
    groups.forEach((group, i) => {
        const groupEntry = {
            name: group.getName().get(),
            dynamicId: group._server_id,
            type: group.getType().get(),
            color: group.info.color?.get(),
            icon: group.info.icon?.get(),
        };
        if (onlyCounts) {
            groupEntry.itemsCount = getRelationChildrenCount(group, groupToItemRelation);
        }
        else {
            groupEntry.groupItems = itemsOfGroups[i].map((item) => ({
                ...getDetail(item, reqInfo),
                ...extras(item)
            }));
        }
        res.push(groupEntry);
    });
    return res;
}
async function getFloorInventory(spinalAPIMiddleware, profileId, groupContext, dynamicId, reqInfo) {
    const floor = await spinalAPIMiddleware.load(dynamicId, profileId);
    //@ts-ignore
    spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(floor);
    if (floor.getType().get() !== "geographicFloor") {
        throw new Error("node is not of type geographicFloor");
    }
    const mapAdditionalInfo = new Map();
    const rooms = await floor.getChildren("hasGeographicRoom");
    if (groupContext.getType().get() === 'geographicRoomGroupContext') {
        return await classifyItemsByGroup(rooms, groupContext, reqInfo, mapAdditionalInfo);
    }
    reqInfo.includeArea = false; // safety check , area is only relevant for rooms
    const equipmentList = [];
    const equipmentsOfRooms = await inBatches(rooms, (room) => room.getChildren("hasBimObject"));
    for (const [i, room] of rooms.entries()) {
        const equipments = equipmentsOfRooms[i];
        for (const equipment of equipments) {
            const additionalInfo = {};
            additionalInfo['room'] = {
                dynamicId: room._server_id,
                name: room.getName().get()
            };
            mapAdditionalInfo.set(equipment._server_id, additionalInfo);
        }
        equipmentList.push(...equipments);
    }
    const classifiedItems = await classifyItemsByGroup(equipmentList, groupContext, reqInfo, mapAdditionalInfo);
    return classifiedItems;
}
async function cleanEmptyParentRelations(node) {
    const par = node.parents['groupHasBIMObject'];
    for (const pointeur of par) {
        try {
            await (await pointeur.ptr.load()).parent.ptr.load();
        }
        catch (e) {
            node._removeParent(pointeur);
        }
    }
    console.log("** Done **");
}
async function classifyItemsByGroup(itemList, groupContext, reqInfo, mapAdditionalInfo) {
    const groupIds = parseOptionalIds(reqInfo.groupIds);
    const categoryId = parseOptionalId(reqInfo.categoryId);
    const res = [];
    // 1. the groups of every item, in the category asked for
    const isRoomContext = groupContext.getType().get() === 'geographicRoomGroupContext';
    const groupToItemRelation = isRoomContext ? "groupHasgeographicRoom" : "groupHasBIMObject";
    const inCategory = new Map(); // a group holds many items : its category is read once
    const isInCategory = (group) => {
        let found = inCategory.get(group);
        if (!found) {
            found = group.getParentsInContext(groupContext, "hasGroup").then((categories) => categories.some(e => categoryId !== undefined
                ? e._server_id === categoryId
                : e.getName().get() === reqInfo.category));
            inCategory.set(group, found);
        }
        return found;
    };
    const groupsOfItems = await inBatches(itemList, async (item) => {
        let parentGroups = await item.getParentsInContext(groupContext, groupToItemRelation);
        if (groupIds && groupIds.length > 0) {
            parentGroups = parentGroups.filter(e => groupIds.includes(e._server_id));
        }
        else if (reqInfo.groups && reqInfo.groups.length > 0) {
            parentGroups = parentGroups.filter(e => reqInfo.groups.includes(e.getName().get()));
        }
        const kept = await Promise.all(parentGroups.map(isInCategory));
        return parentGroups.filter((_, i) => kept[i]);
    });
    // 2. what is asked for with the items of the answer
    const assigned = new Set();
    itemList.forEach((item, i) => { if (groupsOfItems[i].length > 0)
        assigned.add(item._server_id); });
    const extras = await getExtras(reqInfo.includeUnassignedItems ? itemList : itemList.filter(item => assigned.has(item._server_id)), reqInfo);
    const describe = (item) => ({
        ...getDetail(item, reqInfo),
        ...mapAdditionalInfo.get(item._server_id),
        ...extras(item)
    });
    // 3. the answer, in the order of the items
    const groupsByName = new Map();
    itemList.forEach((item, i) => {
        for (const parentGroup of groupsOfItems[i]) {
            const name = parentGroup.getName().get();
            let group = groupsByName.get(name);
            if (!group) {
                group = {
                    name,
                    dynamicId: parentGroup._server_id,
                    type: parentGroup.getType().get(),
                    color: parentGroup.info.color?.get(),
                    icon: parentGroup.info.icon?.get(),
                    groupItems: []
                };
                groupsByName.set(name, group);
                res.push(group);
            }
            group.groupItems.push(describe(item));
        }
    });
    if (reqInfo.includeUnassignedItems) {
        const unassignedItems = itemList.filter(item => !assigned.has(item._server_id)).map(describe);
        if (unassignedItems.length > 0) {
            res.push({
                name: 'unassignedItems',
                groupItems: unassignedItems
            });
        }
    }
    return res;
}
// The position and the area of items when they are asked for, loaded together ; gives them item by item.
async function getExtras(items, reqInfo) {
    const unique = reqInfo.includePosition || reqInfo.includeArea ? Array.from(new Set(items)) : [];
    const loaded = await inBatches(unique, async (item) => {
        const [position, area] = await Promise.all([
            reqInfo.includePosition ? getCoordinate(item) : undefined,
            reqInfo.includeArea ? getArea(item) : undefined
        ]);
        return { position, area };
    });
    const byItem = new Map(unique.map((item, i) => [item, loaded[i]]));
    return (item) => {
        const { position, area } = byItem.get(item) || { position: undefined, area: undefined };
        // a copy : the same item may be in several groups of the answer
        return { position: position && { ...position }, area };
    };
}
async function getCoordinate(equipment) {
    const coordinate = await spinal_env_viewer_plugin_documentation_service_1.serviceDocumentation.findOneAttributeInCategory(equipment, 'Spatial', 'XYZ center');
    if (coordinate === -1)
        return { x: null, y: null, z: null };
    const [x, y, z] = coordinate.value.get().split(';').map(Number);
    return { x, y, z };
}
function getDetail(obj, reqInfo) {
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
async function getArea(room) {
    const areaAttribute = await spinal_env_viewer_plugin_documentation_service_1.serviceDocumentation.findOneAttributeInCategory(room, 'Spatial', 'area');
    if (areaAttribute === -1)
        return null;
    const area = areaAttribute.value.get();
    return area;
}
//# sourceMappingURL=getInventory.js.map