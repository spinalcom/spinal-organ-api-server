import { ISpinalAPIMiddleware } from '../interfaces';
import { BasicNode } from '../routes/nodes/interfacesNodes';
export interface IChildrenPageQuery {
    offset?: number;
    limit?: number;
    /** set by getChildrenNodesInfo: the number of children before the page was cut */
    total?: number;
}
declare function getChildrenNodesInfo(spinalAPIMiddleware: ISpinalAPIMiddleware, profileId: string, dynamicId: number, relations?: string[], contextId?: number, page?: IChildrenPageQuery): Promise<BasicNode[]>;
export { getChildrenNodesInfo };
export default getChildrenNodesInfo;
