import type { HttpRequestLike, HttpResponseLike } from '../../core/types.js';
import { type ModelDownloader } from '../../memory/model_download.js';
import type { PersonaApiDeps } from './api_contract.js';
export declare function handleModelKinds(req: HttpRequestLike, res: HttpResponseLike, path: string, deps: Pick<PersonaApiDeps, 'search' | 'factAudit' | 'modelAssets'>, downloader?: ModelDownloader): Promise<boolean>;
