"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.takeVersionNote = takeVersionNote;
/** What a client may send with a save to describe the version it makes: stripped from the config. */
function takeVersionNote(body) {
    const { versionComment, versionAuthor, ...config } = body ?? {};
    const text = (value) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, 500) : undefined);
    const comment = text(versionComment);
    const author = text(versionAuthor);
    return {
        config: config,
        version: { ...(comment ? { comment } : {}), ...(author ? { author } : {}) },
    };
}
//# sourceMappingURL=versionNote.js.map