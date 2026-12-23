/**
 * @swagger
 * components:
 *   schemas:
 *     Relation:
 *       type: "object"
 *       properties:
 *         dynamicId:
 *           type: "integer"
 *           nullable: true
 *           description: "Dynamic ID of the relation; null on a converted hub (name the relation by nodeDynamicId and name)"
 *         nodeDynamicId:
 *           type: "integer"
 *           description: "Dynamic ID of the node the relation belongs to"
 *         staticId:
 *           type: "string"
 *         name:
 *           type: "string"
 *         children_number:
 *           type: "integer"
 */
export interface Relation {
    /** null on a hub that keeps its nodes as models of the hub (converted): name the relation by nodeDynamicId + name */
    dynamicId: number | null;
    /** the node the relation belongs to */
    nodeDynamicId?: number;
    staticId: string;
    name: string;
    children_number: number;
}
