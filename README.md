# DocAgent — Intelligent Multi-Agent Document Editing System

Application web intelligente multi-agents capable d'analyser, vérifier la cohérence, structurer, améliorer et exporter tout contenu documentaire.

## Architecture 2 Personnes (Back + Front chacun)
- **Personne 1 (`analysis`)** : Ingestion de fichiers (PDF, DOCX, TXT, MD), Agent Analyste & Structureur, Agent Vérificateur de Cohérence, Synthèse structurée & Dashboard de pilotage.
- **Personne 2 (`editor`)** : Pipeline RAG, Assistant conversationnel, Propositions de modifications avec prévisualisation Diff, Export multi-formats.

## Lancement rapide

### 1. Backend (FastAPI)
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```
API Swagger disponible sur : `http://localhost:8000/docs`

### 2. Frontend (React + Vite + Tailwind)
```bash
cd frontend
npm install
npm run dev
```
Interface disponible sur : `http://localhost:5173`
