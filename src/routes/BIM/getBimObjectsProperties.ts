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

import type { Express } from 'express';
import validate from 'express-zod-safe';
import { z } from 'zod';
import type { SpinalNode } from 'spinal-model-graph';
import type { ISpinalAPIMiddleware } from '../../interfaces';
import { getProfileId } from '../../utilities/requestUtilities';
import { toViewerFileRelativePath, ViewerFileReader } from './bimFileSource';
import {
  getCacheSizeFromEnv,
  PropertyDbCache,
  type ISvfObjectProperties,
} from './svfPropertyDb';

const BIM_FILE_CONTEXT_NAME = 'BimFileContext';
const BIM_FILE_CONTEXT_RELATION = 'hasBimFile';
const MAX_SERVER_IDS = 10000;
const MAX_DBIDS = 50000;

interface IModelInfo {
  dynamicId: number;
  staticId: string;
  name: string;
  type: string;
}

interface IBimObjectProperties extends ISvfObjectProperties {
  serverId?: number;
}

interface IBimFileProperties {
  model: IModelInfo;
  objects: IBimObjectProperties[];
  notFound: number[];
  error?: string;
}

// what is asked of one BIM file : dbId -> the server id it was asked by, if any
interface IFileRequest {
  bimFileId: string | number;
  bimFile: SpinalNode | undefined;
  dbids: Map<number, number | undefined>;
}

const bodySchema = z
  .strictObject({
    serverIds: z.array(z.number().int().positive()).max(MAX_SERVER_IDS).optional(),
    bimObjects: z
      .array(
        z.strictObject({
          bimFileId: z.union([z.string().min(1), z.number().int().positive()]),
          dbids: z.array(z.number().int()).max(MAX_DBIDS),
        })
      )
      .optional(),
    inherit: z.boolean().optional(),
    includeHidden: z.boolean().optional(),
  })
  .refine((b) => (b.serverIds?.length ?? 0) + (b.bimObjects?.length ?? 0) > 0, {
    message: 'Give at least one of serverIds or bimObjects',
  });

async function getBimFiles(
  spinalAPIMiddleware: ISpinalAPIMiddleware,
  profileId: string
): Promise<SpinalNode[]> {
  const graph = await spinalAPIMiddleware.getProfileGraph(profileId);
  if (!graph) throw { code: 401, message: `No graph found for ${profileId}` };
  const contexts: SpinalNode[] = await graph.getChildren('hasContext');
  const res: SpinalNode[] = [];
  for (const context of contexts) {
    if (context.getName().get() !== BIM_FILE_CONTEXT_NAME) continue;
    res.push(...(await context.getChildren(BIM_FILE_CONTEXT_RELATION)));
  }
  return res;
}

function findBimFile(bimFiles: SpinalNode[], id: string | number): SpinalNode | undefined {
  return bimFiles.find(
    (f) =>
      f.getId().get() === id ||
      f._server_id === id ||
      (typeof id === 'string' && /^\d+$/.test(id) && f._server_id === Number(id))
  );
}

// The .svf of the current version of a BIM file, as a path relative to the
// viewer files directory.
async function getSvfPath(
  spinalAPIMiddleware: ISpinalAPIMiddleware,
  bimFile: SpinalNode
): Promise<string | undefined> {
  const element: any = await bimFile.element?.load();
  if (!element?.currentVersion) return undefined;
  const version: any = await spinalAPIMiddleware.loadPtr(element.currentVersion);
  const items = version?.items;
  if (!items) return undefined;
  for (let i = 0; i < items.length; i++) {
    const p: string | undefined = items[i].path?.get();
    if (p && p.toLowerCase().endsWith('.svf')) return toViewerFileRelativePath(p);
  }
  return undefined;
}

function modelInfo(bimFile: SpinalNode): IModelInfo {
  return {
    dynamicId: bimFile._server_id,
    staticId: bimFile.getId().get(),
    name: bimFile.getName().get(),
    type: bimFile.getType().get(),
  };
}

module.exports = function (logger, app: Express, spinalAPIMiddleware: ISpinalAPIMiddleware) {
  let cache: PropertyDbCache;
  const getCache = () => {
    if (!cache) {
      const reader = ViewerFileReader.fromConfig(spinalAPIMiddleware.config);
      cache = new PropertyDbCache((p) => reader.read(p), getCacheSizeFromEnv());
    }
    return cache;
  };

  /**
   * @swagger
   * /api/v1/BIM/getBimObjectsProperties:
   *   post:
   *     security:
   *       - bearerAuth:
   *         - readOnly
   *     summary: Read the BIM properties of objects from their model file
   *     description: >-
   *       Returns the properties the model file holds for BIM objects - the ones the viewer shows in its
   *       properties panel - without loading the model in a viewer. They are read from the property
   *       database of the `.svf` of the current version of each BIM file.
   *
   *
   *       The objects can be given two ways, together or not :
   *
   *        * `serverIds` - dynamic IDs of `BIMObject` nodes; their BIM file and dbId are taken from the
   *          node;
   *
   *        * `bimObjects` - per BIM file, the dbIds as the viewer knows them. `bimFileId` accepts
   *          either the dynamic ID or the static ID of the BIM file.
   *
   *
   *       The answer holds one entry per BIM file. A dbId absent from the model is listed in that
   *       entry's `notFound`; a server ID that is not a readable `BIMObject` is listed in
   *       `serverIdsNotFound`; a BIM file that is unknown or whose model cannot be read has an
   *       `error` and all its dbIds in `notFound`.
   *
   *
   *       By default the properties of the object's type (`__instanceof__`, as Revit families and
   *       types) are merged in, the object's own value winning, and the hidden and internal
   *       attributes are left out.
   *
   *
   *       The parsed property databases are kept in memory, the last `BIM_PROPERTY_DB_CACHE_SIZE`
   *       (default 5) of them, so the first request on a model is the slow one.
   *     tags:
   *       - BIM
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             properties:
   *               serverIds:
   *                 description: Dynamic IDs of BIMObject nodes.
   *                 type: array
   *                 items:
   *                   type: integer
   *               bimObjects:
   *                 type: array
   *                 items:
   *                   type: object
   *                   required:
   *                     - bimFileId
   *                     - dbids
   *                   properties:
   *                     bimFileId:
   *                       description: Dynamic ID or static ID of the BIM file.
   *                       oneOf:
   *                         - type: string
   *                         - type: integer
   *                     dbids:
   *                       description: The dbIds as the viewer knows them.
   *                       type: array
   *                       items:
   *                         type: integer
   *               inherit:
   *                 description: Merge in the properties of the object's type. Default true.
   *                 type: boolean
   *               includeHidden:
   *                 description: Keep the hidden and internal (`__...__`) attributes. Default false.
   *                 type: boolean
   *           example:
   *             serverIds: [123456]
   *             bimObjects:
   *               - bimFileId: SpinalNode-1d2e3f4a-0000-0000-0000-000000000000-18a1b2c3d4e
   *                 dbids: [1203, 1204]
   *     responses:
   *       200:
   *         description: The properties, per BIM file.
   *         content:
   *           application/json:
   *             schema:
   *               $ref: '#/components/schemas/IBimObjectsProperties'
   *       400:
   *         description: The body is not valid.
   *       401:
   *         description: No graph found for the profile.
   *       500:
   *         description: The properties could not be read.
   */
  app.post(
    '/api/v1/BIM/getBimObjectsProperties',
    validate({ body: bodySchema }),
    async (req, res) => {
      try {
        const profileId = getProfileId(req);
        const { serverIds = [], bimObjects = [], inherit, includeHidden } = req.body;
        const bimFiles = await getBimFiles(spinalAPIMiddleware, profileId);

        // group what is asked per BIM file
        const requests = new Map<string, IFileRequest>();
        const addDbid = (bimFileId: string | number, dbid: number, serverId?: number) => {
          // a file can be named by its static or its dynamic id : group by the file
          const bimFile = findBimFile(bimFiles, bimFileId);
          const key = bimFile ? bimFile.getId().get() : `?${bimFileId}`;
          let r = requests.get(key);
          if (!r) {
            r = { bimFileId, bimFile, dbids: new Map() };
            requests.set(key, r);
          }
          if (!r.dbids.has(dbid) || serverId !== undefined) r.dbids.set(dbid, serverId);
        };

        const serverIdsNotFound: number[] = [];
        await Promise.all(
          serverIds.map(async (serverId) => {
            try {
              const node: SpinalNode = await spinalAPIMiddleware.load(serverId, profileId);
              const bimFileId = node?.info?.bimFileId?.get();
              const dbid = node?.info?.dbid?.get();
              if (!bimFileId || typeof dbid !== 'number') throw new Error('not a BIMObject');
              addDbid(bimFileId, dbid, serverId);
            } catch {
              serverIdsNotFound.push(serverId);
            }
          })
        );
        for (const { bimFileId, dbids } of bimObjects) {
          for (const dbid of dbids) addDbid(bimFileId, dbid);
        }

        const results: IBimFileProperties[] = [];
        for (const { bimFileId, bimFile, dbids } of requests.values()) {
          if (!bimFile) {
            results.push({
              model: {
                dynamicId: typeof bimFileId === 'number' ? bimFileId : null,
                staticId: typeof bimFileId === 'string' ? bimFileId : null,
                name: null,
                type: null,
              },
              objects: [],
              notFound: [...dbids.keys()],
              error: 'BIM file not found',
            });
            continue;
          }
          const entry: IBimFileProperties = {
            model: modelInfo(bimFile),
            objects: [],
            notFound: [],
          };
          results.push(entry);
          try {
            // eslint-disable-next-line no-await-in-loop
            const svfPath = await getSvfPath(spinalAPIMiddleware, bimFile);
            if (!svfPath) throw new Error('The BIM file has no .svf in its current version');
            // eslint-disable-next-line no-await-in-loop
            const db = await getCache().get(svfPath);
            for (const [dbid, serverId] of dbids) {
              const props = db.getProperties(dbid, { inherit, includeHidden });
              if (!props) {
                entry.notFound.push(dbid);
                continue;
              }
              entry.objects.push(
                serverId === undefined ? props : { serverId, ...props }
              );
            }
          } catch (e: any) {
            console.error(`[BIM/getBimObjectsProperties] ${entry.model.name}:`, e);
            entry.error = e?.message ?? String(e);
            entry.objects = [];
            entry.notFound = [...dbids.keys()];
          }
        }

        serverIdsNotFound.sort((a, b) => a - b);
        res.json({ results, serverIdsNotFound });
      } catch (error: any) {
        if (error?.code && error?.message) {
          return res.status(error.code).send(error.message);
        }
        console.error(error);
        return res.status(500).send('Failed to read the BIM properties');
      }
    }
  );
};

/**
 * @swagger
 * components:
 *   schemas:
 *     IBimObjectsProperties:
 *       type: object
 *       properties:
 *         results:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/IBimFileProperties'
 *         serverIdsNotFound:
 *           description: The server IDs that are not a BIMObject this profile can read.
 *           type: array
 *           items:
 *             type: integer
 *       required:
 *         - results
 *         - serverIdsNotFound
 *     IBimFileProperties:
 *       type: object
 *       properties:
 *         model:
 *           $ref: '#/components/schemas/IModel'
 *         objects:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/IBimObjectProperties'
 *         notFound:
 *           description: The dbIds asked for this file that are not in its model.
 *           type: array
 *           items:
 *             type: integer
 *         error:
 *           description: Why the model of this file could not be read, when it could not.
 *           type: string
 *       required:
 *         - model
 *         - objects
 *         - notFound
 *     IBimObjectProperties:
 *       type: object
 *       properties:
 *         serverId:
 *           description: The server ID it was asked by, when asked through serverIds.
 *           type: integer
 *         dbid:
 *           type: integer
 *         externalId:
 *           type: string
 *           nullable: true
 *         name:
 *           type: string
 *           nullable: true
 *         properties:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/ISvfProperty'
 *       required:
 *         - dbid
 *         - externalId
 *         - name
 *         - properties
 *     ISvfProperty:
 *       type: object
 *       properties:
 *         attributeName:
 *           type: string
 *         displayName:
 *           type: string
 *         displayCategory:
 *           type: string
 *         displayValue:
 *           nullable: true
 *           oneOf:
 *             - type: string
 *             - type: number
 *         type:
 *           description: >-
 *             The attribute type : 0 unknown, 1 boolean, 2 integer, 3 double, 4 float, 10 blob,
 *             11 dbKey, 20 string, 21 localizable string, 22 date time, 23 geo location, 24 position.
 *           type: integer
 *         units:
 *           type: string
 *           nullable: true
 *         precision:
 *           type: integer
 *         hidden:
 *           type: boolean
 *       required:
 *         - attributeName
 *         - displayName
 *         - displayCategory
 *         - displayValue
 *         - type
 *         - units
 *         - precision
 *         - hidden
 */
