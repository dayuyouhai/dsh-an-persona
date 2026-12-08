export declare const EVENTS: {
    readonly gatingDecided: "behavior/gating-decided";
    readonly loopTicked: "controller/ticked";
    readonly memoryAppended: "memory/appended";
    readonly traceRecorded: "tracing/recorded";
    readonly doctorChecked: "ui/doctor-checked";
};
export type EventName = (typeof EVENTS)[keyof typeof EVENTS];
