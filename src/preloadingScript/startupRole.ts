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

import { cpus } from 'os';

/**
 * What one instance of the organ does at start, when it runs in a PM2 cluster.
 *
 * - `fast` : listens right away, without running the preloading script ; it
 *   loads the node snapshot in the background when there is one
 * - `warm` : preloads as a single instance would (see runPreloading), then
 *   listens. One of them, the `snapshotWriter`, writes the node snapshot once
 *   its preloading script is done
 *
 * @export
 */
export type StartupRoleName = 'fast' | 'warm';

export interface IStartupRole {
  role: StartupRoleName;
  /** true for the one instance that writes the snapshot after the script */
  snapshotWriter: boolean;
  /** index of this instance in the cluster, null outside of a PM2 cluster */
  instanceIndex: number | null;
  /** number of instances of the cluster, 1 outside of a PM2 cluster */
  instanceCount: number;
}

function parseCount(value: string | undefined): number | null {
  if (value === undefined || value.trim() === '') return null;
  if (value.trim() === 'max') return cpus().length;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Works out the startup role of this instance from the environment.
 *
 * STARTUP_ROLE, when set, decides alone : `fast` or `preload` (a `warm`
 * instance that writes the snapshot). It is meant for deployments without PM2,
 * such as Docker, where every container runs one process and all the replicas
 * of a service share the same environment : one service per role.
 *
 * Otherwise, in a PM2 cluster :
 *
 * - NODE_APP_INSTANCE, the index PM2 gives every instance of a cluster ;
 * - PM2_INSTANCES, the number of instances (a number, or "max" : one per cpu) ;
 * - FAST_START_INSTANCES, how many instances listen right away (default 1).
 *
 * The instances whose index is below FAST_START_INSTANCES are `fast`, the
 * others are `warm`, and the first `warm` one writes the snapshot. A single
 * instance (or one started without PM2) is `warm` and writes the snapshot, which
 * is the behaviour of the organ before the roles existed. So is a cluster where
 * FAST_START_INSTANCES would leave no instance to run the preloading script.
 *
 * @export
 * @param {NodeJS.ProcessEnv} [env=process.env]
 * @return {*}  {IStartupRole}
 */
export function getStartupRole(env: NodeJS.ProcessEnv = process.env): IStartupRole {
  const explicit = env.STARTUP_ROLE?.trim().toLowerCase();
  if (explicit) {
    if (explicit === 'fast' || explicit === 'preload') {
      return {
        role: explicit === 'fast' ? 'fast' : 'warm',
        snapshotWriter: explicit === 'preload',
        instanceIndex: null,
        instanceCount: 1,
      };
    }
    console.warn(
      `[startup role] invalid STARTUP_ROLE "${env.STARTUP_ROLE}", expected fast or preload, ignoring it`
    );
  }

  const index = Number(env.NODE_APP_INSTANCE);
  const instanceIndex =
    env.NODE_APP_INSTANCE !== undefined && Number.isInteger(index) && index >= 0
      ? index
      : null;
  const instanceCount = instanceIndex === null ? 1 : parseCount(env.PM2_INSTANCES) ?? 1;

  const single: IStartupRole = {
    role: 'warm',
    snapshotWriter: true,
    instanceIndex,
    instanceCount,
  };
  if (instanceIndex === null || instanceCount <= 1) return single;

  let fastCount = 1;
  const configured = env.FAST_START_INSTANCES;
  if (configured !== undefined && configured.trim() !== '') {
    const parsed = Number(configured);
    if (Number.isInteger(parsed) && parsed >= 0) fastCount = parsed;
    else
      console.warn(
        `[startup role] invalid FAST_START_INSTANCES "${configured}", falling back to 1`
      );
  }
  if (fastCount >= instanceCount) {
    console.warn(
      `[startup role] FAST_START_INSTANCES=${fastCount} leaves none of the ${instanceCount} instances to run the preloading script, every instance preloads`
    );
    return single;
  }

  return {
    role: instanceIndex < fastCount ? 'fast' : 'warm',
    snapshotWriter: instanceIndex === fastCount,
    instanceIndex,
    instanceCount,
  };
}
