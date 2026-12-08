import type { HttpResponseLike, HttpRequestLike } from '../../core/types.js';
import type { PersonaApiDeps } from './api_contract.js';
export declare function handleWeatherWrite(req: HttpRequestLike, res: HttpResponseLike, deps: PersonaApiDeps): Promise<void>;
