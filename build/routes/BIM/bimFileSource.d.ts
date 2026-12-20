import type { IConfig } from '../../interfaces';
export declare const VIEWER_FILES_HUB_PREFIX = "/html/viewerForgeFiles/";
export declare function createHubUrl(urlStr: string, port: number | string | undefined, protocol: string): URL;
export declare function getHubUrl(config: IConfig): URL;
/**
 * The value of BIM_FILE_LOCAL_PATH when it names a directory, else null.
 * `warn` logs why a set value is ignored.
 */
export declare function getLocalViewerFilesPath(warn?: boolean): string | null;
/**
 * Turns a path as the graph stores it ("/html/viewerForgeFiles/<folder>/...",
 * or a full http url to it) into a path relative to the viewer files directory.
 */
export declare function toViewerFileRelativePath(storedPath: string): string;
/**
 * Reads the viewer files : from disk first when BIM_FILE_LOCAL_PATH is set,
 * from the hub otherwise or when the file is missing on disk.
 */
export declare class ViewerFileReader {
    private readonly hubOrigin;
    private readonly localPath;
    constructor(hubOrigin: string, localPath: string | null);
    static fromConfig(config: IConfig): ViewerFileReader;
    read(relPath: string): Promise<Buffer>;
}
