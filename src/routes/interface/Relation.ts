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
