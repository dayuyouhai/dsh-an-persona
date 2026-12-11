export interface IdentityEntry {
    id: string;
    label: string;
    archetype: string;
    group: string;
    summary: string;
    focus: string;
    competence: string;
    limits: string;
    authority: string;
    defaultPersonality: string;
    defaultVoice: string;
    contexts: string[];
    behaviors: string[];
    samples: string[];
    antiPattern: string;
    compatibleTraits: string[];
    incompatibleTraits: string[];
}
export interface PersonalityEntry {
    id: string;
    label: string;
    archetype: string;
    group: string;
    motive: string;
    fear: string;
    defense: string;
    decision: string;
    conflict: string;
    attention: string;
    behaviors: string[];
    fiveFactor: Record<string, string>;
    facets: Record<string, string>;
    defaultVoice: string;
    samples: string[];
    antiPattern: string;
    compatibleIdentities: string[];
    incompatibleTraits: string[];
    bridge: string;
}
export interface TraitEntry {
    id: string;
    family: string;
    label: string;
    pole: string;
    behavior: string;
    overuse: string;
    caution: string;
    opposite: string;
}
export interface TraitAxis {
    id: string;
    label: string;
    hint: string;
}
export interface PersonalityGroup {
    id: string;
    label: string;
    hint: string;
}
export interface IdentityGroup {
    id: string;
    label: string;
    hint: string;
}
export interface TypingGroup {
    id: string;
    label: string;
    hint: string;
}
export interface TypingEntry {
    id: string;
    family: string;
    label: string;
    usage: string;
    example: string;
    antiPattern: string;
}
export interface StyleRecipe {
    id: string;
    label: string;
    summary: string;
    note: string;
    suggestedReply?: 'always' | 'mood';
    selections: {
        personality?: string | null;
        voice?: string | null;
        accent?: string | null;
        stance?: string | null;
        typing?: {
            emoji?: string | null;
            particle?: string[];
            punct?: string | null;
            message?: string | null;
            action?: string | null;
        };
    };
}
export interface ExpressionFace {
    id: string;
    kind: 'kaomoji' | 'emoji';
    glyph: string;
    intents: string[];
    styles: string[];
    rank: number;
}
export interface ExpressionBank {
    version: number;
    source: string;
    intents: Array<{
        id: string;
        label: string;
        hint: string;
    }>;
    faces: ExpressionFace[];
}
export interface VoiceEntry {
    id: string;
    label: string;
    register: string;
    rhythm: string;
    sentenceLength: string;
    vocabulary: string;
    punctuation: string;
    address: string;
    fillers: string;
    samples: string[];
    taboo: string;
    compatiblePersonality: string[];
    contexts: string[];
}
export interface StanceEntry {
    id: string;
    label: string;
    summary: string;
    want: string;
    fear: string;
    actions: string[];
    samples: string[];
    antiPattern: string;
    compatiblePersonalities: string[];
    incompatibleTraits: string[];
}
export interface AccentEntry {
    id: string;
    label: string;
    sound: string;
    vocabulary: string;
    sentenceEnd: string;
    taboo: string;
    samples: string[];
}
export interface QuirkEntry {
    id: string;
    category: string;
    label: string;
    usage: string;
    trigger: string;
    intensity: string;
    overuseGuard: string;
    examples: string[];
}
export interface BlindEntry {
    id: string;
    label: string;
    symptom: string;
    trigger: string;
    correction: string;
    suitableIdentities: string[];
    suitablePersonalities: string[];
    antiPattern: string;
    severity: string;
}
export interface RelationEntry {
    id: string;
    label: string;
    distance: string;
    address: string;
    startCloseness: string | number;
    behavior: string;
    boundary: string;
    growth: string;
    ownerOnly: boolean;
}
export interface ValueEntry {
    id: string;
    label: string;
    must: string;
    forbid: string;
    tradeoff: string;
    conflict: string;
    example: string;
}
export interface AuxEntry {
    id: string;
    label: string;
    [key: string]: unknown;
}
export interface ContextEntry {
    id: 'owner' | 'person' | 'public';
    label: string;
    match: string[];
    hasPersonCard: boolean;
    cardScope: string;
    memoryScope: string;
    readsOwnerTodo: boolean;
    readsOwnerDynamics: string;
    rendersRelation: boolean;
    ambient: boolean;
    closeness: {
        cap: string | null;
        rule: string;
    };
    publicName: boolean;
    notes: string;
}
export interface CompositionSlot {
    key: string;
    table: string;
    mode: 'single' | 'multi';
    required: boolean;
    parent?: string;
    note: string;
}
export interface CompositionEntry {
    principle: string;
    noPresets: boolean;
    noDefaultTemplate: boolean;
    blankAllowed: boolean;
    agePolicy: string;
    fieldLimitPolicy: string;
    nameRequired: boolean;
    slots: CompositionSlot[];
    optionalFreeText: string[];
    conflictPolicy: string;
    renderPolicy: string;
    examples: Array<Record<string, unknown>>;
    nonExamples: string[];
}
export interface BigFiveFactor {
    id: string;
    label: string;
    low: string;
    mid: string;
    high: string;
}
export interface PersonaCatalog {
    version: string;
    kind: string;
    source: string;
    identity: IdentityEntry[];
    identityGroups: IdentityGroup[];
    personality: PersonalityEntry[];
    personalityGroups: PersonalityGroup[];
    traits: TraitEntry[];
    traitAxes: TraitAxis[];
    voice: VoiceEntry[];
    accent: AccentEntry[];
    stance: StanceEntry[];
    quirks: QuirkEntry[];
    typing: TypingEntry[];
    typingGroups: TypingGroup[];
    styleRecipes: StyleRecipe[];
    expressionBank: ExpressionBank;
    blind: BlindEntry[];
    relation: RelationEntry[];
    values: ValueEntry[];
    auxiliary: Record<string, AuxEntry[]>;
    contexts: ContextEntry[];
    composition: CompositionEntry;
    bigFive: {
        note: string;
        factors: BigFiveFactor[];
    };
    personaSchema: Record<string, unknown>;
    counts: Record<string, number>;
}
