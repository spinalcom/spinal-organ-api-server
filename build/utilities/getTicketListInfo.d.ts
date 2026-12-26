import { ISpinalAPIMiddleware } from '../interfaces';
declare function getTicketListInfo(spinalAPIMiddleware: ISpinalAPIMiddleware, profileId: string, dynamicId: number, includeAttachedItems?: boolean): Promise<Record<string, any>[]>;
export { getTicketListInfo };
export default getTicketListInfo;
