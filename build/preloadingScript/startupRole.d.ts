/**
 * What one instance of the organ does at start (see runPreloading).
 *
 * - `single` : the only instance. Listens right away, then loads the node
 *   snapshot and runs the preloading script in the background, and writes a
 *   fresh snapshot once the script is done
 * - `fast` : listens right away, without running the preloading script ; it
 *   loads the node snapshot in the background when there is one
 * - `warm` : runs the preloading script, then listens. One of them, the
 *   `snapshotWriter`, writes the node snapshot once its script is done
 *
 * @export
 */
export type StartupRoleName = 'single' | 'fast' | 'warm';
export interface IStartupRole {
    role: StartupRoleName;
    /** true for the one instance that writes the snapshot after the script */
    snapshotWriter: boolean;
    /** index of this instance in the cluster, null outside of a PM2 cluster */
    instanceIndex: number | null;
    /** number of instances of the cluster, 1 outside of a PM2 cluster */
    instanceCount: number;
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
 * instance (or one started without PM2) is `single`. A cluster where
 * FAST_START_INSTANCES would leave no instance to run the preloading script
 * runs every instance as `single`, and only the first one writes the snapshot.
 *
 * @export
 * @param {NodeJS.ProcessEnv} [env=process.env]
 * @return {*}  {IStartupRole}
 */
export declare function getStartupRole(env?: NodeJS.ProcessEnv): IStartupRole;
