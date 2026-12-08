import type { AtlasCacheHandleForDeps } from '../atlas_cache.js';
import type { PersonaApiDeps } from '../api_contract.js';
import type { RouteSpec } from '../../../kernel/contracts/routes.js';
export declare function createReadRoutes(deps: PersonaApiDeps, atlasCache: AtlasCacheHandleForDeps): RouteSpec[];
