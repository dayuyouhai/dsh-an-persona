import type { HttpRequestLike, HttpResponseLike } from '../../core/types.js';
import type { PersonaApiDeps } from './api_contract.js';
export declare function handleFactRevise(req: HttpRequestLike, res: HttpResponseLike, deps: PersonaApiDeps): Promise<void>;
export declare function handleFactRetract(req: HttpRequestLike, res: HttpResponseLike, deps: PersonaApiDeps): Promise<void>;
