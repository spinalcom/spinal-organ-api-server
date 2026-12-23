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

import { relationDynamicId, relationOwnerId } from './graphHub';
import type { SpinalNode } from 'spinal-model-graph';
import type { Relation } from '../routes/interface/Relation';

function childrensNode(node: SpinalNode<any>): Relation[] {
  const childs = node.children;
  const res: Relation[] = [];
  // childrens relation course
  for (const [relationTypeName, relationTypeMap] of childs) {
    for (const [relationName, relation] of relationTypeMap) {
      const child: Relation = {
        dynamicId: relationDynamicId(relation),
        nodeDynamicId: node._server_id,
        staticId: relation.getId().get(),
        name: relation.getName().get(),
        children_number: relation.getNbChildren(),
      };
      res.push(child);
    }
  }
  return res;
}

async function parentsNode(node: SpinalNode<any>): Promise<Relation[]> {
  const parents = node.parents;
  const auxtab = [];
  let res: Relation[] = [];
  for (const [, ptrList] of parents) {
    for (let i = 0; i < ptrList.length; i++) {
      auxtab.push(ptrList[i].load());
    }
  }
  res = await Promise.all(auxtab).then((values) => {
    return values.map((node) => {
      return {
        dynamicId: relationDynamicId(node),
        nodeDynamicId: relationOwnerId(node),
        staticId: node.getId().get(),
        name: node.getName().get(),
        children_number: node.getNbChildren(),
      };
    });
  });
  return res;
}

export { childrensNode, parentsNode };
