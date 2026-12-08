import { OWNER_PERSON } from './scope.js';
export { OWNER_PERSON };
export type PersonIdResult = {
    ok: true;
    personId: string;
} | {
    ok: false;
    reason: string;
};
export declare function normalizePersonId(raw: unknown): PersonIdResult;
export declare function personOfScope(scope: string): string;
