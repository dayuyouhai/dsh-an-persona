import type { HttpRequestLike, HttpResponseLike } from '../../core/types.js';
import type { PersonaApiDeps } from './api_contract.js';
export declare function handleSearchWrites(req: HttpRequestLike, res: HttpResponseLike, path: string, deps: PersonaApiDeps): Promise<boolean>;
