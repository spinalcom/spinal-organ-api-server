export {};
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
