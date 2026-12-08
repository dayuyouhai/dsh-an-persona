export type TriggerSource = 'message' | 'heartbeat' | 'command' | 'timer';
export declare function isAutonomousTrigger(trigger: TriggerSource): boolean;
