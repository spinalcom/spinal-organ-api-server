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

import { settleGraphChanges } from "../utilities/graphHub";
import { Application } from "express";
import { Server } from "http";
import { initSwagger } from "../swagger";
import { ISpinalAPIMiddleware } from "../interfaces";
import fileUpload from "express-fileupload";
import path from "path";
// import * as fileUpload from 'express-fileupload';
// import * as path from 'path';

const { version: API_SERVER_VERSION } = require("../../package.json");
import routes from "../routes/routes";
import { createLogRequestLifecycle } from "../api-server";
import { runSocketServer, ISpinalIOMiddleware } from "spinal-organ-api-pubsub";
import { requestActivity } from "../preloadingScript/requestActivity";
export * from "../routes/geographicContext/viewInfo_func";
export * from "../preloadingScript/preloadingScript";
export * from "../preloadingScript/runPreloading";
export * from "../preloadingScript/startupRole";
export * from "../preloadingScript/snapshotPreloader";
export * from "../preloadingScript/requestActivity";
export * from "../preloadingScript/warmBuilding";
export * from "../routes/snapshot/snapshotUtils";
import { registerMonitoringAgent } from "spinal-agent-monitoring";

function initApiServer(app: Application, spinalAPIMiddleware: ISpinalAPIMiddleware, log_body = false) {
	// first in the chain : it measures the whole lifecycle of every request, and
	// the snapshot preloader uses it to only work while the organ is idle
	app.use(requestActivity.middleware);
	app.use((req, res, next) => {
		res.setHeader("X-API-Version", API_SERVER_VERSION);
		next();
	});
	app.use(fileUpload({ createParentPath: true }));
	// app.use(logRequestLifecycle);
	app.use(createLogRequestLifecycle(log_body));
	//useLogger(app, log_body);

	initSwagger(app);

	app.get("/logo.png", (req, res) => {
		res.sendFile("spinalcore.png", {
			root: path.resolve(__dirname + "../../../uploads"),
		});
	});

	// changes of links confirmed by the hub before the answer of a request that writes (graphSettled); such a request
	// waits for the hub at most HUB_WRITE_TIMEOUT seconds, then 504 (reads are not limited)
	app.use("/api", settleGraphChanges);
	routes({}, app, spinalAPIMiddleware);
}

export async function runServerRest(server: Server, app: Application, spinalAPIMiddleware: ISpinalAPIMiddleware, spinalIOMiddleware: ISpinalIOMiddleware, log_body = false) {
	initApiServer(app, spinalAPIMiddleware, log_body);
	const io = await runSocketServer(server as any, spinalIOMiddleware);

	if (process.env.ENABLE_MONITORING_API == "1" || process.env.ENABLE_MONITORING_API == "true") {
		await registerMonitoringAgent(app, io, spinalAPIMiddleware, process.env.MONITORING_AGENT_CONFIG_PATH);
	}

	return { app, io };
}

export * from "../interfaces";
