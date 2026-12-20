export interface IConfig {
    spinalConnector: {
        protocol: string;
        user: string;
        password: string;
        host: string;
        port: number | string;
    };
    api: {
        port: number | string;
    };
    file: {
        path: string;
    };
    preload: IPreloadConfig;
}
/**
 * How the organ preloads : how gently the snapshot loader works in the
 * background, and whether the snapshot is written after the preloading script.
 *
 * A host embedding the API server fills it in its own middleware config, which
 * is what the preloading actually reads.
 */
export interface IPreloadConfig {
    /** ms without any request before the snapshot loader loads a batch */
    idleDelay: number;
    /** number of nodes the snapshot loader loads at once */
    batchSize: number;
    /** ms the snapshot loader waits between two batches */
    batchDelay: number;
    /**
     * write the node snapshot once the preloading script is done, so that the
     * next start has a fresh one to load back. Defaults to true.
     */
    snapshotAfterScript?: boolean;
}
