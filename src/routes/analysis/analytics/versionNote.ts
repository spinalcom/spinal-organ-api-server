/** What a client may send with a save to describe the version it makes: stripped from the config. */
export function takeVersionNote<T extends Record<string, any>>(body: T): {
  config: Omit<T, 'versionComment' | 'versionAuthor'>;
  version: { comment?: string; author?: string };
} {
  const { versionComment, versionAuthor, ...config } = body ?? ({} as T);
  const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, 500) : undefined);
  const comment = text(versionComment);
  const author = text(versionAuthor);
  return {
    config: config as Omit<T, 'versionComment' | 'versionAuthor'>,
    version: { ...(comment ? { comment } : {}), ...(author ? { author } : {}) },
  };
}
