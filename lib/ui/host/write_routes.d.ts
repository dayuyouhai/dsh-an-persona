import type { HttpRequestLike, HttpResponseLike } from '../../core/types.js';
import type { PersonaApiDeps } from './api_contract.js';
export declare function handleWrite(path: string, req: HttpRequestLike, res: HttpResponseLike, deps: PersonaApiDeps): Promise<void>;
