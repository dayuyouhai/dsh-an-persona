import type { HttpRequestLike, HttpResponseLike } from '../../core/types.js';
import type { PersonaApiDeps } from './api_contract_deps.js';
export declare function handleDayCuesWrite(req: HttpRequestLike, res: HttpResponseLike, path: string, method: string, deps: Pick<PersonaApiDeps, 'dayCues'>): Promise<boolean>;
