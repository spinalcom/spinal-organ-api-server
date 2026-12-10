/*
 * Copyright 2026 SpinalCom - www.spinalcom.com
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

import * as path from 'path';
import { promisify } from 'util';
import * as zlib from 'zlib';
import JSZip from 'jszip';

const gunzip = promisify(zlib.gunzip);

// The property database of an SVF model.
//
// The .svf itself is a zip holding manifest.json and metadata.json ; the
// properties are not in it but in gzipped json files the manifest points to,
// usually two folders up ("../../objects_attrs.json.gz") :
//   ids   dbId -> externalId
//   offs  dbId -> index of its first (attribute, value) pair in avs
//   avs   flat [attrId, valueId, attrId, valueId, ...]
//   attrs attrId -> [name, category, type, units, description, displayName, flags, precision, ...]
//   vals  valueId -> value
// The decoding follows what the viewer does in getProperties.

const PDB_ASSET_TYPES = {
  ids: 'Autodesk.CloudPlatform.PropertyIDs',
  offs: 'Autodesk.CloudPlatform.PropertyOffsets',
  avs: 'Autodesk.CloudPlatform.PropertyAVs',
  attrs: 'Autodesk.CloudPlatform.PropertyAttributes',
  vals: 'Autodesk.CloudPlatform.PropertyValues',
} as const;
export type PdbPart = keyof typeof PDB_ASSET_TYPES;
export type PdbPaths = Record<PdbPart, string>;

const ATTR_NAME = 0;
const ATTR_CATEGORY = 1;
const ATTR_TYPE = 2;
const ATTR_UNITS = 3;
const ATTR_DISPLAY_NAME = 5;
const ATTR_FLAGS = 6;
const ATTR_PRECISION = 7;

const FLAG_HIDDEN = 1;
const CATEGORY_NAME = '__name__';
const CATEGORY_INSTANCEOF = '__instanceof__';
// a type can itself be an instance of another : stop well before any cycle
const MAX_INHERITANCE_DEPTH = 10;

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

export class SvfPropertyDb {
  constructor(
    private readonly ids: string[],
    private readonly offs: number[],
    private readonly avs: number[],
    private readonly attrs: Attr[],
    private readonly vals: (string | number | null)[]
  ) {}

  get objectCount(): number {
    return Math.max(0, this.offs.length - 1);
  }

  hasObject(dbid: number): boolean {
    return Number.isInteger(dbid) && dbid > 0 && dbid < this.offs.length - 1;
  }

  /** The properties of one object, undefined when the dbId is not in the database. */
  getProperties(
    dbid: number,
    options: IGetPropertiesOptions = {}
  ): ISvfObjectProperties | undefined {
    if (!this.hasObject(dbid)) return undefined;
    const inherit = options.inherit !== false;
    const includeHidden = options.includeHidden === true;

    const result: ISvfObjectProperties = {
      dbid,
      externalId: this.ids[dbid] ?? null,
      name: null,
      properties: [],
    };
    const seenAttrs = new Set<number>();
    const types: number[] = [];

    this.forEachPair(dbid, (attrId, attr, value) => {
      const category = attr[ATTR_CATEGORY] ?? '';
      if (category === CATEGORY_NAME) {
        result.name = value == null ? null : String(value);
      } else if (category === CATEGORY_INSTANCEOF) {
        if (typeof value === 'number') types.push(value);
      }
      seenAttrs.add(attrId);
      this.pushProperty(result.properties, attr, value, includeHidden);
    });

    if (inherit) this.mergeTypes(types, seenAttrs, result.properties, includeHidden);
    return result;
  }

  // Adds the properties of the type objects the instance does not set itself,
  // the instance's own value winning. Internal attributes are not inherited.
  private mergeTypes(
    types: number[],
    seenAttrs: Set<number>,
    properties: ISvfProperty[],
    includeHidden: boolean
  ): void {
    const visited = new Set<number>();
    let current = types;
    for (let depth = 0; depth < MAX_INHERITANCE_DEPTH && current.length; depth++) {
      const next: number[] = [];
      for (const typeId of current) {
        if (visited.has(typeId) || !this.hasObject(typeId)) continue;
        visited.add(typeId);
        this.forEachPair(typeId, (attrId, attr, value) => {
          const category = attr[ATTR_CATEGORY] ?? '';
          if (category === CATEGORY_INSTANCEOF) {
            if (typeof value === 'number') next.push(value);
            return;
          }
          if (category.startsWith('__') || seenAttrs.has(attrId)) return;
          seenAttrs.add(attrId);
          this.pushProperty(properties, attr, value, includeHidden);
        });
      }
      current = next;
    }
  }

  private forEachPair(
    dbid: number,
    cb: (attrId: number, attr: Attr, value: string | number | null) => void
  ): void {
    const start = 2 * this.offs[dbid];
    const stop = 2 * this.offs[dbid + 1];
    for (let i = start; i < stop; i += 2) {
      const attr = this.attrs[this.avs[i]];
      if (!Array.isArray(attr)) continue;
      cb(this.avs[i], attr, this.vals[this.avs[i + 1]] ?? null);
    }
  }

  private pushProperty(
    properties: ISvfProperty[],
    attr: Attr,
    value: string | number | null,
    includeHidden: boolean
  ): void {
    const category = attr[ATTR_CATEGORY] ?? '';
    const hidden =
      (attr[ATTR_FLAGS] & FLAG_HIDDEN) !== 0 || category.startsWith('__');
    if (hidden && !includeHidden) return;
    properties.push({
      attributeName: attr[ATTR_NAME],
      displayName: attr[ATTR_DISPLAY_NAME] || attr[ATTR_NAME],
      displayCategory: category,
      displayValue: value,
      type: attr[ATTR_TYPE],
      units: attr[ATTR_UNITS] || null,
      precision: attr[ATTR_PRECISION] ?? 0,
      hidden,
    });
  }
}

// ---------------------------------------------------------------------------
// Loading

export type FileReader = (relPath: string) => Promise<Buffer>;

function isZip(buf: Buffer): boolean {
  return buf.length > 3 && buf[0] === 0x50 && buf[1] === 0x4b; // "PK"
}

function isGzip(buf: Buffer): boolean {
  return buf.length > 2 && buf[0] === 0x1f && buf[1] === 0x8b;
}

function resolveFrom(svfPath: string, uri: string): string {
  const resolved = path.posix.normalize(
    path.posix.join(path.posix.dirname(svfPath), uri)
  );
  if (resolved.startsWith('..')) {
    throw new Error(`The manifest of "${svfPath}" points outside the viewer files ("${uri}")`);
  }
  return resolved;
}

/**
 * The paths of the property database files of an .svf, read from its manifest.
 * An .svf that is not a zip, or a manifest that does not list them, falls back
 * to the usual layout : the files two folders above the .svf.
 */
export async function resolvePropertyDbPaths(
  svfPath: string,
  readFile: FileReader
): Promise<PdbPaths> {
  const defaults = {} as PdbPaths;
  for (const part of Object.keys(PDB_ASSET_TYPES) as PdbPart[]) {
    defaults[part] = resolveFrom(svfPath, `../../objects_${part}.json.gz`);
  }

  const svf = await readFile(svfPath);
  if (!isZip(svf)) return defaults;
  const zip = await JSZip.loadAsync(new Uint8Array(svf));
  const manifestFile = zip.file('manifest.json');
  if (!manifestFile) return defaults;
  const manifest = JSON.parse(await manifestFile.async('string'));
  const assets: { type?: string; URI?: string }[] = manifest?.assets ?? [];

  const paths = { ...defaults };
  for (const part of Object.keys(PDB_ASSET_TYPES) as PdbPart[]) {
    const asset = assets.find((a) => a.type === PDB_ASSET_TYPES[part]);
    if (asset?.URI && !asset.URI.startsWith('embed:')) {
      paths[part] = resolveFrom(svfPath, asset.URI);
    }
  }
  return paths;
}

async function readJson(readFile: FileReader, relPath: string): Promise<any[]> {
  let buf = await readFile(relPath);
  // the hub may already have decompressed it (Content-Encoding: gzip)
  if (isGzip(buf)) buf = await gunzip(buf);
  const json = JSON.parse(buf.toString('utf8'));
  if (!Array.isArray(json)) throw new Error(`"${relPath}" is not a property database file`);
  return json;
}

export async function loadPropertyDb(
  paths: PdbPaths,
  readFile: FileReader
): Promise<SvfPropertyDb> {
  const [ids, offs, avs, attrs, vals] = await Promise.all([
    readJson(readFile, paths.ids),
    readJson(readFile, paths.offs),
    readJson(readFile, paths.avs),
    readJson(readFile, paths.attrs),
    readJson(readFile, paths.vals),
  ]);
  return new SvfPropertyDb(ids, offs, avs, attrs as Attr[], vals);
}

// ---------------------------------------------------------------------------
// Cache
//
// A viewer folder id embeds the model path and its upload timestamp, so the
// files behind a path never change : a parsed database can be kept as long as
// there is room. Parsing is the slow part (the values file of a large model is
// tens of MB), so the last few databases stay in memory.

const DEFAULT_CACHE_SIZE = 5;

export class PropertyDbCache {
  // svf path -> its database files, tiny so kept without limit
  private readonly pathsBySvf = new Map<string, Promise<PdbPaths>>();
  // database key -> database, least recently used first
  private readonly dbs = new Map<string, Promise<SvfPropertyDb>>();

  constructor(
    private readonly readFile: FileReader,
    private readonly maxSize: number = DEFAULT_CACHE_SIZE
  ) {}

  async get(svfPath: string): Promise<SvfPropertyDb> {
    const paths = await this.getPaths(svfPath);
    // several views of one model share the same database
    const key = paths.attrs;
    let db = this.dbs.get(key);
    if (db) {
      this.dbs.delete(key);
      this.dbs.set(key, db);
      return db;
    }
    db = loadPropertyDb(paths, this.readFile);
    this.dbs.set(key, db);
    db.catch(() => {
      if (this.dbs.get(key) === db) this.dbs.delete(key);
    });
    while (this.dbs.size > Math.max(1, this.maxSize)) {
      this.dbs.delete(this.dbs.keys().next().value);
    }
    return db;
  }

  private getPaths(svfPath: string): Promise<PdbPaths> {
    let paths = this.pathsBySvf.get(svfPath);
    if (!paths) {
      paths = resolvePropertyDbPaths(svfPath, this.readFile);
      this.pathsBySvf.set(svfPath, paths);
      paths.catch(() => {
        if (this.pathsBySvf.get(svfPath) === paths) this.pathsBySvf.delete(svfPath);
      });
    }
    return paths;
  }
}

export function getCacheSizeFromEnv(): number {
  const size = parseInt(process.env.BIM_PROPERTY_DB_CACHE_SIZE || '', 10);
  return Number.isInteger(size) && size > 0 ? size : DEFAULT_CACHE_SIZE;
}
