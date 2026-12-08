export interface PersonaSelf {
    text: string;
    knownChars: number;
}
export interface PersonaSource {
    self(scope: string, known: boolean): PersonaSelf;
    now(scope: string, inner?: boolean): string;
}
