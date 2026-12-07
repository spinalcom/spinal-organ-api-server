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
function routes(logger, app, spinalAPIMiddleware) {
    //contexts routes
    require("./contexts/contextList")(logger, app, spinalAPIMiddleware);
    require("./contexts/contextTree")(logger, app, spinalAPIMiddleware);
    require("./contexts/contextTreeDepth")(logger, app, spinalAPIMiddleware);
    require("./contexts/contextNodeTypeList")(logger, app, spinalAPIMiddleware);
    require("./contexts/contextNodesOfType")(logger, app, spinalAPIMiddleware);
    // require('./contexts/geographicContext')(logger, app, spinalAPIMiddleware);
    //nodes routes in specific context
    require("./contexts/nodeTreeInContext")(logger, app, spinalAPIMiddleware);
    require("./contexts/contextNodeTypeListOfNode")(logger, app, spinalAPIMiddleware);
    require("./contexts/contextNodesOfTypeFornode")(logger, app, spinalAPIMiddleware);
    require("./contexts/findInContext")(logger, app, spinalAPIMiddleware);
    require("./contexts/contextFindNodeByDate")(logger, app, spinalAPIMiddleware);
    //nodes routes
    require("./nodes/node")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeCreate")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeDelete")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeDeleteFile")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeDeleteSmart")(logger, app, spinalAPIMiddleware);
    require("./nodes/readNodeMultiple")(logger, app, spinalAPIMiddleware);
    require("./nodes/relationChildrenNode")(logger, app, spinalAPIMiddleware);
    require("./nodes/relationParentNode")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeChildren")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeChildrenSpecificRelations")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeChildrenSpecificRelationsMultiple")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeChildrenInContextSpecificRelations")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeChildrenInContextSpecificRelationsMultiple")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeParentsSpecificRelations")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeParentsSpecificRelationsMultiple")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeParentInContextSpecificRelations")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeParentInContextSpecificRelationsMultiple")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeParents")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeEndPointList")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeEndPointListMultiple")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeControlEndPointList")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeControlEndPointListMultiple")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeTicketList")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeTicketListMultiple")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeNoteList")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeFileList")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeUploadFile")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeDownloadFile")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeEventList")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeEventListMultiple")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeContextPosition")(logger, app, spinalAPIMiddleware);
    // require('./nodes/findInContext')(logger, app, spinalAPIMiddleware);
    require("./nodes/testUploadFileBase64")(logger, app, spinalAPIMiddleware);
    //attributs routes
    require("./attributs/attributList")(logger, app, spinalAPIMiddleware);
    require("./attributs/attributListMultiple")(logger, app, spinalAPIMiddleware);
    require("./attributs/updateAttributeMultiple")(logger, app, spinalAPIMiddleware);
    require("./attributs/createAttribut")(logger, app, spinalAPIMiddleware);
    require("./attributs/updateAttribute")(logger, app, spinalAPIMiddleware);
    require("./attributs/deleteAttribute")(logger, app, spinalAPIMiddleware);
    //categories routes
    require("./categoriesAttributs/categoriesList")(logger, app, spinalAPIMiddleware);
    require("./categoriesAttributs/createCategory")(logger, app, spinalAPIMiddleware);
    require("./categoriesAttributs/deleteCategoryById")(logger, app, spinalAPIMiddleware);
    require("./categoriesAttributs/updateCategoryById")(logger, app, spinalAPIMiddleware);
    require("./categoriesAttributs/readCategoryById")(logger, app, spinalAPIMiddleware);
    require("./categoriesAttributs/deleteCategoryByName")(logger, app, spinalAPIMiddleware);
    require("./categoriesAttributs/updateCategoryByName")(logger, app, spinalAPIMiddleware);
    require("./categoriesAttributs/readCategoryByName")(logger, app, spinalAPIMiddleware);
    require("./categoriesAttributs/readCategoryByNameMultiple")(logger, app, spinalAPIMiddleware);
    require("./categoriesAttributs/readCategoriesByNameMultiple")(logger, app, spinalAPIMiddleware);
    // scenes routes
    require("./BIM/scenes/list")(logger, app, spinalAPIMiddleware);
    require("./BIM/scenes/default")(logger, app, spinalAPIMiddleware);
    require("./BIM/scenes/item")(logger, app, spinalAPIMiddleware);
    require("./BIM/bimFileContext")(logger, app, spinalAPIMiddleware);
    require("./BIM/viewer/viewer")(logger, app, spinalAPIMiddleware);
    require("./BIM/getBimObjectsInfo")(logger, app, spinalAPIMiddleware);
    // tickets routes
    require("./tickets/workflows/createWorkflow")(logger, app, spinalAPIMiddleware);
    require("./tickets/workflows/deleteWorkflow")(logger, app, spinalAPIMiddleware);
    require("./tickets/workflows/updateWorkflow")(logger, app, spinalAPIMiddleware);
    require("./tickets/workflows/readWorkflow")(logger, app, spinalAPIMiddleware);
    require("./tickets/workflows/workflowList")(logger, app, spinalAPIMiddleware);
    require("./tickets/workflows/workflowTree")(logger, app, spinalAPIMiddleware);
    require("./tickets/workflows/workflowTypeList")(logger, app, spinalAPIMiddleware);
    require("./tickets/workflows/findNodeInWorkflow")(logger, app, spinalAPIMiddleware);
    require("./tickets/workflows/readNodeInWorkflow")(logger, app, spinalAPIMiddleware);
    require("./tickets/process/processList")(logger, app, spinalAPIMiddleware);
    require("./tickets/process/createProcess")(logger, app, spinalAPIMiddleware);
    require("./tickets/process/deleteProcess")(logger, app, spinalAPIMiddleware);
    require("./tickets/process/updateProcess")(logger, app, spinalAPIMiddleware);
    require("./tickets/steps/stepsListFromProcess")(logger, app, spinalAPIMiddleware);
    require("./tickets/steps/createStep")(logger, app, spinalAPIMiddleware);
    require("./tickets/steps/deleteStep")(logger, app, spinalAPIMiddleware);
    require("./tickets/steps/updateStep")(logger, app, spinalAPIMiddleware);
    // require('./tickets/tickets/ticketList')(logger, app, spinalAPIMiddleware);
    require("./tickets/tickets/createTicket")(logger, app, spinalAPIMiddleware);
    require("./tickets/tickets/ticketNextStep")(logger, app, spinalAPIMiddleware);
    require("./tickets/tickets/ticketPreviousStep")(logger, app, spinalAPIMiddleware);
    require("./tickets/tickets/ticketAddNote")(logger, app, spinalAPIMiddleware);
    require("./tickets/tickets/ticketAddDoc")(logger, app, spinalAPIMiddleware);
    require("./tickets/tickets/ticketUnarchive")(logger, app, spinalAPIMiddleware);
    require("./tickets/tickets/ticketArchive")(logger, app, spinalAPIMiddleware);
    require("./tickets/tickets/readTicket")(logger, app, spinalAPIMiddleware);
    require("./tickets/tickets/readTicketMultiple")(logger, app, spinalAPIMiddleware);
    require("./tickets/tickets/ticketChangeProcess")(logger, app, spinalAPIMiddleware);
    require("./tickets/tickets/ticketChangeWorkflow")(logger, app, spinalAPIMiddleware);
    require("./tickets/tickets/ticketChangeNode")(logger, app, spinalAPIMiddleware);
    require("./tickets/tickets/ticketUpdate")(logger, app, spinalAPIMiddleware);
    require("./tickets/tickets/ticketMoveToStep")(logger, app, spinalAPIMiddleware);
    require("./tickets/tickets/ticketFindEntity")(logger, app, spinalAPIMiddleware);
    require("./tickets/tickets/ticketEventList")(logger, app, spinalAPIMiddleware);
    require("./tickets/tickets/ticketCreateEvent")(logger, app, spinalAPIMiddleware);
    //endPoints routes
    require("./IoTNetwork/IoTNetworkContext/IoTNetworkList")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/IoTNetworkContext/createIotNetwork")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/IoTNetworkContext/deleteIoTNetwork")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/IoTNetworkContext/updateIoTNetwork")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/IoTNetworkContext/IoTNetworkTree")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/IoTNetworkContext/findNodeInIoTNetwork")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/IoTNetworkContext/readNodeInIoTNetwork")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/IoTNetworkContext/IoTNetworkTypeList")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/BmsNetwork/createBmsNetwork")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/BmsNetwork/bmsNetworkList")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/BmsNetwork/deleteBmsNetwork")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/BmsNetwork/updateBmsNetwork")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/device/deviceList")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/device/createDevice")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/device/deleteDevice")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/device/updateDevice")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/endPoint/createEndPoint")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/endPoint/endointList")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/endPoint/endpointAttributs")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/endPoint/readEndPointCurrentValue")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/endPoint/readEndPointCurrentValueMultiple")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/endPoint/updateEndPointCurrentValue")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/timeSeries/readTimeSeries")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/timeSeries/readTimeSeriesMultiple")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/timeSeries/readTimeSeriesFrom Last24H")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/timeSeries/readTimeSeriesFromLast24HMultiple")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/timeSeries/readTimeSeriesCurrentDay")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/timeSeries/readTimeSeriesCurrentDayMultiple")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/timeSeries/readTimeSeriesCurrentWeek")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/timeSeries/readTimeSeriesCurrentWeekMultiple")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/timeSeries/readTimeSeriesCurrentMonth")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/timeSeries/readTimeSeriesCurrentMonthMultiple")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/timeSeries/readTimeSeriesCurrentYear")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/timeSeries/readTimeSeriesCurrentYearMultiple")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/timeSeries/pushTimeSeries")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/timeSeries/insertTimeSeries")(logger, app, spinalAPIMiddleware);
    require("./IoTNetwork/timeSeries/bulkInsertTimeSeries")(logger, app, spinalAPIMiddleware);
    //context geographique routes
    require("./geographicContext/geographicContextTree")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/geographicContextSpace")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/building/readBuilding")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/building/buildingInventory")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/building/buildingReferenceObjectsList")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/floor/floorList")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/floor/floorDetails")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/floor/floorInventory")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/room/readRoom")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/floor/floorReferencesObjectsList")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/room/roomEquipementList")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/room/roomEquipementListMultiple")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/room/roomReferenceObjectsList")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/room/roomReferenceObjectsListMultiple")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/room/roomNotes")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/room/roomInventory")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/room/roomInventoryV2")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/room/roomInventoryMultiple")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/room/readRoomDetails")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/room/readRoomDetailsMultiple")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/room/roomEndPointList")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/room/roomList")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/room/roomEndPointControlList")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/room/roomTicketList")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/room/roomEvent")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/room/roomFileList")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/room/readStaticsDetails")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/room/readStaticsDetailsMultiple")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/floor/readStaticDetails")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/building/readStaticDetails")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/equipement/readEquipement")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/equipement/readEquipmentStaticDetails")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/equipement/readEquipmentStaticDetailsMultiple")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/equipement/equipementEndpointControlList")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/equipement/equipementEndPoint")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/equipement/equipementEvent")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/equipement/equipementFileList")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/equipement/equipementNotes")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/equipement/equipementTicketList")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/getEquipmentPositionNode")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/getEquipmentPositionNodeMultiple")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/getRoomPositionNode")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/getRoomPositionNodeMultiple")(logger, app, spinalAPIMiddleware);
    require("./geographicContext/viewInfo").default(logger, app, spinalAPIMiddleware);
    require("./geographicContext/viewInfo2")(logger, app, spinalAPIMiddleware);
    // calendar & Event
    require("./calendar/EventContext/listEventContext")(logger, app, spinalAPIMiddleware);
    require("./calendar/EventContext/EventContextTree")(logger, app, spinalAPIMiddleware);
    require("./calendar/EventContext/createEventContext")(logger, app, spinalAPIMiddleware);
    require("./calendar/eventCategories/listEventCatedory")(logger, app, spinalAPIMiddleware);
    require("./calendar/eventCategories/createEventCategory")(logger, app, spinalAPIMiddleware);
    require("./calendar/eventGroup/listEventGroup")(logger, app, spinalAPIMiddleware);
    require("./calendar/eventGroup/createEventGroup")(logger, app, spinalAPIMiddleware);
    // require('./calendar/Events/enventList')(logger, app, spinalAPIMiddleware);
    require("./calendar/Events/removeEvent")(logger, app, spinalAPIMiddleware);
    require("./calendar/Events/updateEvent")(logger, app, spinalAPIMiddleware);
    require("./calendar/Events/createEvent")(logger, app, spinalAPIMiddleware);
    require("./calendar/Events/readEvent")(logger, app, spinalAPIMiddleware);
    require("./calendar/Events/readEventMultiple")(logger, app, spinalAPIMiddleware);
    require("./calendar/Events/eventList")(logger, app, spinalAPIMiddleware);
    // group context
    require("./groupContext/groupeContextTypeList")(logger, app, spinalAPIMiddleware);
    require("./groupContext/contextsOfType")(logger, app, spinalAPIMiddleware);
    // context CRUD
    require("./groupContext/context/listGroupContext")(logger, app, spinalAPIMiddleware);
    require("./groupContext/context/treeGroupContext")(logger, app, spinalAPIMiddleware);
    require("./groupContext/context/createGroupContext")(logger, app, spinalAPIMiddleware);
    require("./groupContext/context/updateGroupContext")(logger, app, spinalAPIMiddleware);
    require("./groupContext/context/deleteGroupContext")(logger, app, spinalAPIMiddleware);
    require("./groupContext/context/readGroupContext")(logger, app, spinalAPIMiddleware);
    // category CRUD
    require("./groupContext/category/listCategory")(logger, app, spinalAPIMiddleware);
    require("./groupContext/category/createCategory")(logger, app, spinalAPIMiddleware);
    require("./groupContext/category/updateCategory")(logger, app, spinalAPIMiddleware);
    require("./groupContext/category/deleteCategory")(logger, app, spinalAPIMiddleware);
    require("./groupContext/category/readCategory")(logger, app, spinalAPIMiddleware);
    // group CRUD
    require("./groupContext/group/listGroup")(logger, app, spinalAPIMiddleware);
    require("./groupContext/group/createGroup")(logger, app, spinalAPIMiddleware);
    require("./groupContext/group/updateGroup")(logger, app, spinalAPIMiddleware);
    require("./groupContext/group/deleteGroup")(logger, app, spinalAPIMiddleware);
    require("./groupContext/group/readGroup")(logger, app, spinalAPIMiddleware);
    require("./groupContext/group/unassignItem")(logger, app, spinalAPIMiddleware);
    // notes routes
    require("./notes/addNotes")(logger, app, spinalAPIMiddleware);
    // require('./notes/getnotes')(logger, app, spinalAPIMiddleware);
    require("./notes/updateNotes")(logger, app, spinalAPIMiddleware);
    // Rooms Group
    // Context
    require("./roomGroup/context/listGroupContext")(logger, app, spinalAPIMiddleware);
    require("./roomGroup/context/treeGroupContext")(logger, app, spinalAPIMiddleware);
    require("./roomGroup/context/createGroupContext")(logger, app, spinalAPIMiddleware);
    require("./roomGroup/context/deleteGroupContext")(logger, app, spinalAPIMiddleware);
    require("./roomGroup/context/readGroupContext")(logger, app, spinalAPIMiddleware);
    require("./roomGroup/context/updateGroupContext")(logger, app, spinalAPIMiddleware);
    // Category
    require("./roomGroup/category/listCategory")(logger, app, spinalAPIMiddleware);
    require("./roomGroup/category/createCategory")(logger, app, spinalAPIMiddleware);
    require("./roomGroup/category/readCategory")(logger, app, spinalAPIMiddleware);
    require("./roomGroup/category/updateCategory")(logger, app, spinalAPIMiddleware);
    require("./roomGroup/category/deleteCategory")(logger, app, spinalAPIMiddleware);
    //  Group
    require("./roomGroup/group/listGroup")(logger, app, spinalAPIMiddleware);
    require("./roomGroup/group/createGroup")(logger, app, spinalAPIMiddleware);
    require("./roomGroup/group/updateGroup")(logger, app, spinalAPIMiddleware);
    require("./roomGroup/group/deleteGroup")(logger, app, spinalAPIMiddleware);
    require("./roomGroup/group/readGroup")(logger, app, spinalAPIMiddleware);
    require("./roomGroup/room/listRoom")(logger, app, spinalAPIMiddleware);
    require("./roomGroup/room/addRoomList")(logger, app, spinalAPIMiddleware);
    require("./roomGroup/room/deleteRoomFromGroup")(logger, app, spinalAPIMiddleware);
    // Endpoints Group
    // Context
    require("./endpointGroup/context/listGroupContext")(logger, app, spinalAPIMiddleware);
    require("./endpointGroup/context/treeGroupContext")(logger, app, spinalAPIMiddleware);
    require("./endpointGroup/context/createGroupContext")(logger, app, spinalAPIMiddleware);
    require("./endpointGroup/context/readGroupContext")(logger, app, spinalAPIMiddleware);
    require("./endpointGroup/context/updateGroupContext")(logger, app, spinalAPIMiddleware);
    require("./endpointGroup/context/deleteGroupContext")(logger, app, spinalAPIMiddleware);
    // Category
    require("./endpointGroup/category/listCategory")(logger, app, spinalAPIMiddleware);
    require("./endpointGroup/category/createCategory")(logger, app, spinalAPIMiddleware);
    require("./endpointGroup/category/readCategory")(logger, app, spinalAPIMiddleware);
    require("./endpointGroup/category/updateCategory")(logger, app, spinalAPIMiddleware);
    require("./endpointGroup/category/deleteCategory")(logger, app, spinalAPIMiddleware);
    // Group
    require("./endpointGroup/group/listGroup")(logger, app, spinalAPIMiddleware);
    require("./endpointGroup/group/createGroup")(logger, app, spinalAPIMiddleware);
    require("./endpointGroup/group/updateGroup")(logger, app, spinalAPIMiddleware);
    require("./endpointGroup/group/deleteGroup")(logger, app, spinalAPIMiddleware);
    require("./endpointGroup/group/readGroup")(logger, app, spinalAPIMiddleware);
    // endpoint
    require("./endpointGroup/endpoint/endpointList")(logger, app, spinalAPIMiddleware);
    require("./endpointGroup/endpoint/addEndPointList")(logger, app, spinalAPIMiddleware);
    require("./endpointGroup/endpoint/deleteEndPointList")(logger, app, spinalAPIMiddleware);
    // Equipements Group
    // Context
    require("./equipementGroup/context/listGroupContext")(logger, app, spinalAPIMiddleware);
    require("./equipementGroup/context/treeGroupContext")(logger, app, spinalAPIMiddleware);
    require("./equipementGroup/context/createGroupContext")(logger, app, spinalAPIMiddleware);
    require("./equipementGroup/context/readGroupContext")(logger, app, spinalAPIMiddleware);
    require("./equipementGroup/context/updateGroupContext")(logger, app, spinalAPIMiddleware);
    require("./equipementGroup/context/deleteGroupContext")(logger, app, spinalAPIMiddleware);
    // Category
    require("./equipementGroup/category/listCategory")(logger, app, spinalAPIMiddleware);
    require("./equipementGroup/category/createCategory")(logger, app, spinalAPIMiddleware);
    require("./equipementGroup/category/readCategory")(logger, app, spinalAPIMiddleware);
    require("./equipementGroup/category/updateCategory")(logger, app, spinalAPIMiddleware);
    require("./equipementGroup/category/deleteCategory")(logger, app, spinalAPIMiddleware);
    // Group
    require("./equipementGroup/group/listGroup")(logger, app, spinalAPIMiddleware);
    require("./equipementGroup/group/createGroup")(logger, app, spinalAPIMiddleware);
    require("./equipementGroup/group/updateGroup")(logger, app, spinalAPIMiddleware);
    require("./equipementGroup/group/deleteGroup")(logger, app, spinalAPIMiddleware);
    require("./equipementGroup/group/readGroup")(logger, app, spinalAPIMiddleware);
    // equipement
    require("./equipementGroup/equipement/equipementList")(logger, app, spinalAPIMiddleware);
    require("./equipementGroup/equipement/addEquipementList")(logger, app, spinalAPIMiddleware);
    require("./equipementGroup/equipement/deleteEquipementFromGroup")(logger, app, spinalAPIMiddleware);
    //endPoints routes
    // context nomenclature
    require("./nomenclatureGroup/context/listContextNomenclature")(logger, app, spinalAPIMiddleware);
    require("./nomenclatureGroup/context/readNomenclatureContext")(logger, app, spinalAPIMiddleware);
    require("./nomenclatureGroup/context/deleteNomenclatureContext")(logger, app, spinalAPIMiddleware);
    require("./nomenclatureGroup/context/createNomenclatureContext")(logger, app, spinalAPIMiddleware);
    require("./nomenclatureGroup/context/updateNomenclatureContext")(logger, app, spinalAPIMiddleware);
    require("./nomenclatureGroup/context/treeNomenclatureContext")(logger, app, spinalAPIMiddleware);
    //category nomenclature
    require("./nomenclatureGroup/category/listCategoryNomenclature")(logger, app, spinalAPIMiddleware);
    require("./nomenclatureGroup/category/createCategoryNomenclature")(logger, app, spinalAPIMiddleware);
    require("./nomenclatureGroup/category/readCategoryNomenclature")(logger, app, spinalAPIMiddleware);
    require("./nomenclatureGroup/category/updateCategoryNomenclature")(logger, app, spinalAPIMiddleware);
    require("./nomenclatureGroup/category/deleteCategoryNomenclature")(logger, app, spinalAPIMiddleware);
    //group nomenclature
    require("./nomenclatureGroup/group/listGroupNomenclature")(logger, app, spinalAPIMiddleware);
    require("./nomenclatureGroup/group/createGroupNomenclature")(logger, app, spinalAPIMiddleware);
    require("./nomenclatureGroup/group/readGroupNomenclature")(logger, app, spinalAPIMiddleware);
    require("./nomenclatureGroup/group/updateGroupNomenclature")(logger, app, spinalAPIMiddleware);
    require("./nomenclatureGroup/group/deleteGroupNomenclature")(logger, app, spinalAPIMiddleware);
    require("./nomenclatureGroup/nomenclature/listProfiles")(logger, app, spinalAPIMiddleware);
    // Analytics
    require("./analytics/roomResume")(logger, app, spinalAPIMiddleware);
    require("./analysis/global/getInputTypes")(logger, app, spinalAPIMiddleware);
    require("./analysis/global/getTriggerTypes")(logger, app, spinalAPIMiddleware);
    require("./analysis/global/getAlgorithms")(logger, app, spinalAPIMiddleware);
    require("./analysis/global/getAnalyticOptions")(logger, app, spinalAPIMiddleware);
    require("./analysis/contexts/createContext")(logger, app, spinalAPIMiddleware);
    require("./analysis/contexts/getContexts")(logger, app, spinalAPIMiddleware);
    require("./analysis/contexts/getContext")(logger, app, spinalAPIMiddleware);
    require("./analysis/contexts/deleteContext")(logger, app, spinalAPIMiddleware);
    require("./analysis/contexts/getAnalytics")(logger, app, spinalAPIMiddleware);
    require("./analysis/contexts/createAnalytics")(logger, app, spinalAPIMiddleware);
    require("./analysis/analytics/getAnalytic")(logger, app, spinalAPIMiddleware);
    require("./analysis/analytics/executeAnalytic")(logger, app, spinalAPIMiddleware);
    require("./analysis/analytics/replayAnalytic")(logger, app, spinalAPIMiddleware);
    require("./analysis/analytics/reportsAnalytic")(logger, app, spinalAPIMiddleware);
    require("./analysis/analytics/simulateAnalytic")(logger, app, spinalAPIMiddleware);
    require("./analysis/analytics/deleteAnalytic")(logger, app, spinalAPIMiddleware);
    require("./analysis/analytics/modifyAnalytic")(logger, app, spinalAPIMiddleware);
    require("./analysis/analytics/patchAnalytic")(logger, app, spinalAPIMiddleware);
    require("./analysis/organs/manageOrganAssignments")(logger, app, spinalAPIMiddleware);
    // command
    require("./command/roomListCommandEnable")(logger, app, spinalAPIMiddleware);
    require("./command/roomCommandLight")(logger, app, spinalAPIMiddleware);
    require("./command/roomCommandBlind")(logger, app, spinalAPIMiddleware);
    require("./command/roomCommandTemp")(logger, app, spinalAPIMiddleware);
    require("./command/roomCommandBlindSetValue")(logger, app, spinalAPIMiddleware);
    require("./command/roomCommandLightSetValue")(logger, app, spinalAPIMiddleware);
    require("./command/roomCommandTempSetValue")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeReadControlEndpoint")(logger, app, spinalAPIMiddleware);
    require("./command/commandMultiple")(logger, app, spinalAPIMiddleware);
    require("./health/healthStatus")(logger, app, spinalAPIMiddleware);
    require("./health/organStatus")(logger, app, spinalAPIMiddleware);
    require("./health/hubStatus")(logger, app, spinalAPIMiddleware);
    require("./health/testTimeout")(logger, app, spinalAPIMiddleware);
    require("./user/context/createUserContext")(logger, app, spinalAPIMiddleware);
    require("./user/context/getUserContextById")(logger, app, spinalAPIMiddleware);
    require("./user/context/getUserContext")(logger, app, spinalAPIMiddleware);
    require("./user/context/updateUserContext")(logger, app, spinalAPIMiddleware);
    require("./user/user/createUser")(logger, app, spinalAPIMiddleware);
    require("./user/user/deleteUser")(logger, app, spinalAPIMiddleware);
    require("./user/user/getUser")(logger, app, spinalAPIMiddleware);
    require("./user/user/getUserById")(logger, app, spinalAPIMiddleware);
    require("./user/user/getUserMultiple")(logger, app, spinalAPIMiddleware);
    require("./user/user/updateUser")(logger, app, spinalAPIMiddleware);
    require("./user/user/getUserTickets")(logger, app, spinalAPIMiddleware);
    require("./userGroup/category/createUserCategoryGroup")(logger, app, spinalAPIMiddleware);
    require("./userGroup/category/deleteUserCategoryGroup")(logger, app, spinalAPIMiddleware);
    require("./userGroup/category/getUserCategoryGroup")(logger, app, spinalAPIMiddleware);
    require("./userGroup/category/getUserCategoryGroupById")(logger, app, spinalAPIMiddleware);
    require("./userGroup/category/updateUserCategoryGroup")(logger, app, spinalAPIMiddleware);
    require("./userGroup/context/createUserGroupContext")(logger, app, spinalAPIMiddleware);
    require("./userGroup/context/deleteUserGroupContext")(logger, app, spinalAPIMiddleware);
    require("./userGroup/context/getUserGroupContext")(logger, app, spinalAPIMiddleware);
    require("./userGroup/context/getUserGroupContextById")(logger, app, spinalAPIMiddleware);
    require("./userGroup/context/updateUserGroupContext")(logger, app, spinalAPIMiddleware);
    require("./userGroup/group/getUserGroup")(logger, app, spinalAPIMiddleware);
    require("./userGroup/group/createUserGroup")(logger, app, spinalAPIMiddleware);
    require("./userGroup/group/deleteUserGroup")(logger, app, spinalAPIMiddleware);
    require("./userGroup/group/getUserGroupById")(logger, app, spinalAPIMiddleware);
    require("./userGroup/group/updateUserGroup")(logger, app, spinalAPIMiddleware);
    require("./user/context/createUserContext")(logger, app, spinalAPIMiddleware);
    require("./user/context/getUserContextById")(logger, app, spinalAPIMiddleware);
    require("./user/context/getUserContext")(logger, app, spinalAPIMiddleware);
    require("./user/context/updateUserContext")(logger, app, spinalAPIMiddleware);
    // documentary routes in context
    require("./documentary/inContext/createContext")(logger, app, spinalAPIMiddleware);
    require("./documentary/inContext/createDirectoryInContext")(logger, app, spinalAPIMiddleware);
    require("./documentary/inContext/getFilesInTree")(logger, app, spinalAPIMiddleware);
    require("./documentary/inContext/getPathsInTree")(logger, app, spinalAPIMiddleware);
    require("./documentary/inContext/linkFileToNodeInContext")(logger, app, spinalAPIMiddleware);
    require("./documentary/inContext/moveDocumentInContext")(logger, app, spinalAPIMiddleware);
    require("./documentary/inContext/removeFileFromContext")(logger, app, spinalAPIMiddleware);
    require("./documentary/inContext/uploadFileInContext")(logger, app, spinalAPIMiddleware);
    require("./documentary/file/downgradeFileVersion")(logger, app, spinalAPIMiddleware);
    require("./documentary/file/readDetails")(logger, app, spinalAPIMiddleware);
    require("./snapshot/createNodeSnapshot")(logger, app, spinalAPIMiddleware);
    // documentary routes files
    require("./documentary/file/getFileData")(logger, app, spinalAPIMiddleware);
    require("./documentary/file/downloadFile")(logger, app, spinalAPIMiddleware);
    require("./documentary/file/getFileVersionByName")(logger, app, spinalAPIMiddleware);
    require("./documentary/file/linkFileToNodeById")(logger, app, spinalAPIMiddleware);
    require("./documentary/file/unlinkFileFromNode")(logger, app, spinalAPIMiddleware);
    require("./documentary/file/getFileLinkedToNode")(logger, app, spinalAPIMiddleware);
    require("./documentary/file/getFileParents")(logger, app, spinalAPIMiddleware);
    require("./documentary/file/getFileVersions")(logger, app, spinalAPIMiddleware);
    require("./documentary/file/removeFileVersionByName")(logger, app, spinalAPIMiddleware);
    require("./documentary/file/linkFileToNode")(logger, app, spinalAPIMiddleware);
    require("./documentary/file/updateFileVersion")(logger, app, spinalAPIMiddleware);
    // command routes files
    require("./command/roomCommandBlindSetValue")(logger, app, spinalAPIMiddleware);
    require("./command/roomCommandLightSetValue")(logger, app, spinalAPIMiddleware);
    require("./command/roomCommandTempSetValue")(logger, app, spinalAPIMiddleware);
    require("./nodes/nodeReadControlEndpoint")(logger, app, spinalAPIMiddleware);
    require("./command/commandMultiple")(logger, app, spinalAPIMiddleware);
    require("./health/healthStatus")(logger, app, spinalAPIMiddleware);
    require("./health/organStatus")(logger, app, spinalAPIMiddleware);
    require("./health/testTimeout")(logger, app, spinalAPIMiddleware);
    require("./user/context/createUserContext")(logger, app, spinalAPIMiddleware);
    require("./user/context/getUserContextById")(logger, app, spinalAPIMiddleware);
    require("./user/context/getUserContext")(logger, app, spinalAPIMiddleware);
    require("./user/context/updateUserContext")(logger, app, spinalAPIMiddleware);
    require("./user/user/createUser")(logger, app, spinalAPIMiddleware);
    require("./user/user/deleteUser")(logger, app, spinalAPIMiddleware);
    require("./user/user/getUser")(logger, app, spinalAPIMiddleware);
    require("./user/user/getUserById")(logger, app, spinalAPIMiddleware);
    require("./user/user/getUserMultiple")(logger, app, spinalAPIMiddleware);
    require("./user/user/updateUser")(logger, app, spinalAPIMiddleware);
    require("./user/user/getUserTickets")(logger, app, spinalAPIMiddleware);
    require("./userGroup/category/createUserCategoryGroup")(logger, app, spinalAPIMiddleware);
    require("./userGroup/category/deleteUserCategoryGroup")(logger, app, spinalAPIMiddleware);
    require("./userGroup/category/getUserCategoryGroup")(logger, app, spinalAPIMiddleware);
    require("./userGroup/category/getUserCategoryGroupById")(logger, app, spinalAPIMiddleware);
    require("./userGroup/category/updateUserCategoryGroup")(logger, app, spinalAPIMiddleware);
    require("./userGroup/context/createUserGroupContext")(logger, app, spinalAPIMiddleware);
    require("./userGroup/context/deleteUserGroupContext")(logger, app, spinalAPIMiddleware);
    require("./userGroup/context/getUserGroupContext")(logger, app, spinalAPIMiddleware);
    require("./userGroup/context/getUserGroupContextById")(logger, app, spinalAPIMiddleware);
    require("./userGroup/context/updateUserGroupContext")(logger, app, spinalAPIMiddleware);
    require("./userGroup/group/getUserGroup")(logger, app, spinalAPIMiddleware);
    require("./userGroup/group/createUserGroup")(logger, app, spinalAPIMiddleware);
    require("./userGroup/group/deleteUserGroup")(logger, app, spinalAPIMiddleware);
    require("./userGroup/group/getUserGroupById")(logger, app, spinalAPIMiddleware);
    require("./userGroup/group/updateUserGroup")(logger, app, spinalAPIMiddleware);
    require("./userGroup/user/addUsersInGroup")(logger, app, spinalAPIMiddleware);
    require("./userGroup/user/deleteUserInGroup")(logger, app, spinalAPIMiddleware);
    require("./userGroup/user/getUserInGroup")(logger, app, spinalAPIMiddleware);
    require("./userGroup/user/moveUsersInGroup")(logger, app, spinalAPIMiddleware);
    require("./organization/context/createOrganizationContext")(logger, app, spinalAPIMiddleware);
    require("./organization/context/getOrganizationContextById")(logger, app, spinalAPIMiddleware);
    require("./organization/context/getOrganizationContext")(logger, app, spinalAPIMiddleware);
    require("./organization/context/updateOrganizationContext")(logger, app, spinalAPIMiddleware);
    require("./organization/organization/createOrganization")(logger, app, spinalAPIMiddleware);
    require("./organization/organization/getOrganizationById")(logger, app, spinalAPIMiddleware);
    require("./organization/organization/getOrganizationFromContext")(logger, app, spinalAPIMiddleware);
    require("./organization/organization/getOrganizationParents")(logger, app, spinalAPIMiddleware);
    require("./organization/organization/deleteOrganization")(logger, app, spinalAPIMiddleware);
    require("./organization/organization/getOrganizationContextParents")(logger, app, spinalAPIMiddleware);
    require("./organization/organization/getOrganizationFromOrganization")(logger, app, spinalAPIMiddleware);
    require("./organization/organization/updateOrganizations")(logger, app, spinalAPIMiddleware);
    require("./organization/userGroup/addUserGroupFromOrganization")(logger, app, spinalAPIMiddleware);
    require("./organization/userGroup/deleteUserGroupFromOrganization")(logger, app, spinalAPIMiddleware);
    require("./organization/userGroup/getUserGroupFromOrganization")(logger, app, spinalAPIMiddleware);
    require("./organization/roomGroup/addRoomGroupFromOrganization")(logger, app, spinalAPIMiddleware);
    require("./organization/roomGroup/deleteRoomGroupFromOrganization")(logger, app, spinalAPIMiddleware);
    require("./organization/roomGroup/getRoomGroupsFromOrganization")(logger, app, spinalAPIMiddleware);
    require("./v2/context/createContext")(logger, app, spinalAPIMiddleware);
    require("./v2/node/createNode")(logger, app, spinalAPIMiddleware);
    require("./v2/node/getNodeById")(logger, app, spinalAPIMiddleware);
    require("./v2/node/patchNodeById")(logger, app, spinalAPIMiddleware);
    require("./v2/node/addNodeChildren")(logger, app, spinalAPIMiddleware);
    require("./v2/node/deleteNodeChild")(logger, app, spinalAPIMiddleware);
    require("./v2/node/deleteNodeChildByName")(logger, app, spinalAPIMiddleware);
    require("./v2/node/moveNode")(logger, app, spinalAPIMiddleware);
    require("./v2/node/getNodeChildren")(logger, app, spinalAPIMiddleware);
    require("./v2/node/getNodeChildRelationships")(logger, app, spinalAPIMiddleware);
    require("./v2/node/searchNodeChildren")(logger, app, spinalAPIMiddleware);
    require("./v2/node/getNodeParents")(logger, app, spinalAPIMiddleware);
    require("./v2/node/getNodeParentRelationships")(logger, app, spinalAPIMiddleware);
    require("./v2/geographicContext/building/getBuilding")(logger, app, spinalAPIMiddleware);
    require("./v2/geographicContext/building/createBuilding")(logger, app, spinalAPIMiddleware);
    require("./v2/geographicContext/floor/createFloor")(logger, app, spinalAPIMiddleware);
    require("./v2/geographicContext/floor/getFloor")(logger, app, spinalAPIMiddleware);
    require("./v2/geographicContext/floor/getFloorById")(logger, app, spinalAPIMiddleware);
    require("./v2/geographicContext/room/createRoom")(logger, app, spinalAPIMiddleware);
    require("./v2/geographicContext/room/getRoom")(logger, app, spinalAPIMiddleware);
    require("./v2/geographicContext/room/searchRoom")(logger, app, spinalAPIMiddleware);
    require("./v2/geographicContext/room/getRoomById")(logger, app, spinalAPIMiddleware);
    require("./v2/geographicContext/equipment/getEquipment")(logger, app, spinalAPIMiddleware);
    require("./v2/geographicContext/equipment/searchEquipment")(logger, app, spinalAPIMiddleware);
    require("./v2/geographicContext/equipment/getEquipmentById")(logger, app, spinalAPIMiddleware);
    require("./v2/geographicContext/equipment/createEquipment")(logger, app, spinalAPIMiddleware);
}
exports.default = routes;
//# sourceMappingURL=routes.js.map