export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly fields: Record<string, string> = {}) {
    super(message);
  }
}

type Params = Record<string, string | number | boolean | undefined | null>;

async function send<T>(method: string, path: string, body?: unknown, params?: Params): Promise<T> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) if (value !== undefined && value !== null && value !== "") query.set(key, String(value));
  const isForm = body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(`/api${path}${query.size ? `?${query}` : ""}`, {
      method,
      credentials: "same-origin",
      headers: { "X-Requested-With": "riyad", ...(body !== undefined && !isForm ? { "Content-Type": "application/json" } : {}) },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("We could not reach the server. Check your connection and try again.", 0);
  }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(data?.detail ?? "Something went wrong. Please try again.", response.status, data?.fields);
  return data as T;
}

export const api = {
  get: <T>(path: string, params?: Params) => send<T>("GET", path, undefined, params),
  post: <T>(path: string, body?: unknown) => send<T>("POST", path, body),
  put: <T>(path: string, body: unknown) => send<T>("PUT", path, body),
  patch: <T>(path: string, body: unknown) => send<T>("PATCH", path, body),
  del: <T = void>(path: string, params?: Params) => send<T>("DELETE", path, undefined, params),
  upload: (kind: "image" | "video", file: File) => {
    const form = new FormData();
    form.append("file", file);
    return send<{ url: string }>("POST", `/admin/uploads/${kind}`, form);
  },
};

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Please try again.");
