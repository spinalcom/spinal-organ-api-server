import type { SpinalNode } from 'spinal-model-graph';
import { ISpinalAPIMiddleware } from '../interfaces';
import { BasicNode } from '../routes/nodes/interfacesNodes'
import { childrenPage } from 'spinal-model-graph';
import { hubKeepsNodes } from './graphHub';

export interface IChildrenPageQuery {
  offset?: number;
  limit?: number;
  /** set by getChildrenNodesInfo: the number of children before the page was cut */
  total?: number;
}

/**
 * A page of the children of a node on a hub that keeps its nodes as models of the hub: the relations one after the
 * other (in the order of the node), only the children of the page loaded.
 */
async function nativeChildrenPage(node: SpinalNode<any>, relations: string[] | undefined, page: IChildrenPageQuery) {
  const names = (relations && relations.length ? relations : node.getRelationNames()).filter(
    (name) => node.hasRelation(name)
  );
  let skip = page.offset || 0;
  let left = page.limit === undefined ? Infinity : page.limit;
  let total = 0;
  const children: SpinalNode<any>[] = [];
  for (const name of names) {
    const count = (<any>node).getNbChildren(name) as number;
    total += count;
    if (left <= 0) continue;
    if (skip >= count) {
      skip -= count;
      continue;
    }
    const take = Math.min(count - skip, left);
    const part = await childrenPage(node, name, skip, take);
    children.push(...part.nodes);
    left -= part.nodes.length;
    skip = 0;
  }
  page.total = total;
  return children;
}


async function getChildrenNodesInfo(
  spinalAPIMiddleware: ISpinalAPIMiddleware,
  profileId: string,
  dynamicId: number,
  relations?: string[],
  contextId? : number,
  page?: IChildrenPageQuery
)  : Promise<BasicNode[]>{
    // if we have a contextId we will get the children in the context.
    // Additionally , if we have relations we will restrict the children to the relations


    let contextNode = undefined;

    if(contextId){
      contextNode = await spinalAPIMiddleware.load(contextId);
    }
    const node: SpinalNode<any> = await spinalAPIMiddleware.load(dynamicId,profileId);
    const paged = page && (page.offset !== undefined || page.limit !== undefined);
    let children: SpinalNode<any>[];
    if (paged && !contextNode && hubKeepsNodes()) {
      children = await nativeChildrenPage(node, relations, page);
    } else {
      children = await node.getChildren(relations);
      if(contextNode){
        children = children.filter( (child) => {
          return child.belongsToContext(contextNode);
        })
      }
      if (paged) {
        page.total = children.length;
        const from = page.offset || 0;
        children = children.slice(from, page.limit === undefined ? undefined : from + page.limit);
      }
    }
    const childrenInfo: BasicNode[] = [];
    for (const child of children) {
      const info : BasicNode = {
        dynamicId: child._server_id,
        staticId: child.getId().get(),
        name: child.getName().get(),
        type: child.getType().get(),
      };
      childrenInfo.push(info);
    }
    return childrenInfo;


}

export { getChildrenNodesInfo };
export default getChildrenNodesInfo;
