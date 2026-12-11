import type { HttpRequestLike, HttpResponseLike } from '../../core/types.js';
import type { PersonaApiDeps } from './api_contract.js';
export declare function setModelSourceStateDir(dir: string | undefined): void;
export declare function setModelSourceDshHome(dir: string | undefined): void;
export declare function handleModelSource(req: HttpRequestLike, res: HttpResponseLike, path: string, deps: Pick<PersonaApiDeps, 'search' | 'modelCatalog' | 'dbMaintenance'>): Promise<boolean>;
