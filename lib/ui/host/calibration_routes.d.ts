import type { HttpRequestLike, HttpResponseLike } from '../../core/types.js';
import type { CalibrationApi } from './calibration.js';
export declare function handleCalibration(req: HttpRequestLike, res: HttpResponseLike, path: string, method: string, calibration: CalibrationApi | undefined): Promise<boolean>;
