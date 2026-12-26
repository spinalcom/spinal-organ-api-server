"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getEquipmentStaticDetailsInfo = getEquipmentStaticDetailsInfo;
exports.getRoomStaticDetailsInfo = getRoomStaticDetailsInfo;
exports.getFloorStaticDetailsInfo = getFloorStaticDetailsInfo;
exports.getBuildingStaticDetailsInfo = getBuildingStaticDetailsInfo;
const spinal_env_viewer_graph_service_1 = require("spinal-env-viewer-graph-service");
const spinal_env_viewer_plugin_documentation_service_1 = require("spinal-env-viewer-plugin-documentation-service");
const spinal_env_viewer_plugin_control_endpoint_service_1 = require("spinal-env-viewer-plugin-control-endpoint-service");
const spinal_model_bmsnetwork_1 = require("spinal-model-bmsnetwork");
const getEndpointInfo_1 = require("./getEndpointInfo");
const ENDPOINT_RELATIONS = [
    'hasBmsEndpoint',
    'hasBmsDevice',
    'hasBmsEndpointGroup',
    'hasEndPoint',
];
async function getBuildingStaticDetailsInfo(spinalAPIMiddleware, profileId, buildingId) {
    const building = await spinalAPIMiddleware.load(buildingId, profileId);
    //@ts-ignore
    spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(building);
    if (building.getType().get() === 'geographicBuilding') {
        const [allNodesControlesEndpoints, allEndpoints, CategorieAttributsList] = await Promise.all([
            getNodeControlEndpoints(building),
            (0, getEndpointInfo_1.getEndpointsInfoFormat2)(spinalAPIMiddleware, profileId, buildingId),
            getAttributes(building),
        ]);
        const info = {
            dynamicId: building._server_id,
            staticId: building.getId().get(),
            name: building.getName().get(),
            type: building.getType().get(),
            attributsList: CategorieAttributsList,
            controlEndpoint: allNodesControlesEndpoints,
            endpoints: allEndpoints,
        };
        return info;
    }
    else {
        throw 'node is not of type geographic floor';
    }
}
async function getEquipmentStaticDetailsInfo(spinalAPIMiddleware, profileId, equipementId) {
    const equipment = await spinalAPIMiddleware.load(equipementId, profileId);
    //@ts-ignore
    spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(equipment);
    if (equipment.getType().get() === 'BIMObject') {
        const [allNodesControlesEndpoints, allEndpoints, CategorieAttributsList, groupParents,] = await Promise.all([
            getNodeControlEndpoints(equipment),
            (0, getEndpointInfo_1.getEndpointsInfoFormat2)(spinalAPIMiddleware, profileId, equipementId),
            getAttributes(equipment),
            getEquipmentGroupParent(equipment),
        ]);
        let revitCategory = '';
        const revitFamily = '';
        const revitType = '';
        const categories_bimObjects = await equipment.getChildren(spinal_env_viewer_plugin_documentation_service_1.NODE_TO_CATEGORY_RELATION);
        for (const categorie of categories_bimObjects) {
            if (categorie.getName().get() === 'default') {
                const attributs_bimObjects = (await categorie.element.load()).get();
                for (const child of attributs_bimObjects) {
                    if (child.label === 'revit_category') {
                        revitCategory = child.value;
                        break;
                    }
                }
            }
        }
        const info = {
            dynamicId: equipment._server_id,
            staticId: equipment.getId().get(),
            name: equipment.getName().get(),
            type: equipment.getType().get(),
            bimFileId: equipment.info.bimFileId?.get(),
            version: equipment.info.version?.get(),
            externalId: equipment.info.externalId?.get(),
            dbid: equipment.info.dbid?.get(),
            default_attributs: {
                revitCategory: revitCategory,
                revitFamily: revitFamily,
                revitType: revitType,
            },
            attributsList: CategorieAttributsList,
            controlEndpoint: allNodesControlesEndpoints,
            endpoints: allEndpoints,
            groupParents: groupParents,
        };
        return info;
    }
    else {
        throw 'node is not of type BIMObject';
    }
}
async function getFloorStaticDetailsInfo(spinalAPIMiddleware, profileId, floorId) {
    const floor = await spinalAPIMiddleware.load(floorId, profileId);
    //@ts-ignore
    spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(floor);
    if (floor.getType().get() === 'geographicFloor') {
        const [allNodesControlesEndpoints, allEndpoints, CategorieAttributsList] = await Promise.all([
            getNodeControlEndpoints(floor),
            (0, getEndpointInfo_1.getEndpointsInfoFormat2)(spinalAPIMiddleware, profileId, floorId),
            getAttributes(floor),
        ]);
        const info = {
            dynamicId: floor._server_id,
            staticId: floor.getId().get(),
            name: floor.getName().get(),
            type: floor.getType().get(),
            attributsList: CategorieAttributsList,
            controlEndpoint: allNodesControlesEndpoints,
            endpoints: allEndpoints,
        };
        return info;
    }
    else {
        throw 'node is not of type geographic floor';
    }
}
async function getRoomStaticDetailsInfo(spinalAPIMiddleware, profileId, roomId) {
    const room = await spinalAPIMiddleware.load(roomId, profileId);
    //@ts-ignore
    spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(room);
    if (room.getType().get() === 'geographicRoom') {
        const [allNodesControlesEndpoints, allEndpoints, equipements, CategorieAttributsList, groupParents,] = await Promise.all([
            getNodeControlEndpoints(room),
            (0, getEndpointInfo_1.getEndpointsInfoFormat2)(spinalAPIMiddleware, profileId, roomId),
            getRoomBimObject(room),
            getAttributes(room),
            getRoomParent(room),
        ]);
        const info = {
            dynamicId: room._server_id,
            staticId: room.getId().get(),
            name: room.getName().get(),
            type: room.getType().get(),
            bimFileId: room.info.bimFileId?.get(),
            dbid: room.info.dbid?.get(),
            color: room.info.color?.get(),
            attributsList: CategorieAttributsList,
            controlEndpoint: allNodesControlesEndpoints,
            endpoints: allEndpoints,
            bimObjects: equipements,
            groupParents: groupParents,
        };
        return info;
    }
    else {
        throw 'node is not of type geographic room';
    }
}
async function getRoomParent(room) {
    //console.log("room",room);
    const parents = await room.getParents([
        'hasGeographicRoom',
        'groupHasgeographicRoom',
    ]);
    const groupParents = [];
    for (const parent of parents) {
        if (!(parent.info.type.get() === 'RoomContext')) {
            const info = {
                dynamicId: parent._server_id,
                staticId: parent.info.id.get(),
                name: parent.info.name.get(),
                type: parent.info.type.get(),
            };
            groupParents.push(info);
        }
    }
    return groupParents;
}
async function getEquipmentGroupParent(node) {
    // the nodes themselves : SpinalGraphService.getParents also describes each parent with the ids of all its children
    const parents = await node.getParents(['hasBimObject', 'groupHasBIMObject']);
    const groupParents = [];
    for (const parent of parents) {
        if (!(parent instanceof spinal_env_viewer_graph_service_1.SpinalNode))
            continue;
        //@ts-ignore
        spinal_env_viewer_graph_service_1.SpinalGraphService._addNode(parent);
        if (!(parent.info.type.get() === 'RoomContext')) {
            groupParents.push({
                dynamicId: parent._server_id,
                staticId: parent.info.id.get(),
                name: parent.info.name.get(),
                type: parent.info.type.get(),
            });
        }
    }
    return groupParents;
}
async function getAttributes(room) {
    try {
        const categories = await room.getChildren(spinal_env_viewer_plugin_documentation_service_1.NODE_TO_CATEGORY_RELATION);
        const promises = categories.map(async (child) => {
            const attributs = await child.element.load();
            const attributes = [];
            for (const attribute of attributs) {
                const attrib = attribute.get();
                attributes.push({ ...attrib, dynamicId: attribute._server_id });
            }
            return {
                dynamicId: child._server_id,
                staticId: child.getId().get(),
                name: child.getName().get(),
                type: child.getType().get(),
                attributs: attributes,
            };
        });
        return Promise.all(promises);
    }
    catch (error) {
        console.error('Failed to get attributes for node :', room.getName().get(), ' ', error);
        return [];
    }
}
async function getEndpoints(node) {
    let res = [];
    const children = await node.getChildren(ENDPOINT_RELATIONS);
    for (const child of children) {
        if (child.info.type.get() === 'BmsEndpoint') {
            res.push(child);
        }
        else {
            res = res.concat(await getEndpoints(child));
        }
    }
    return res;
}
// async function getEndpointsInfo(node: SpinalNode<any>) {
//   const endpoints = await getEndpoints(node);
//   const endpointsInfo = await endpoints.map(async (el) => {
//     const element = await el.element.load();
//     return {
//       dynamicId: el._server_id,
//       staticId: el.getId().get(),
//       name: el.getName().get(),
//       type: el.getType().get(),
//       value: element.currentValue?.get(),
//     };
//   });
//   return Promise.all(endpointsInfo);
// }
async function getNodeControlEndpoints(node) {
    const devices = await node.getChildren([spinal_model_bmsnetwork_1.SpinalBmsDevice.relationName]);
    // profiles of the node itself, then those of the BMS devices directly under it
    const profils = (await Promise.all([node, ...devices].map((n) => n.getChildren([spinal_env_viewer_plugin_control_endpoint_service_1.spinalControlPointService.ROOM_TO_CONTROL_GROUP])))).flat();
    const promises = profils.map(async (profile) => {
        const result = await profile.getChildren([spinal_model_bmsnetwork_1.SpinalBmsEndpoint.relationName]);
        const endpoints = await result.map(async (endpoint) => {
            const element = await endpoint.element.load();
            let category;
            if (element.type.get() === 'Temperature' ||
                element.type.get() === 'Hygrometry' ||
                element.type.get() === 'Power' ||
                element.type.get() === 'Occupation' ||
                element.type.get() === 'Light') {
                category = 'Measure';
            }
            else if (element.type.get() === 'Alarm') {
                category = 'Alarm';
            }
            else if (element.type.get() === 'Consigne') {
                category = 'Command';
            }
            else {
                category = 'Other';
            }
            // var currentValue = element.currentValue.get();
            return {
                dynamicId: endpoint._server_id,
                staticId: endpoint.info.id.get(),
                name: element.name.get(),
                unit: element.unit?.get(),
                value: element.currentValue?.get(),
                category: category,
            };
        });
        return {
            profileName: profile.info.name.get(),
            endpoints: await Promise.all(endpoints),
        };
    });
    return Promise.all(promises);
}
async function getRoomBimObject(room) {
    // const equipements: IEquipmentInfo[] = [];
    const bimObjects = await room.getChildren('hasBimObject');
    let revitCategory = '';
    const revitFamily = '';
    const revitType = '';
    const promises = bimObjects.map(async (child) => {
        // attributs BIMObject
        const categories_bimObjects = await child.getChildren(spinal_env_viewer_plugin_documentation_service_1.NODE_TO_CATEGORY_RELATION);
        for (const categorie of categories_bimObjects) {
            if (categorie.getName().get() === 'default') {
                const attributs_bimObjects = (await categorie.element.load()).get();
                for (const child of attributs_bimObjects) {
                    if (child.label === 'revit_category') {
                        revitCategory = child.value;
                        break;
                    }
                }
            }
        }
        return {
            dynamicId: child._server_id,
            staticId: child.getId().get(),
            name: child.getName().get(),
            type: child.getType().get(),
            bimFileId: child.info.bimFileId?.get(),
            version: child.info.version?.get(),
            externalId: child.info.externalId?.get(),
            dbid: child.info.dbid?.get(),
            default_attributs: {
                revitCategory: revitCategory,
                revitFamily: revitFamily,
                revitType: revitType,
            },
        };
    });
    return Promise.all(promises);
}
//# sourceMappingURL=getStaticDetailsInfo.js.map