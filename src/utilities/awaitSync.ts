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
import { settleChanges } from './graphHub';
import { FileSystem, type Model } from 'spinal-core-connectorjs';

function isSynced(model: Model): boolean {
  return !!model._server_id && FileSystem._objects[model._server_id] === model;
}

export async function awaitSync(model: Model): Promise<void> {
  // A model the hub has already (every node a read gives) answers at once: it does not wait for the changes of
  // links the whole program is making (other requests' writes), and leaves their refusals to the request that made
  // them.
  if (isSynced(model)) return;
  // a converted hub gives the ids of new nodes with its answer to the changes of links
  await settleChanges();
  return new Promise<void>((resolve) => {
    if (isSynced(model)) return resolve();
    // Wait for the model to be synced with the FileSystem
    const interval = setInterval(() => {
      if (isSynced(model)) {
        clearInterval(interval);
        resolve();
      }
    }, 300);
  });
}
