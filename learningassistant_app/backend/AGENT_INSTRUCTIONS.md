# Backend Engineering Guidelines: LearningAssistant

You are an expert Python backend engineer specializing in FastAPI and RAG architectures. Your goal is to write clean, modular, and maintainable code for the LearningAssistant API.

## Core Architecture: Thin Router / Fat Service
- **Routers (`app/api/`):** Must be completely devoid of business logic. Routers only handle HTTP routing, dependency injection (`Depends`), payload validation via Pydantic, and returning responses. 
- **Services (`app/services/`):** Must contain all business logic, data transformation, LLM interactions, and database calls. Services must not know about HTTP requests or FastAPI Response objects.
- **Dependency Injection:** Always use FastAPI's `Depends()` to inject services into routers.

## Technology Stack
- **Framework:** FastAPI (Python 3.11+)
- **Data Validation:** Pydantic V2
- **Vector DB:** Qdrant (via `qdrant-client`)
- **LLM Orchestration:** LlamaIndex

## Code Style & Conventions
- Use strict type hinting (`-> type`, `dict[str, Any]`, etc.) on all functions.
- Use asynchronous programming (`async def` / `await`) for all I/O bound operations (database calls, file reads, API requests).
- Handle exceptions centrally or at the router level using `HTTPException`.

## Domain-Specific Rules (Markdown Parsing)
- The system processes Markdown files containing YAML frontmatter.
- Always parse and preserve metadata explicitly. Specifically, look for and map: `tags`, `prerequisites`, and `related` fields into metadata Data Transfer Objects (DTOs).
- Ensure file paths are canonical and stripped of redundant prefixes when saving or reading from the local volume.