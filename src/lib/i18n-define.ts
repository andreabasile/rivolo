type Messages = Record<string, string>

/** Declares one area's strings; the type forces both languages to have the same keys. */
export const defineMessages = <T extends Messages>(en: T, it: Record<keyof T, string>) => ({ en, it })
