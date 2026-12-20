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

import * as fs from 'fs';
import * as path from 'path';
import type { IConfig } from '../../interfaces';

// Where the viewer files of the published models live : the hub's
// `viewerForgeFiles` directory, read from disk when BIM_FILE_LOCAL_PATH points
// at it, otherwise over http from the hub. Shared by the /BIM/file route and
// the routes that read those files server side.

export const VIEWER_FILES_HUB_PREFIX = '/html/viewerForgeFiles/';

export function createHubUrl(
  urlStr: string,
  port: number | string | undefined,
  protocol: string
): URL {
  urlStr = urlStr.startsWith(protocol) ? urlStr : `${protocol}://${urlStr}`;
  urlStr = typeof port !== 'undefined' ? `${urlStr}:${port}` : urlStr;
  return new URL(urlStr);
}

export function getHubUrl(config: IConfig): URL {
  return createHubUrl(
    config.spinalConnector.host,
    config.spinalConnector.port,
    config.spinalConnector.protocol
  );
}

/**
 * The value of BIM_FILE_LOCAL_PATH when it names a directory, else null.
 * `warn` logs why a set value is ignored.
 */
export function getLocalViewerFilesPath(warn = false): string | null {
  const localPath = (process.env.BIM_FILE_LOCAL_PATH || '').trim();
  if (!localPath) return null;
  if (fs.existsSync(localPath) && fs.statSync(localPath).isDirectory()) {
    return localPath;
  }
  if (warn) {
    console.warn(
      `[BIM/file] BIM_FILE_LOCAL_PATH is set to "${localPath}" but it is not a valid directory. Falling back to the hub proxy.`
    );
  }
  return null;
}

/**
 * Turns a path as the graph stores it ("/html/viewerForgeFiles/<folder>/...",
 * or a full http url to it) into a path relative to the viewer files directory.
 */
export function toViewerFileRelativePath(storedPath: string): string {
  let rel = storedPath;
  const idx = rel.indexOf('viewerForgeFiles/');
  if (idx !== -1) rel = rel.slice(idx + 'viewerForgeFiles/'.length);
  rel = rel.replace(/^\/+/, '');
  if (/%[0-9A-Fa-f]{2}/.test(rel)) {
    try {
      rel = decodeURIComponent(rel);
    } catch {
      // not an encoded path after all : keep it as is
    }
  }
  return rel;
}

/**
 * Reads the viewer files : from disk first when BIM_FILE_LOCAL_PATH is set,
 * from the hub otherwise or when the file is missing on disk.
 */
export class ViewerFileReader {
  constructor(
    private readonly hubOrigin: string,
    private readonly localPath: string | null
  ) {}

  static fromConfig(config: IConfig): ViewerFileReader {
    return new ViewerFileReader(
      getHubUrl(config).origin,
      getLocalViewerFilesPath()
    );
  }

  async read(relPath: string): Promise<Buffer> {
    const normalized = path.posix.normalize(relPath.replace(/^\/+/, ''));
    if (normalized.startsWith('..') || path.posix.isAbsolute(normalized)) {
      throw new Error(`Invalid viewer file path "${relPath}"`);
    }
    if (this.localPath) {
      const root = path.resolve(this.localPath);
      const file = path.resolve(root, normalized);
      if (file.startsWith(root + path.sep)) {
        try {
          return await fs.promises.readFile(file);
        } catch (e: any) {
          if (e?.code !== 'ENOENT') throw e;
        }
      }
    }
    const url = `${this.hubOrigin}${VIEWER_FILES_HUB_PREFIX}${normalized
      .split('/')
      .map(encodeURIComponent)
      .join('/')}`;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Viewer file "${normalized}" not found (hub answered ${res.status})`);
    }
    return Buffer.from(await res.arrayBuffer());
  }
}
