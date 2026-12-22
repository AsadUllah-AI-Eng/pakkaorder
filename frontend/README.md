# frontend/ – React + Vite + TypeScript user interface

React 19, Vite, TypeScript (strict), Tailwind CSS 4, shadcn/ui, Recharts, Motion (Framer Motion), lucide-react, React Router, TanStack Query.

```bash
# 1. backend, from the repo root
uvicorn backend.app.main:app --reload        # http://127.0.0.1:8000
# 2. frontend, from frontend/
npm ci
npm run dev                                  # http://localhost:5173 (proxies /api -> :8000)
npm run lint && npm test -- --run && npm run build
```

- `src/api/` – typed client for every `/api` endpoint (`types.ts` mirrors `backend/app/schemas.py`) and TanStack Query hooks.
- `src/components/` – design system: `KpiCard`, `SectionCard`, `ActionBadge`, `RiskGauge`, `DataTable`, `ChartCard`, `States` (loading / empty / error). `components/ui/` is shadcn/ui code.
- `src/layout/` – sidebar, header, footer, routes list. `src/pages/` – one file per page.
- Every number on screen comes from the API; none is typed into the UI.
