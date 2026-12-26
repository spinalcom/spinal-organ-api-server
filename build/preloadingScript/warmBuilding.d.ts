import type { ISpinalAPIMiddleware } from '../interfaces/ISpinalAPIMiddleware';
export interface IWarmBuildingStats {
    /** nodes of the building and of its groups now in memory */
    nodes: number;
    /** nodes whose children or attributes could not be read */
    failed: number;
    /** false when it stopped before the end, for lack of memory */
    complete: boolean;
    durationMs: number;
}
export interface IWarmBuildingOptions {
    /** ms without any request before a batch is loaded */
    idleDelay?: number;
    /** true when there is no room for more ; the memory of node by default */
    isFull?: () => boolean;
}
/** KEEP_BUILDING_IN_MEMORY=1 : off by default, the program then holds the whole building */
export declare function keepBuildingInMemory(env?: NodeJS.ProcessEnv): boolean;
/**
 * Loads the building the profile sees, so that the first user of a page does not wait for the hub : the floors, the
 * rooms, the equipment, their groups and their positions. They stay in the FileSystem and the hub sends their
 * changes, as for any node a request loaded.
 *
 * It works in the gaps between the requests, and stops when the memory runs short : what is missing is loaded by the
 * requests, as without it.
 *
 * @return null when a run is already in progress
 */
export declare function warmBuilding(spinalAPIMiddleware: ISpinalAPIMiddleware, profileId: string, options?: IWarmBuildingOptions): Promise<IWarmBuildingStats | null>;
