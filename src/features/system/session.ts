import { ratio } from '@/lib/format'

/** The server sends text, with something that is not a number when nothing was downloaded yet. */
export const globalRatio = (text: string) => (Number.isFinite(Number(text)) ? ratio(Number(text)) : text)
