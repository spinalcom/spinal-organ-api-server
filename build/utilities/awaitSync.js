"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.awaitSync = awaitSync;
/*
 * Copyright 2021 SpinalCom - www.spinalcom.com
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
const graphHub_1 = require("./graphHub");
const spinal_core_connectorjs_1 = require("spinal-core-connectorjs");
function isSynced(model) {
    return !!model._server_id && spinal_core_connectorjs_1.FileSystem._objects[model._server_id] === model;
}
async function awaitSync(model) {
    // A model the hub has already (every node a read gives) answers at once: it does not wait for the changes of
    // links the whole program is making (other requests' writes), and leaves their refusals to the request that made
    // them.
    if (isSynced(model))
        return;
    // a converted hub gives the ids of new nodes with its answer to the changes of links
    await (0, graphHub_1.settleChanges)();
    return new Promise((resolve) => {
        if (isSynced(model))
            return resolve();
        // Wait for the model to be synced with the FileSystem
        const interval = setInterval(() => {
            if (isSynced(model)) {
                clearInterval(interval);
                resolve();
            }
        }, 300);
    });
}
//# sourceMappingURL=awaitSync.js.map