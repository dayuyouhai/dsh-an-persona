import type { HttpRequestLike, HttpResponseLike } from '../../core/types.js';
import { type ModelDownloader } from '../../memory/model_download.js';
import { type ModelKind } from '../../memory/model_paths.js';
import type { PersonaApiDeps } from './api_contract.js';
export declare function clearDownloadTask(kind: ModelKind, deps: Pick<PersonaApiDeps, 'search' | 'factAudit'>, releaseId?: string): boolean;
export declare function handleModelKinds(req: HttpRequestLike, res: HttpResponseLike, path: string, deps: Pick<PersonaApiDeps, 'search' | 'factAudit' | 'modelAssets'>, downloader?: ModelDownloader): Promise<boolean>;
