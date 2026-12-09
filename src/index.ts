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

import config from "./config";
import APIServer from "./api-server";
import SpinalAPIMiddleware from "./spinalAPIMiddleware";
import { getSwaggerDocs, initSwagger } from "./swagger";
import ConfigFile from "spinal-lib-organ-monitoring";
import { runPreloading } from "./preloadingScript/runPreloading";
const preload_config = require("../preload_config");
import { registerMonitoringAgent } from "spinal-agent-monitoring";

// since node 15 a promise rejected without a handler exits the process : one
// forgotten catch in a route would restart the organ, which then loads
// everything back from the hub
process.on("unhandledRejection", (reason) => {
	console.error("[api-server] unhandled promise rejection, the organ keeps running:", reason);
});

function Requests(logger) {
	async function initSpinalHub() {
		const spinalAPIMiddleware = SpinalAPIMiddleware.getInstance();
		await spinalAPIMiddleware.getGraph();
		console.log("graph loaded successfully.");
		return spinalAPIMiddleware;
	}

	function initApiServer(spinalAPIMiddleware: SpinalAPIMiddleware) {
		const api = APIServer(logger, spinalAPIMiddleware);

		// TODO add swagger specs here for external documentation and for the organ to ask for it
		initSwagger(api);

		// serve logo.png file
		api.get("/logo.png", (req, res) => {
			res.sendFile("spinalcore.png", { root: process.cwd() + "/uploads" });
		});

		return api;
	}

	return {
		// TODO host should be configurable
		run: async function () {
			const spinalAPIMiddleware = await initSpinalHub();
			const api = initApiServer(spinalAPIMiddleware);
			const port = config.api.port;

			// Automatic API route call logic : the preloading picks its strategy
			// from the time of day and from whether a node snapshot is available
			// (see runPreloading).
			if (process.env.PRELOAD_SCRIPT === "1") {
				await runPreloading(spinalAPIMiddleware, "any", preload_config);
			}

			const server = api.listen(port, async () => {
				if (!["1", "true", "yes"].includes((process.env.DISABLE_MONITORING || "").trim().toLowerCase())) {
					console.log("Monitoring service is enabled");
					ConfigFile.init(spinalAPIMiddleware.conn, process.env.ORGAN_NAME!, process.env.ORGAN_TYPE!, process.env.SPINALHUB_IP!, parseInt(process.env.REQUESTS_PORT!));
				}
				console.log(`\nApi server is listening at 0.0.0.0:${port}`);
				console.log(`  openapi :\thttp://localhost:${port}/docs/swagger.json`);
				console.log(`  swagger-ui :\thttp://localhost:${port}/spinalcom-api-docs`);
				console.log(`  redoc :\thttp://localhost:${port}/spinalcom-api-redoc-docs`);
			});

			const io = await SpinalAPIMiddleware.getInstance().runSocketServer(server);
			if (process.env.ENABLE_MONITORING_API == "1" || process.env.ENABLE_MONITORING_API == "true") {
				return registerMonitoringAgent(api, io, spinalAPIMiddleware, process.env.MONITORING_AGENT_CONFIG_PATH);
			}
		},

		getSwaggerDocs,
	};
}

const r = Requests({});
console.log(r);

r.run();

export default Requests;
