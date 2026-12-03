# DocAgent — Contrat d'Interface (Personne 1 & Personne 2)

Ce dépôt suit une **architecture verticale sans conflit** :
- **Personne 1 (Analyse, Cohérence & Synthèse)** : `backend/modules/analysis/` et `frontend/src/features/analysis/`
- **Personne 2 (RAG, Assistant Chat, Diff & Export)** : `backend/modules/editor/` et `frontend/src/features/editor/`

## État partagé Frontend (`frontend/src/types/shared.ts`)
`App.tsx` maintient l'état global :
- `documentId: string | null`
- `documentTitle: string`
- `documentText: string`
- `lastAnalysis: AnalysisResponse | null`

Les deux modules reçoivent ces props et peuvent mettre à jour `documentText` via `onTextChange(newText)`.

## Endpoints Backend
### Partie Personne 1 (`/api/analysis`)
- `POST /api/analysis/parse` — Multipart (`file`) ou JSON (`text`, `title`) -> `{ document_id, filename, text, word_count, char_count, detected_language }`
- `POST /api/analysis/run` — `{ document_id, text, title, domain_context? }` -> `AnalysisResponse` (score, synthèse structurée, alertes de cohérence, trace multi-agents)
- `GET /api/analysis/samples` — Exemples de documents prêts à tester
- `GET /api/analysis/health` — Statut des agents et du moteur LLM

### Partie Personne 2 (`/api/editor`) — À implémenter par Personne 2
- `POST /api/editor/chat` — `{ document_id, text, message, history }`
- `POST /api/editor/correct` — `{ document_id, text, instruction? }`
- `POST /api/editor/export` — `{ text, format, title }`
