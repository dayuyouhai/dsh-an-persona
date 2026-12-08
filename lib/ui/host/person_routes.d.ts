import type { HttpRequestLike, HttpResponseLike } from '../../core/types.js';
import type { PersonaApiDeps } from './api_contract.js';
export declare function handlePersonRetire(req: HttpRequestLike, res: HttpResponseLike, deps: PersonaApiDeps): Promise<void>;
export declare function handlePersonRevise(req: HttpRequestLike, res: HttpResponseLike, deps: PersonaApiDeps): Promise<void>;
export declare function handlePersonDelete(req: HttpRequestLike, res: HttpResponseLike, deps: PersonaApiDeps): Promise<void>;
