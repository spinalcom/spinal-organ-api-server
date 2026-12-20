"use strict";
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
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.ViewerFileReader = exports.VIEWER_FILES_HUB_PREFIX = void 0;
exports.createHubUrl = createHubUrl;
exports.getHubUrl = getHubUrl;
exports.getLocalViewerFilesPath = getLocalViewerFilesPath;
exports.toViewerFileRelativePath = toViewerFileRelativePath;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
// Where the viewer files of the published models live : the hub's
// `viewerForgeFiles` directory, read from disk when BIM_FILE_LOCAL_PATH points
// at it, otherwise over http from the hub. Shared by the /BIM/file route and
// the routes that read those files server side.
exports.VIEWER_FILES_HUB_PREFIX = '/html/viewerForgeFiles/';
function createHubUrl(urlStr, port, protocol) {
    urlStr = urlStr.startsWith(protocol) ? urlStr : `${protocol}://${urlStr}`;
    urlStr = typeof port !== 'undefined' ? `${urlStr}:${port}` : urlStr;
    return new URL(urlStr);
}
function getHubUrl(config) {
    return createHubUrl(config.spinalConnector.host, config.spinalConnector.port, config.spinalConnector.protocol);
}
/**
 * The value of BIM_FILE_LOCAL_PATH when it names a directory, else null.
 * `warn` logs why a set value is ignored.
 */
function getLocalViewerFilesPath(warn = false) {
    const localPath = (process.env.BIM_FILE_LOCAL_PATH || '').trim();
    if (!localPath)
        return null;
    if (fs.existsSync(localPath) && fs.statSync(localPath).isDirectory()) {
        return localPath;
    }
    if (warn) {
        console.warn(`[BIM/file] BIM_FILE_LOCAL_PATH is set to "${localPath}" but it is not a valid directory. Falling back to the hub proxy.`);
    }
    return null;
}
/**
 * Turns a path as the graph stores it ("/html/viewerForgeFiles/<folder>/...",
 * or a full http url to it) into a path relative to the viewer files directory.
 */
function toViewerFileRelativePath(storedPath) {
    let rel = storedPath;
    const idx = rel.indexOf('viewerForgeFiles/');
    if (idx !== -1)
        rel = rel.slice(idx + 'viewerForgeFiles/'.length);
    rel = rel.replace(/^\/+/, '');
    if (/%[0-9A-Fa-f]{2}/.test(rel)) {
        try {
            rel = decodeURIComponent(rel);
        }
        catch {
            // not an encoded path after all : keep it as is
        }
    }
    return rel;
}
/**
 * Reads the viewer files : from disk first when BIM_FILE_LOCAL_PATH is set,
 * from the hub otherwise or when the file is missing on disk.
 */
class ViewerFileReader {
    hubOrigin;
    localPath;
    constructor(hubOrigin, localPath) {
        this.hubOrigin = hubOrigin;
        this.localPath = localPath;
    }
    static fromConfig(config) {
        return new ViewerFileReader(getHubUrl(config).origin, getLocalViewerFilesPath());
    }
    async read(relPath) {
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
                }
                catch (e) {
                    if (e?.code !== 'ENOENT')
                        throw e;
                }
            }
        }
        const url = `${this.hubOrigin}${exports.VIEWER_FILES_HUB_PREFIX}${normalized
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
exports.ViewerFileReader = ViewerFileReader;
//# sourceMappingURL=bimFileSource.js.map