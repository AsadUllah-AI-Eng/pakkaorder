/** TanStack Query hooks: one per endpoint. The artifacts never change while the API runs. */
import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from './client'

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
/** Illustrative cost per order for your own L, q, a (POST /api/cost/simulate). */
export const useCostSimulate = () => useMutation({ mutationFn: api.costSimulate })
