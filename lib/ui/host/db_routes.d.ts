import type { HttpResponseLike } from '../../core/types.js';
import type { PersonaApiDeps } from './api_contract.js';
export declare function handleDbRead(path: string, url: URL, res: HttpResponseLike, deps: PersonaApiDeps): Promise<boolean>;
