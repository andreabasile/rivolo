import { ref } from 'vue'

export type Params = Record<string, string | number | boolean | undefined | null>

/** null until the first response; false means the login page must be shown. */
export const authenticated = ref<boolean | null>(null)

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

function encode(params: Params) {
  const out = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) if (value != null) out.set(key, String(value))
  return out
}

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(`api/v2/${path}`, { credentials: 'same-origin', ...init })
  if (!res.ok) {
    const text = (await res.text()) || res.statusText
    // Some actions also answer 403 with their own message; only the bare one means "no session".
    if (res.status === 403 && text === 'Forbidden' && !path.startsWith('auth/')) authenticated.value = false
    throw new ApiError(res.status, text)
  }
  return res
}

async function parse<T>(res: Response): Promise<T> {
  const text = await res.text()
  if (res.headers.get('content-type')?.includes('json')) return (text ? JSON.parse(text) : null) as T
  return text as T
}

const url = (path: string, params: Params) => {
  const query = encode(params).toString()
  return query ? `${path}?${query}` : path
}

/** GET. JSON replies are parsed, anything else is returned as text. */
export const get = async <T>(path: string, params: Params = {}, signal?: AbortSignal) =>
  parse<T>(await request(url(path, params), { signal }))

/** POST form-encoded, or multipart when a FormData is given. Lists must be joined by the caller. */
export const post = async <T = void>(path: string, body: Params | FormData = {}) =>
  parse<T>(await request(path, { method: 'POST', body: body instanceof FormData ? body : encode(body) }))

export async function download(path: string, params: Params, filename: string, method: 'GET' | 'POST' = 'GET') {
  const res = method === 'GET'
    ? await request(url(path, params))
    : await request(path, { method, body: encode(params) })
  const href = URL.createObjectURL(await res.blob())
  Object.assign(document.createElement('a'), { href, download: filename }).click()
  setTimeout(() => URL.revokeObjectURL(href), 10_000)
}

export const downloadUrl = (path: string, params: Params) =>
  new URL(`api/v2/${url(path, params)}`, location.href).href
