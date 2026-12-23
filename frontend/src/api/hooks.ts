/** TanStack Query hooks: one per endpoint. The artifacts never change while the API runs. */
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { api } from './client'
import type { SimulateRequest } from './types'

export const useHealth = () => useQuery({ queryKey: ['health'], queryFn: api.health })
export const useOverview = () => useQuery({ queryKey: ['overview'], queryFn: api.overview })
export const useCases = () => useQuery({ queryKey: ['cases'], queryFn: api.cases })
export const useMetrics = () => useQuery({ queryKey: ['metrics'], queryFn: api.metrics })
export const useCurves = () => useQuery({ queryKey: ['curves'], queryFn: api.curves })
export const useCoefficients = () =>
  useQuery({ queryKey: ['coefficients'], queryFn: api.coefficients })
export const useTree = () => useQuery({ queryKey: ['tree'], queryFn: api.tree })
export const useRules = () => useQuery({ queryKey: ['rules'], queryFn: api.rules })
export const usePolicies = () => useQuery({ queryKey: ['policies'], queryFn: api.policies })
export const useFairness = () => useQuery({ queryKey: ['fairness'], queryFn: api.fairness })
export const useEda = () => useQuery({ queryKey: ['eda'], queryFn: api.eda })
export const useCostScenarios = () =>
  useQuery({ queryKey: ['cost', 'scenarios'], queryFn: api.costScenarios })

/** Score one order (POST /api/score). */
export const useScore = () => useMutation({ mutationFn: api.score })
/** Illustrative cost per order for your own L, q, a (POST /api/cost/simulate), cached per L/q/a.
 *  The last answer stays on screen while a new slider value loads. */
export const useCostSimulate = (costs: SimulateRequest) =>
  useQuery({
    queryKey: ['cost', 'simulate', costs.L, costs.q, costs.a],
    queryFn: () => api.costSimulate(costs),
    placeholderData: keepPreviousData,
  })
