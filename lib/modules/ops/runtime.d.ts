import type { BackupDbLike, BackupFacade, BackupSettingsLike } from './backup/service.js';
import type { OpsPort } from '../../kernel/contracts/ports.js';
export interface MaintenancePort {
    due(): boolean;
    run(): void;
    compact?: () => void;
}
export interface OpsModuleDeps {
    enabled: boolean;
    dataDir: string;
    backupSettings: BackupSettingsLike;
    db?: BackupDbLike;
    maintenance: MaintenancePort;
    vectors?: OpsPort['vectors'];
}
export interface OpsModule {
    backup: BackupFacade;
    maintenance: MaintenancePort;
    port: OpsPort;
}
export declare function setupOpsModule(deps: OpsModuleDeps): OpsModule;
