import type { HttpRequestLike, HttpResponseLike } from '../../core/types.js';
import type { PersonaApiDeps } from './api_contract.js';
export declare function handleSubpluginRead(res: HttpResponseLike, deps: PersonaApiDeps): void;
export declare function handleSubpluginInstall(req: HttpRequestLike, res: HttpResponseLike, deps: PersonaApiDeps): Promise<void>;
export declare function handleSubpluginWrite(req: HttpRequestLike, res: HttpResponseLike, deps: PersonaApiDeps): Promise<void>;
