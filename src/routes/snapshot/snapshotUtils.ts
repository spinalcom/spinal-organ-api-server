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

import { promises as fs } from 'fs';
import { hostname } from 'os';
import { dirname, isAbsolute, resolve } from 'path';
import { FileSystem } from 'spinal-core-connectorjs';
import { SpinalNode } from 'spinal-model-graph';
import config from '../../config';

/**
 * Header of a snapshot file, also returned by the route.
 *
 * @export
 * @interface ISnapshotMeta
 */
export interface ISnapshotMeta {
  /** format version of the file, bump it on any breaking change */
  version: number;
  /** ISO date of the moment the snapshot was taken */
  createdAt: string;
  /** path of the digital twin the organ is connected to */
  digitalTwinPath: string | null;
  /** number of models loaded in the FileSystem when the snapshot ran */
  objectCount: number;
  /** number of those entries that are SpinalNode (what the file contains) */
  nodeCount: number;
}

/**
 * Content of a snapshot file : the header followed by the dynamic ids
 * (`_server_id`) of the nodes, which is all that is needed to load them back
 * through `spinalAPIMiddleware.load()`.
 *
 * @export
 * @interface ISnapshotFile
 */
export interface ISnapshotFile extends ISnapshotMeta {
  nodes: number[];
}

/**
 * What `writeNodeSnapshot` returns : the header of the file it just wrote,
 * plus where it wrote it and how long it took.
 *
 * @export
 * @interface ISnapshotResult
 */
export interface ISnapshotResult extends ISnapshotMeta {
  /** absolute path of the written file */
  file: string;
  /** time the snapshot took, in milliseconds */
  durationMs: number;
}

const SNAPSHOT_VERSION = 1;

/** number of ids written between two yields to the event loop */
const CHUNK_SIZE = 5000;

/** number of ids per line in the written file, only there to keep it readable */
const IDS_PER_LINE = 20;

/**
 * Absolute path of the file the snapshot is written to. Overridable through
 * the SNAPSHOT_FILE environment variable (relative paths are resolved from the
 * working directory of the organ).
 *
 * @export
 * @return {*}  {string}
 */
export function getSnapshotFilePath(): string {
  const configured = process.env.SNAPSHOT_FILE || 'snapshots/nodes.json';
  return isAbsolute(configured) ? configured : resolve(process.cwd(), configured);
}

type ModelCallback = (model: unknown, serverId: number) => void;

/**
 * Calls callback for every model loaded in the FileSystem, with its server id.
 *
 * From spinal-core-connectorjs 2.5.27, `FileSystem._objects` is a proxy over
 * the model table : `Object.keys` on it builds a string per model, which runs
 * the organ out of memory on a big digital twin (11M models), and V8 caps it
 * at 2^23 keys anyway. `FileSystem.forEachModel` walks the table directly.
 * Older connectors don't have it and hold a plain object, walked with
 * `Object.keys` as before.
 *
 * @param {ModelCallback} callback
 */
function forEachLoadedModel(callback: ModelCallback): void {
  const fileSystem = FileSystem as typeof FileSystem & {
    forEachModel?: (callback: ModelCallback) => void;
  };
  if (typeof fileSystem.forEachModel === 'function') {
    fileSystem.forEachModel(callback);
    return;
  }
  const objects = FileSystem._objects;
  for (const key of Object.keys(objects)) callback(objects[key], Number(key));
}

/**
 * Walks the models loaded in the FileSystem and writes the `_server_id` of
 * every SpinalNode into the snapshot file. The file is meant to be replayed later on
 * to warm up the FileSystem cache, so it is written to a temporary file then
 * renamed : a reader never sees a half written snapshot.
 *
 * The walk is chunked and yields to the event loop between chunks to avoid
 * blocking the API server on a big digital twin.
 *
 * @export
 * @return {*}  {Promise<ISnapshotResult>}
 */
export async function writeNodeSnapshot(): Promise<ISnapshotResult> {
  const startedAt = Date.now();
  const filePath = getSnapshotFilePath();
  // one temporary file per process : the instances of a cluster, or the
  // containers sharing a snapshot volume (all pid 1), may write it at once
  const tmpPath = `${filePath}.${hostname()}-${process.pid}.tmp`;

  // Collect the ids in one synchronous walk : the FileSystem keeps loading
  // objects while we write the file.
  const serverIds: number[] = [];
  let objectCount = 0;
  forEachLoadedModel((model, serverId) => {
    objectCount += 1;
    if (model instanceof SpinalNode) serverIds.push(serverId);
  });

  const meta: ISnapshotMeta = {
    version: SNAPSHOT_VERSION,
    createdAt: new Date(startedAt).toISOString(),
    digitalTwinPath: config.file.path ?? null,
    objectCount,
    nodeCount: serverIds.length,
  };

  await fs.mkdir(dirname(filePath), { recursive: true });
  const handle = await fs.open(tmpPath, 'w');
  try {
    // the header is written without its closing brace so that the ids can be
    // streamed after it instead of being kept in memory
    const header = JSON.stringify(meta, null, 2).replace(/\}$/, '').trimEnd();
    await handle.write(`${header},\n  "nodes": [`);

    let parts: string[] = [];
    for (let i = 0; i < serverIds.length; i += 1) {
      const separator = i === 0 ? '' : ',';
      const lineBreak = i % IDS_PER_LINE === 0 ? '\n    ' : ' ';
      parts.push(`${separator}${lineBreak}${serverIds[i]}`);
      if (parts.length >= CHUNK_SIZE) {
        await handle.write(parts.join(''));
        parts = [];
        await new Promise((resolve) => setImmediate(resolve));
      }
    }
    if (parts.length > 0) await handle.write(parts.join(''));
    await handle.write(`${serverIds.length > 0 ? '\n  ' : ''}]\n}\n`);
  } finally {
    await handle.close();
  }
  await fs.rename(tmpPath, filePath);

  return { ...meta, file: filePath, durationMs: Date.now() - startedAt };
}

/** a snapshot walks the whole FileSystem, only run one at a time */
let snapshotRunning = false;

/**
 * Writes the node snapshot unless one is already being written by this
 * process, in which case it resolves to null. Shared by the route and the
 * automatic snapshot taken after the preloading script.
 *
 * @export
 * @return {*}  {(Promise<ISnapshotResult | null>)}
 */
export async function takeNodeSnapshot(): Promise<ISnapshotResult | null> {
  if (snapshotRunning) return null;
  snapshotRunning = true;
  try {
    return await writeNodeSnapshot();
  } finally {
    snapshotRunning = false;
  }
}

/**
 * Reads the snapshot file back. Returns null when there is none, so that a
 * caller can simply skip its preloading.
 *
 * @export
 * @return {*}  {(Promise<ISnapshotFile | null>)}
 */
export async function readNodeSnapshot(): Promise<ISnapshotFile | null> {
  const filePath = getSnapshotFilePath();
  let content: string;
  try {
    content = await fs.readFile(filePath, 'utf8');
  } catch (error) {
    if (error?.code === 'ENOENT') return null;
    throw error;
  }
  const snapshot = JSON.parse(content) as ISnapshotFile;
  if (!Array.isArray(snapshot?.nodes)) {
    throw new Error(`Invalid snapshot file ${filePath} : no "nodes" array`);
  }
  return snapshot;
}
