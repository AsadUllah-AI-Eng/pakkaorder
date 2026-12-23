/** Typed client for every /api endpoint. In dev, Vite proxies /api to FastAPI on port 8000. */
import type {
  Cases, Coefficients, Curves, Eda, Fairness, Health, Metrics, Overview, Policies, Rules,
  Scenarios, ScoreRequest, ScoreResponse, SimulateRequest, SimulateResponse, Tree,
} from './types'

/** Non-2xx answer from the API (status kept so the UI can tell 422 from 500). */
export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** FastAPI's error "detail": a string, or a list of {loc, msg} for 422 validation errors. */
type Detail = string | { loc: (string | number)[]; msg: string }[] | undefined

/** Readable message from an error detail, e.g. "month: Input should be less than or equal to 12". */
function detailMessage(detail: Detail): string | undefined {
  if (typeof detail === 'string') return detail
  if (!Array.isArray(detail)) return undefined
  return detail
    .map((d) => [d.loc.filter((l) => l !== 'body').join('.'), d.msg].filter(Boolean).join(': '))
    .join('; ')
}

/** Fetch /api{path} and parse the JSON body; throws ApiError (with FastAPI's detail) on non-2xx. */
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, init)
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { detail?: Detail } | null
    throw new ApiError(res.status, detailMessage(body?.detail) ?? `API error ${res.status} on /api${path}`)
  }
  return (await res.json()) as T
}

/** POST a JSON body. */
function post<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export const api = {
  health: () => request<Health>('/health'),
  overview: () => request<Overview>('/overview'),
  score: (order: ScoreRequest) => post<ScoreResponse>('/score', order),
  cases: () => request<Cases>('/cases'),
  metrics: () => request<Metrics>('/metrics'),
  curves: () => request<Curves>('/curves'),
  coefficients: () => request<Coefficients>('/coefficients'),
  tree: () => request<Tree>('/tree'),
  rules: () => request<Rules>('/rules'),
  policies: () => request<Policies>('/policies'),
  fairness: () => request<Fairness>('/fairness'),
  eda: () => request<Eda>('/eda'),
  costScenarios: () => request<Scenarios>('/cost/scenarios'),
  costSimulate: (costs: SimulateRequest) => post<SimulateResponse>('/cost/simulate', costs),
}
