# LearningAssistant: Epics and User Stories

**Project Overview:** A self-hosted, containerized RAG (Retrieval-Augmented Generation) application with a custom Angular frontend, FastAPI backend, and Qdrant vector database. Designed to ingest Markdown notes and PDFs and chat with them using explicit citations and conversation memory.

---

## Epic 1: Infrastructure, Deployment, & Security
*Goal: Establish the containerized environment, define the Azure deployment strategy via Terraform, and secure the application for a single user.*

* **Story 1.1: Containerized Local Environment**
  * **As a** developer, **I want to** run the database, API, and frontend locally using Docker Compose, **so that** my development environment mirrors production.
  * **Acceptance Criteria:**
    * `docker-compose.yml` stands up FastAPI, Angular, and Qdrant.
    * A local volume is mapped for file storage.
    * The API can connect to a locally hosted LLM (e.g., Ollama).
* **Story 1.2: Free-Tier Cloud Infrastructure**
  * **As a** system administrator, **I want to** define my Azure infrastructure using Terraform, **so that** I can reliably deploy the app within free-tier limits.
  * **Acceptance Criteria:**
    * Terraform scripts provision an Azure App Service or basic VM.
    * Budget alerts are configured.
* **Story 1.3: Single-User Authentication**
  * **As the** sole user, **I want to** log in securely to the web interface, **so that** unauthorized users cannot access my notes or use my API resources.
  * **Acceptance Criteria:**
    * A login screen is built in Angular.
    * FastAPI implements a simple JWT authentication or session token.
    * Unauthenticated requests to the API or UI are rejected.

---

## Epic 2: Document Management (UI & Storage)
*Goal: Allow the user to upload, manage, and manually sync documents with the AI via the Angular frontend.*

* **Story 2.1: File Upload Interface**
  * **As a** user, **I want to** upload Markdown, PDF, and DOCX files through the Angular UI, **so that** they are stored on the backend file server volume.
  * **Acceptance Criteria:**
    * Drag-and-drop or file-picker component in the UI.
    * Backend API endpoint accepts files and saves them to the disk volume.
* **Story 2.2: Document Library View**
  * **As a** user, **I want to** see a list of my uploaded files, **so that** I can track what is currently in the system.
  * **Acceptance Criteria:**
    * UI displays a table or list of files with their sync status (e.g., "Vectorized" or "Pending").
    * API endpoint returns the directory contents and metadata.
* **Story 2.3: Manual Vectorization Trigger**
  * **As a** user, **I want to** click a "Sync/Vectorize" button after uploading or editing files, **so that** I control exactly when the database updates and avoid unnecessary processing.
  * **Acceptance Criteria:**
    * UI has a manual sync button.
    * Backend reads the selected file(s), vectors them, and updates their status.
    * *(Future capability noted: auto-sync on save).*

---

## Epic 3: AI Data Pipeline (Ingestion & Retrieval)
*Goal: Parse, chunk, and embed documents into the Qdrant vector database, laying the groundwork for accurate RAG.*

* **Story 3.1: Plain Text Parsing and Standardization**
  * **As the** backend system, **I want to** extract plain text from Markdown, PDF, and DOCX files, **so that** they can be processed uniformly.
  * **Acceptance Criteria:**
    * Markdown parser strips frontmatter into metadata.
    * PDF/DOCX parser extracts text while ignoring images (for now).
* **Story 3.2: Semantic Chunking**
  * **As the** embedding pipeline, **I want to** split documents intelligently (e.g., by Markdown headers or PDF paragraphs), **so that** context isn't lost across chunk boundaries.
  * **Acceptance Criteria:**
    * Markdown files are split at headers (`##`, `###`).
    * PDFs use overlapping character/paragraph chunking.
* **Story 3.3: Vector Database Upsertion**
  * **As the** backend system, **I want to** convert text chunks to embeddings and store them in Qdrant with metadata, **so that** they can be retrieved during a chat.
  * **Acceptance Criteria:**
    * Integration with an embedding model (local or API).
    * Vectors and metadata (filename, page/header) are saved to Qdrant.

---

## Epic 4: Chat Interface & Memory
*Goal: Build the interactive chat experience where the user queries their notes, retains conversation context, and views source citations.*

* **Story 4.1: Chat UI and LLM Streaming**
  * **As a** user, **I want to** ask questions in a chat interface and see the AI's response stream in real-time, **so that** the experience feels responsive.
  * **Acceptance Criteria:**
    * Angular chat interface with input box and message history.
    * Backend uses SSE (Server-Sent Events) or WebSockets to stream the LLM response.
* **Story 4.2: Conversation Memory (Sessions)**
  * **As a** user, **I want to** create, save, and switch between different chat sessions, **so that** the AI remembers the context of our ongoing conversation.
  * **Acceptance Criteria:**
    * UI sidebar lists past chat sessions.
    * Backend stores chat history (user prompts and AI responses).
    * Previous messages in a session are injected into the prompt context.
* **Story 4.3: Explicit Citations and Snippets**
  * **As a** user, **I want to** see exactly which files and text snippets the AI used to generate its answer, **so that** I can verify the information against my raw notes.
  * **Acceptance Criteria:**
    * Backend returns a list of used metadata (filename, header/page) alongside the LLM response.
    * Angular UI renders clickable or expandable citations at the bottom of the AI's message.

---

## Epic 5: Future Enhancements (Out of Scope for MVP)
* **Story 5.x:** Image/Diagram extraction and multimodal RAG.
* **Story 5.x:** Agentic web search (DuckDuckGo integration).
* **Story 5.x:** Live file-watcher for local background syncing.