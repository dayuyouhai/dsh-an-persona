import type { PersonaApiDeps } from '../api_contract.js';
import type { RouteRegistry } from '../../../kernel/contracts/routes.js';
export declare function createHttpRoutes(deps: PersonaApiDeps, registry: RouteRegistry): {
    dispose: () => void;
};
