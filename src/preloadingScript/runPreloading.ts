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
import { formatWorkHours, isWithinWorkHours } from '../utilities/workHours';
import { preloadingScript, type IPreloadingScript } from './preloadingScript';
import { findNodeSnapshot, runSnapshotPreloader } from './snapshotPreloader';
import { takeNodeSnapshot } from '../routes/snapshot/snapshotUtils';
import { getStartupRole, type IStartupRole } from './startupRole';

/**
 * Which strategy `runPreloading` picked.
 *
 * - `script` : the blocking preloading script ran, and is done
 * - `snapshot` : the node snapshot is being loaded in the background
 * - `none` : a `fast` instance of a cluster without a snapshot to load, it
 *   starts with nothing preloaded
 *
 * @export
 */
export type PreloadStrategy = 'script' | 'snapshot' | 'none';

/**
 * Preloads the organ, picking the strategy that fits the moment it starts :
 *
 * - during the work hours, with a node snapshot available, the snapshot is
 *   loaded back in the background, in the idle time between requests, and this
 *   resolves right away so the organ can start answering ;
 * - outside of the work hours, or without a usable snapshot, the preloading
 *   script runs and is awaited, as there is nothing better to load.
 *
 * Once the preloading script is done, the nodes it loaded are written to the
 * node snapshot (in the background, it does not delay the start), so that the
 * next start during the work hours has a fresh snapshot to load. Disabled with
 * `preload.snapshotAfterScript: false`, or SNAPSHOT_AFTER_PRELOAD=0 for hosts
 * whose config does not set it.
 *
 * In a PM2 cluster the instances split the work (see getStartupRole) : the
 * `fast` ones never run the script, they listen right away and load the
 * snapshot in the background when there is one, while the `warm` ones preload
 * as above. Only one instance writes the snapshot after its script.
 *
 * Call it where the blocking preloading script used to be called, before the
 * server starts listening. Errors of the preloading script are caught and
 * logged : preloading is best effort and must never keep the organ from
 * starting.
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
  const preload = spinalAPIMiddleware.config?.preload ?? config.preload;
  const workHours = formatWorkHours(preload);
  const startedDuringWorkHours = isWithinWorkHours(new Date(), preload);
  const instance =
    startupRole.instanceIndex !== null
      ? `instance ${startupRole.instanceIndex}/${startupRole.instanceCount} (${startupRole.role}) : `
      : process.env.STARTUP_ROLE
      ? `${startupRole.role} instance : `
      : '';

  if (startupRole.role === 'fast') {
    const fastSnapshot = await findNodeSnapshot();
    if (!fastSnapshot) {
      console.log(
        `${instance}listening right away, no node snapshot to load, the other instances run the preloading script`
      );
      return 'none';
    }
    console.log(
      `${instance}listening right away, the ${fastSnapshot.nodes.length} nodes of the snapshot will be loaded during idle time`
    );
    runSnapshotPreloader(spinalAPIMiddleware, profileId, fastSnapshot).catch(
      (err) => {
        console.error(`Error running the snapshot preloader:`, err.message);
      }
    );
    return 'snapshot';
  }

  const snapshot = startedDuringWorkHours ? await findNodeSnapshot() : null;

  if (snapshot) {
    console.log(
      `${instance}starting during the work hours (${workHours}), skipping the preloading script ; the ${snapshot.nodes.length} nodes of the snapshot will be loaded during idle time`
    );
    // not awaited on purpose : it runs in the background, in the gaps between
    // the requests the organ is answering
    runSnapshotPreloader(spinalAPIMiddleware, profileId, snapshot).catch(
      (err) => {
        console.error(`Error running the snapshot preloader:`, err.message);
      }
    );
    return 'snapshot';
  }

  console.log(
    instance +
    (startedDuringWorkHours
      ? `starting during the work hours (${workHours}) but without a node snapshot, running the preloading script`
      : `starting outside of the work hours (${workHours}), running the preloading script`)
  );
  try {
    await preloadingScript(spinalAPIMiddleware, profileId, scriptOptions);
  } catch (err) {
    console.error(`Error calling the preloading script:`, err.message);
    // a script that stopped half way loaded only part of the nodes : keep the
    // previous snapshot rather than replacing it with a partial one
    return 'script';
  }

  // in a cluster only one instance writes it : the others would only write
  // the same file again
  const snapshotAfterScript =
    startupRole.snapshotWriter &&
    (preload.snapshotAfterScript ?? process.env.SNAPSHOT_AFTER_PRELOAD !== '0');
  if (snapshotAfterScript) {
    // not awaited on purpose : the organ can start answering meanwhile
    snapshotAfterPreloading().catch((err) => {
      console.error(`Error writing the node snapshot:`, err?.message ?? err);
    });
  }
  return 'script';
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
