import type { PortId, PortMap, PortsApi } from '../contracts/ports.js';
export interface PortRegistry extends PortsApi {
    register<K extends PortId>(id: K, port: PortMap[K]): void;
    freeze(): void;
}
export declare function createPortRegistry(): PortRegistry;
