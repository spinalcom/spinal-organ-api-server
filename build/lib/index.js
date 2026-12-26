"use strict";
/*
 * Copyright 2022 SpinalCom - www.spinalcom.com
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
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.runServerRest = runServerRest;
const graphHub_1 = require("../utilities/graphHub");
const swagger_1 = require("../swagger");
const express_fileupload_1 = __importDefault(require("express-fileupload"));
const path_1 = __importDefault(require("path"));
// import * as fileUpload from 'express-fileupload';
// import * as path from 'path';
const { version: API_SERVER_VERSION } = require("../../package.json");
const routes_1 = __importDefault(require("../routes/routes"));
const api_server_1 = require("../api-server");
const spinal_organ_api_pubsub_1 = require("spinal-organ-api-pubsub");
const requestActivity_1 = require("../preloadingScript/requestActivity");
__exportStar(require("../routes/geographicContext/viewInfo_func"), exports);
__exportStar(require("../preloadingScript/preloadingScript"), exports);
__exportStar(require("../preloadingScript/runPreloading"), exports);
__exportStar(require("../preloadingScript/startupRole"), exports);
__exportStar(require("../preloadingScript/snapshotPreloader"), exports);
__exportStar(require("../preloadingScript/requestActivity"), exports);
__exportStar(require("../preloadingScript/warmBuilding"), exports);
__exportStar(require("../routes/snapshot/snapshotUtils"), exports);
const spinal_agent_monitoring_1 = require("spinal-agent-monitoring");
function initApiServer(app, spinalAPIMiddleware, log_body = false) {
    // first in the chain : it measures the whole lifecycle of every request, and
    // the snapshot preloader uses it to only work while the organ is idle
    app.use(requestActivity_1.requestActivity.middleware);
    app.use((req, res, next) => {
        res.setHeader("X-API-Version", API_SERVER_VERSION);
        next();
    });
    app.use((0, express_fileupload_1.default)({ createParentPath: true }));
    // app.use(logRequestLifecycle);
    app.use((0, api_server_1.createLogRequestLifecycle)(log_body));
    //useLogger(app, log_body);
    (0, swagger_1.initSwagger)(app);
    app.get("/logo.png", (req, res) => {
        res.sendFile("spinalcore.png", {
            root: path_1.default.resolve(__dirname + "../../../uploads"),
        });
    });
    // changes of links confirmed by the hub before the answer of a request that writes (graphSettled); such a request
    // waits for the hub at most HUB_WRITE_TIMEOUT seconds, then 504 (reads are not limited)
    app.use("/api", graphHub_1.settleGraphChanges);
    (0, routes_1.default)({}, app, spinalAPIMiddleware);
}
async function runServerRest(server, app, spinalAPIMiddleware, spinalIOMiddleware, log_body = false) {
    initApiServer(app, spinalAPIMiddleware, log_body);
    const io = await (0, spinal_organ_api_pubsub_1.runSocketServer)(server, spinalIOMiddleware);
    if (process.env.ENABLE_MONITORING_API == "1" || process.env.ENABLE_MONITORING_API == "true") {
        await (0, spinal_agent_monitoring_1.registerMonitoringAgent)(app, io, spinalAPIMiddleware, process.env.MONITORING_AGENT_CONFIG_PATH);
    }
    return { app, io };
}
__exportStar(require("../interfaces"), exports);
//# sourceMappingURL=index.js.map