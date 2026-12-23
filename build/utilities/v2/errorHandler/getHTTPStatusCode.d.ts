import type { IErrorItem } from '../../../routes/v2/openApiCompo/schemas/IErrorItem';
export declare function getHTTPStatusCode(error: IErrorItem): 400 | 409 | 500 | 401 | 404;
