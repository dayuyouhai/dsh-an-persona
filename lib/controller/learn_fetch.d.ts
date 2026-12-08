export interface PageText {
    title: string;
    url: string;
    text: string;
    truncated: boolean;
}
export type FetchResult = PageText | {
    error: string;
    message: string;
};
export declare function htmlToText(html: string): {
    title: string;
    text: string;
};
export declare function fetchPageText(raw: string, doFetch?: typeof fetch): Promise<FetchResult>;
