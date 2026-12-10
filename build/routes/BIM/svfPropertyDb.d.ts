declare const PDB_ASSET_TYPES: {
    readonly ids: "Autodesk.CloudPlatform.PropertyIDs";
    readonly offs: "Autodesk.CloudPlatform.PropertyOffsets";
    readonly avs: "Autodesk.CloudPlatform.PropertyAVs";
    readonly attrs: "Autodesk.CloudPlatform.PropertyAttributes";
    readonly vals: "Autodesk.CloudPlatform.PropertyValues";
};
export type PdbPart = keyof typeof PDB_ASSET_TYPES;
export type PdbPaths = Record<PdbPart, string>;
export interface ISvfProperty {
    attributeName: string;
    displayName: string;
    displayCategory: string;
    displayValue: string | number | null;
    type: number;
    units: string | null;
    precision: number;
    hidden: boolean;
}
export interface ISvfObjectProperties {
    dbid: number;
    externalId: string | null;
    name: string | null;
    properties: ISvfProperty[];
}
export interface IGetPropertiesOptions {
    /** merge the properties of the type objects (`__instanceof__`), default true */
    inherit?: boolean;
    /** keep the hidden and internal (`__...__`) attributes, default false */
    includeHidden?: boolean;
}
type Attr = [string, string, number, string | null, string | null, string | null, number, number, ...any[]];
export declare class SvfPropertyDb {
    private readonly ids;
    private readonly offs;
    private readonly avs;
    private readonly attrs;
    private readonly vals;
    constructor(ids: string[], offs: number[], avs: number[], attrs: Attr[], vals: (string | number | null)[]);
    get objectCount(): number;
    hasObject(dbid: number): boolean;
    /** The properties of one object, undefined when the dbId is not in the database. */
    getProperties(dbid: number, options?: IGetPropertiesOptions): ISvfObjectProperties | undefined;
    private mergeTypes;
    private forEachPair;
    private pushProperty;
}
export type FileReader = (relPath: string) => Promise<Buffer>;
/**
 * The paths of the property database files of an .svf, read from its manifest.
 * An .svf that is not a zip, or a manifest that does not list them, falls back
 * to the usual layout : the files two folders above the .svf.
 */
export declare function resolvePropertyDbPaths(svfPath: string, readFile: FileReader): Promise<PdbPaths>;
export declare function loadPropertyDb(paths: PdbPaths, readFile: FileReader): Promise<SvfPropertyDb>;
export declare class PropertyDbCache {
    private readonly readFile;
    private readonly maxSize;
    private readonly pathsBySvf;
    private readonly dbs;
    constructor(readFile: FileReader, maxSize?: number);
    get(svfPath: string): Promise<SvfPropertyDb>;
    private getPaths;
}
export declare function getCacheSizeFromEnv(): number;
export {};
