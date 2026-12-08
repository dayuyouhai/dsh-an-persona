import type { HttpRequestLike, HttpResponseLike } from '../../core/types.js';
import type { PersonaApiDeps } from './api_contract.js';
export declare function handleModelUpload(req: HttpRequestLike, res: HttpResponseLike, path: string, deps: Pick<PersonaApiDeps, 'modelAssets' | 'factAudit' | 'search'>, clearDownload?: (kind: 'vector' | 'fact') => void): Promise<boolean>;
