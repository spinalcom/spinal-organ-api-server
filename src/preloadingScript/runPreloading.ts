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

import config from '../config';
import type { ISpinalAPIMiddleware } from '../interfaces/ISpinalAPIMiddleware';
import { preloadingScript, type IPreloadingScript } from './preloadingScript';
import { findNodeSnapshot, runSnapshotPreloader } from './snapshotPreloader';
import { takeNodeSnapshot } from '../routes/snapshot/snapshotUtils';
import { getStartupRole, type IStartupRole } from './startupRole';
import { keepBuildingInMemory, warmBuilding } from './warmBuilding';

/**
 * What `runPreloading` did before it resolved.
 *
 * - `script` : the preloading script ran, blocking, and is done (`warm`)
 * - `background` : the snapshot then the preloading script are running in the
 *   background (`single`)
 * - `snapshot` : the node snapshot is being loaded in the background (`fast`)
 * - `none` : a `fast` instance without a snapshot to load, it starts with
 *   nothing preloaded
 *
 * @export
 */
export type PreloadStrategy = 'script' | 'background' | 'snapshot' | 'none';

/**
 * Preloads the organ according to the startup role of this instance (see
 * getStartupRole) :
 *
 * - `single` (one instance, no PM2 cluster nor STARTUP_ROLE) : resolves right
 *   away so that the organ listens at once ; in the background it loads the
 *   node snapshot back during the idle time between requests, then runs the
 *   preloading script, then writes a fresh snapshot ;
 * - `fast` : resolves right away, and loads the snapshot in the background ;
 * - `warm` : runs the preloading script and resolves once it is done, so that
 *   the instance only listens with a warm cache ; the `snapshotWriter` one then
 *   writes the snapshot.
 *
 * The snapshot written after the script (in the background, it never delays
 * the start) is what the next start loads back. It is only written when the
 * script ran to its end, and can be disabled with
 * `preload.snapshotAfterScript: false`, or SNAPSHOT_AFTER_PRELOAD=0 for hosts
 * whose config does not set it.
 *
 * Call it where the blocking preloading script used to be called, before the
 * server starts listening. Errors are caught and logged : preloading is best
 * effort and must never keep the organ from starting.
 *
 * @export
 * @param {ISpinalAPIMiddleware} spinalAPIMiddleware
 * @param {string} profileId the profile the nodes are loaded as. Hosts that
 * check the rights of a profile on load (bos-config) must pass their admin
 * profile id here, the same one they pass to the preloading script
 * @param {IPreloadingScript} scriptOptions the preload_config of the host
 * @param {IStartupRole} [startupRole] the role of this instance, worked out
 * from the environment when omitted
 * @return {*}  {Promise<PreloadStrategy>}
 */
export async function runPreloading(
  spinalAPIMiddleware: ISpinalAPIMiddleware,
  profileId: string,
  scriptOptions: IPreloadingScript,
  startupRole: IStartupRole = getStartupRole()
): Promise<PreloadStrategy> {
  const instance =
    startupRole.instanceIndex !== null
      ? `instance ${startupRole.instanceIndex}/${startupRole.instanceCount} (${startupRole.role}) : `
      : `${startupRole.role} instance : `;

  if (startupRole.role === 'warm') {
    console.log(`${instance}running the preloading script before listening`);
    if (await runScript(spinalAPIMiddleware, profileId, scriptOptions)) {
      snapshotAfterScript(spinalAPIMiddleware, startupRole);
    }
    loadBuilding(spinalAPIMiddleware, profileId);
    return 'script';
  }

  const snapshot = await findNodeSnapshot();

  if (startupRole.role === 'fast') {
    if (!snapshot) {
      console.log(
        `${instance}listening right away, no node snapshot to load, the other instances run the preloading script`
      );
      loadBuilding(spinalAPIMiddleware, profileId);
      return 'none';
    }
    console.log(
      `${instance}listening right away, the ${snapshot.nodes.length} nodes of the snapshot will be loaded during idle time`
    );
    runSnapshotPreloader(spinalAPIMiddleware, profileId, snapshot).catch(
      (err) => {
        console.error(`Error running the snapshot preloader:`, err?.message ?? err);
      }
    ).then(() => loadBuilding(spinalAPIMiddleware, profileId));
    return 'snapshot';
  }

  console.log(
    snapshot
      ? `${instance}listening right away ; the ${snapshot.nodes.length} nodes of the snapshot will be loaded during idle time, then the preloading script runs in the background`
      : `${instance}listening right away, no node snapshot to load ; the preloading script runs in the background`
  );
  // not awaited on purpose : the organ answers meanwhile
  (async () => {
    if (snapshot) {
      try {
        await runSnapshotPreloader(spinalAPIMiddleware, profileId, snapshot);
      } catch (err) {
        console.error(`Error running the snapshot preloader:`, err?.message ?? err);
      }
    }
    if (await runScript(spinalAPIMiddleware, profileId, scriptOptions)) {
      snapshotAfterScript(spinalAPIMiddleware, startupRole);
    }
    await loadBuilding(spinalAPIMiddleware, profileId);
  })();
  return 'background';
}

/**
 * Loads the building in the background when KEEP_BUILDING_IN_MEMORY=1. Comes last : it only reads what the snapshot
 * and the script did not, and the snapshot stays the nodes that were asked for.
 */
async function loadBuilding(spinalAPIMiddleware: ISpinalAPIMiddleware, profileId: string): Promise<void> {
  if (!keepBuildingInMemory()) return;
  try {
    await warmBuilding(spinalAPIMiddleware, profileId);
  } catch (err) {
    console.error(`Error loading the building in memory:`, err?.message ?? err);
  }
}

/**
 * Runs the preloading script, logging its error if it fails.
 *
 * @return {*}  {Promise<boolean>} true when it ran to its end
 */
async function runScript(
  spinalAPIMiddleware: ISpinalAPIMiddleware,
  profileId: string,
  scriptOptions: IPreloadingScript
): Promise<boolean> {
  try {
    await preloadingScript(spinalAPIMiddleware, profileId, scriptOptions);
    return true;
  } catch (err) {
    // a script that stopped half way loaded only part of the nodes : keep the
    // previous snapshot rather than replacing it with a partial one
    console.error(`Error calling the preloading script:`, err?.message ?? err);
    return false;
  }
}

/**
 * Writes the node snapshot in the background after a successful preloading
 * script, when this instance is the one that writes it and it is not disabled.
 */
function snapshotAfterScript(
  spinalAPIMiddleware: ISpinalAPIMiddleware,
  startupRole: IStartupRole
): void {
  const preload = spinalAPIMiddleware.config?.preload ?? config.preload;
  // in a cluster only one instance writes it : the others would only write
  // the same file again
  const enabled =
    startupRole.snapshotWriter &&
    (preload.snapshotAfterScript ?? process.env.SNAPSHOT_AFTER_PRELOAD !== '0');
  if (!enabled) return;
  snapshotAfterPreloading().catch((err) => {
    console.error(`Error writing the node snapshot:`, err?.message ?? err);
  });
}

/**
 * Writes the node snapshot right after the preloading script, logging the
 * outcome. Resolves to null when a snapshot was already being written.
 *
 * @export
 */
export async function snapshotAfterPreloading() {
  const result = await takeNodeSnapshot();
  if (!result) {
    console.log('a node snapshot is already being written, skipping the one after the preloading script');
    return null;
  }
  console.log(
    `snapshot after the preloading script : ${result.nodeCount} nodes out of ${result.objectCount} objects written to ${result.file} in ${result.durationMs}ms`
  );
  return result;
}
