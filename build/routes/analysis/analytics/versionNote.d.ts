/** What a client may send with a save to describe the version it makes: stripped from the config. */
export declare function takeVersionNote<T extends Record<string, any>>(body: T): {
    config: Omit<T, 'versionComment' | 'versionAuthor'>;
    version: {
        comment?: string;
        author?: string;
    };
};
