"use strict";
/*
 * Copyright 2019 SpinalCom - www.spinalcom.com
 *
 *  This file is part of SpinalCore.
 *
 *  Please read all of the following terms and conditions
 *  of the Free Software license Agreement ("Agreement")
 *  carefully.
 *
 *  This Agreement is a legally binding contract between
 *  the Licensee (as defined below) and SpinalCom that
 *  sets forth the terms and conditions that govern your
 *  use of the Program. By installing and/or using the
 *  Program, you agree to abide by all the terms and
 *  conditions stated or referenced herein.
 *
 *  If you do not agree to abide by these terms and
 *  conditions, do not demonstrate your acceptance and do
 *  not install or use the Program.
 *  You should have received a copy of the license along
 *  with this file. If not, see
 *  <http://resources.spinalcom.com/licenses.pdf>.
 */
Object.defineProperty(exports, "__esModule", { value: true });
function parseDuration(value, fallback) {
    if (value === undefined || value.trim() === '')
        return fallback;
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed < 0) {
        console.warn(`[config] invalid duration "${value}", falling back to ${fallback}`);
        return fallback;
    }
    return parsed;
}
const config = {
    spinalConnector: {
        protocol: process.env.SPINALHUB_PROTOCOL || 'http', // user id
        user: process.env.SPINAL_USER_ID, // user id
        password: process.env.SPINAL_PASSWORD, // user password
        host: process.env.SPINALHUB_IP, // can be an ip address
        port: process.env.SPINALHUB_PORT, // port
    },
    api: {
        port: process.env.REQUESTS_PORT, // internal port
    },
    file: {
        // path to a digital twin in spinalhub filesystem
        path: process.env.SPINAL_DTWIN_PATH,
    },
    preload: {
        // milliseconds without any request before the snapshot loader loads a batch
        idleDelay: parseDuration(process.env.PRELOAD_IDLE_DELAY, 2000),
        // number of nodes the snapshot loader loads at once
        batchSize: parseDuration(process.env.PRELOAD_BATCH_SIZE, 20) || 20,
        // milliseconds the snapshot loader waits between two batches
        batchDelay: parseDuration(process.env.PRELOAD_BATCH_DELAY, 50),
        // write the node snapshot once the preloading script is done (0 to disable)
        snapshotAfterScript: process.env.SNAPSHOT_AFTER_PRELOAD !== '0',
    },
};
exports.default = config;
//# sourceMappingURL=config.js.map