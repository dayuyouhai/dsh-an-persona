import { type PersonaProfile } from './presets.js';
import type { PersonaStateStore } from './persona_state.js';
export interface SaveProfileResult {
    ok: boolean;
    error?: string;
    version?: number;
    profile?: PersonaProfile;
}
export interface ProfileServiceDeps {
    version: string;
    state: PersonaStateStore;
    current: () => PersonaProfile;
    onWritten: (written: {
        version: number;
        profile: PersonaProfile;
    }) => void;
}
export interface ProfileService {
    saveProfile(input: unknown): SaveProfileResult;
    setField(field: string, value: string): string;
}
export declare function createProfileService(deps: ProfileServiceDeps): ProfileService;
