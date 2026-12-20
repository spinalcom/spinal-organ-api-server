"use strict";
/*
 * Copyright 2020 SpinalCom - www.spinalcom.com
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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const proxy = require('express-http-proxy');
const morgan = require("morgan");
const bimFileSource_1 = require("../bimFileSource");
module.exports = function (logger, app, spinalAPIMiddleware) {
    const hubUrl = (0, bimFileSource_1.getHubUrl)(spinalAPIMiddleware.config);
    // Cache policy for the viewer/BIM files.
    // A folder id embeds the model path + an upload timestamp, so a given id is
    // immutable: re-publishing a model produces a new id (a new URL). That makes a
    // long-lived, `immutable` cache safe and is the single biggest strain reducer,
    // since the viewer fetches many small files per model and reloads / different
    // users keep hitting the same building.
    //   BIM_FILE_CACHE_MAXAGE     max-age in seconds (0 / unset = no caching, the
    //                             historical behaviour)
    //   BIM_FILE_CACHE_IMMUTABLE  add the `immutable` directive (default on once a
    //                             max-age is set)
    const cacheMaxAgeSeconds = parseInt(process.env.BIM_FILE_CACHE_MAXAGE || '0', 10) || 0;
    const cacheImmutable = cacheMaxAgeSeconds > 0 &&
        ['1', 'true', 'yes'].includes((process.env.BIM_FILE_CACHE_IMMUTABLE || '1').toLowerCase());
    const cacheControl = cacheMaxAgeSeconds > 0
        ? `public, max-age=${cacheMaxAgeSeconds}${cacheImmutable ? ', immutable' : ''}`
        : null;
    if (cacheControl) {
        console.log(`[BIM/file] Cache-Control policy: ${cacheControl}`);
    }
    const proxyHub = proxy(hubUrl.origin, {
        limit: '1tb', // 1 tb
        proxyReqPathResolver: function (req) {
            const url = req.url;
            return `${bimFileSource_1.VIEWER_FILES_HUB_PREFIX}${url.replace(/^\/+/, '')}`;
        },
        // Apply the same cache policy to files fetched from the hub so proxied
        // responses get cached by the browser too (only on successful responses).
        userResHeaderDecorator: cacheControl
            ? function (headers, _userReq, _userRes, _proxyReq, proxyRes) {
                if (proxyRes.statusCode >= 200 && proxyRes.statusCode < 300) {
                    headers['cache-control'] = cacheControl;
                }
                return headers;
            }
            : undefined,
    });
    // Local file mode.
    // When BIM_FILE_LOCAL_PATH points to the spinalhub's `viewerForgeFiles`
    // directory, the viewer/BIM files are served straight from disk instead of
    // being proxied to the http-server on every request.
    // The static handler uses `fallthrough: true`, so any file that is missing
    // locally transparently falls back to the hub proxy
    const localPath = (0, bimFileSource_1.getLocalViewerFilesPath)(true);
    let localStatic = null;
    if (localPath) {
        localStatic = express_1.default.static(localPath, {
            index: false,
            redirect: false,
            fallthrough: true, // missing file -> fall back to the hub proxy
            maxAge: cacheMaxAgeSeconds * 1000, // express expects milliseconds
            immutable: cacheImmutable,
        });
        console.log(`[BIM/file] Local file mode ENABLED, serving from disk: ${localPath}`);
    }
    /**
     * @swagger
     * /BIM/file/{path}:
     *   get:
     *     security:
     *       - bearerAuth:
     *         - readOnly
     *     summary: Serve a viewer model file
     *     description: >-
     *       Serves the viewer files of the published BIM models - the many small files an Autodesk-style
     *       viewer fetches while loading a model. Everything under `/BIM/file/` is served, so `path` is
     *       the file path inside the hub's `viewerForgeFiles` directory.
     *
     *
     *       Two modes, decided by the organ's configuration :
     *
     *        * **proxy** (default) - the request is forwarded to the hub;
     *
     *        * **local** - when `BIM_FILE_LOCAL_PATH` points at the hub's `viewerForgeFiles` directory,
     *          files are read straight from disk, and any file missing locally silently falls back to the
     *          proxy.
     *
     *
     *       Caching is controlled by `BIM_FILE_CACHE_MAXAGE` (seconds) and `BIM_FILE_CACHE_IMMUTABLE`.
     *       It is safe to cache these aggressively : a viewer folder id embeds the model path and its
     *       upload timestamp, so re-publishing a model produces a new URL rather than new content at the
     *       old one.
     *
     *
     *       The handler is mounted for every HTTP method, and this is not a JSON route : the body is the
     *       file itself.
     *     tags:
     *       - BIM
     *     parameters:
     *       - in: path
     *         name: path
     *         description: Path of the file inside the viewer files directory.
     *         required: true
     *         schema:
     *           type: string
     *     responses:
     *       200:
     *         description: The file content.
     *         content:
     *           application/octet-stream:
     *             schema:
     *               type: string
     *               format: binary
     *       404:
     *         description: The file exists neither locally nor on the hub.
     */
    const handlers = [morgan('tiny')];
    if (localStatic)
        handlers.push(localStatic);
    handlers.push(proxyHub);
    app.use('/BIM/file', ...handlers);
};
//# sourceMappingURL=viewer.js.map