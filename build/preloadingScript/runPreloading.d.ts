import type { ISpinalAPIMiddleware } from '../interfaces/ISpinalAPIMiddleware';
import { type IPreloadingScript } from './preloadingScript';
import { type IStartupRole } from './startupRole';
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
export declare function runPreloading(spinalAPIMiddleware: ISpinalAPIMiddleware, profileId: string, scriptOptions: IPreloadingScript, startupRole?: IStartupRole): Promise<PreloadStrategy>;
/**
 * Writes the node snapshot right after the preloading script, logging the
 * outcome. Resolves to null when a snapshot was already being written.
 *
 * @export
 */
export declare function snapshotAfterPreloading(): Promise<import("../routes/snapshot/snapshotUtils").ISnapshotResult>;
