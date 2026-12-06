# LearningAssistant: Epics and User Stories

**Project Overview:** A self-hosted, containerized RAG (Retrieval-Augmented Generation) application with a custom Angular frontend, FastAPI backend, and Qdrant vector database. Designed to ingest Markdown notes and PDFs and chat with them using explicit citations and conversation memory.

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
    * FastAPI verifies a server-configured password hash and issues an HttpOnly session cookie.
    * Unauthenticated requests to protected API routes and application UI are rejected.
    * Authentication survives page refresh until the session expires or the user signs out.
    * The selected application tab and open Markdown file are restored after refresh.
  * **Delivered:** Added a password login page, Argon2id password verification, a signed 12-hour HttpOnly session cookie, logout, and authentication checks for all application `/api` routes except the auth endpoints. The frontend restores authentication from the cookie and persists the selected tab and Markdown path in local storage. Login secrets are configured through the backend environment; local setup is documented in the frontend README. A minimal `/health` liveness endpoint remains public.

* **Story 1.4: Production Container Packaging**
  * **As a** developer, **I want** separate production containers for the frontend and backend, **so that** deployment images do not run development servers or reload watchers.
  * **Acceptance Criteria:**
    * The frontend is built as optimized static assets and served by Nginx.
    * Nginx proxies `/api` to the backend without exposing the backend port on the host.
    * The backend container runs without Uvicorn reload mode.
    * Local production-style document volumes are isolated from development files.
  * **Delivered:** Added production Dockerfiles and a separate `docker-compose.production.yml` smoke-test stack. Nginx serves the Angular build and proxies `/api`; the backend runs without reload, and local smoke-test documents use project-specific named volumes. Azure disk mounting and startup verification remain for the infrastructure phase.

## Epic 2: Document Management (UI & Storage)

*Goal: Allow the user to upload, manage, and manually sync documents with the AI via the Angular frontend.*

* **Story 2.1: File Upload Interface**
  * **As a** user, **I want to** upload Markdown, PDF, and DOCX files through the Angular UI, **so that** they are stored on the backend file server volume.
  * **Acceptance Criteria:**
    * Drag-and-drop or file-picker component in the UI.
    * Backend API endpoint accepts files and saves them to the disk volume (`__files__/docs`).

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

## Epic 3: VS Code-Style File Explorer (CRUD & Management)

*Goal: Transition from a flat file list to a fully recursive, interactive file system managed through Angular and FastAPI.*

* **Story 3.1: Recursive Directory Tree Rendering**
  * **As a** user, **I want** to see all my files and folders in a collapsible, nested left-hand panel, **so that** I can navigate my workspace easily.
  * **Acceptance Criteria:**
    * FastAPI backend crawls the `__files__/docs` directory and returns a nested `FileNode` DTO (containing `name`, `canonical_path`, `is_folder`, and a `children` array).
    * Angular uses a recursive standalone component to render the nested DTO.
    * Folders can be toggled open and closed in the UI, preserving their expanded state in a local Angular Signal.
  * **Delivered:** Added the recursive workspace tree API and standalone Angular tree component. Expanded folders are tracked in a signal; filesystem rename, move, and trash actions remain future work in Stories 3.3–3.5.

* **Story 3.2: Inline File and Folder Creation**
  * **As a** user, **I want** to create new Markdown files and subfolders directly within the UI, **so that** I do not have to leave the application to organize my notes.
  * **Acceptance Criteria:**
    * Clicking "New File" or "New Folder" on a directory node transforms the node into an inline text `<input>`.
    * Pressing Enter submits the relative path to a FastAPI POST endpoint.
    * The backend validates the path to prevent directory traversal attacks (`../`) and physically creates the item on the disk.
    * If a Markdown file is created, the backend injects a default YAML frontmatter template populating a `MarkdownMetaData` schema (e.g., empty `tags`, `prerequisites`, `related`).
  * **Delivered:** The explorer provides inline name entry and Enter submission for new folders and Markdown files. The API validates workspace-relative paths and new Markdown files receive the default `tags`, `prerequisites`, and `related` frontmatter.

* **Story 3.3: Inline Renaming**
  * **As a** user, **I want** to right-click and rename any file or folder, **so that** I can correct typos or reorganize my naming conventions.
  * **Acceptance Criteria:**
    * The Angular UI provides a context menu or double-click action to enter edit mode on a node.
    * FastAPI exposes a PUT/PATCH endpoint accepting the `old_path` and `new_path`.
    * The backend securely extracts the canonical path, stripping any redundant `docs/` prefixes from the incoming frontend payload before executing the OS-level rename operation.
    * If a folder is renamed, all nested files update their paths in the vector database metadata.
  * **Delivered:** Added a file/folder context menu and backend rename endpoint; folder renames retain nested files. Updating Qdrant metadata remains pending until vector indexing is implemented.

* **Story 3.4: Drag-and-Drop Reorganization**
  * **As a** user, **I want** to click and drag a file or folder into a different directory, **so that** I can quickly restructure my workspace.
  * **Acceptance Criteria:**
    * Angular implements drag-and-drop capabilities on the tree components.
    * Dropping a node emits an event containing the `source_path` and `destination_folder_path`.
    * The backend moves the physical file and updates the associated metadata in Qdrant to reflect the new location.
  * **Delivered:** Files and folders can be dragged onto destination folders or the explicit drop target below the tree to move them to the `__files__/docs` root. The backend moves nested contents; Qdrant metadata updates remain pending.

* **Story 3.5: Soft Deletion (Trash System)**
  * **As a** user, **I want** to delete files and folders, **so that** I can remove outdated notes without losing them permanently by mistake.
  * **Acceptance Criteria:**
    * Deleting a node in the UI sends a DELETE request to FastAPI.
    * Instead of permanently deleting the file, the backend moves the target node to the `__files__/trash` directory.
    * The backend immediately deletes the corresponding vector chunks from Qdrant so the LLM no longer queries deleted notes.
  * **Delivered:** The context menu confirms deletion and moves files/folders (including nested contents) into `__files__/trash`. Qdrant chunk deletion remains pending until vector indexing is implemented.

* **Story 3.6: Markdown Editing Workspace**
  * **As a** user, **I want to** open and edit Markdown files in a VS Code-style workspace, **so that** I can manage and save my notes without leaving the application.
  * **Acceptance Criteria:**
    * The frontend has separate Markdown Workspace and Health Check tabs, with health status remaining its own component.
    * The workspace has a recursive file explorer, a Tiptap Markdown editor, a resizable server-response console, and a resizable chat placeholder.
    * Markdown files can be created, opened, edited, and explicitly saved through the backend; successful saves are shown in the console.
    * Markdown frontmatter is preserved when a file is edited and saved.
  * **Delivered:** Added the two-tab shell, lazily loaded Tiptap Markdown editor using the official ESM Markdown extension, `angular-split` workbench, context-menu file operations, drag-and-drop, server response console, and chat placeholder. Chat behavior and Qdrant metadata synchronization remain pending.

## Epic 4: AI Data Pipeline (Ingestion & Retrieval)

*Goal: Parse, chunk, and embed documents into the Qdrant vector database, laying the groundwork for accurate RAG.*

* **Story 4.1: Plain Text Parsing and Standardization**
  * **As the** backend system, **I want to** extract plain text from Markdown, PDF, and DOCX files, **so that** they can be processed uniformly.
  * **Acceptance Criteria:**
    * Markdown parser strips frontmatter into metadata.
    * PDF/DOCX parser extracts text while ignoring images (for now).

* **Story 4.2: Semantic Chunking**
  * **As the** embedding pipeline, **I want to** split documents intelligently (e.g., by Markdown headers or PDF paragraphs), **so that** context isn't lost across chunk boundaries.
  * **Acceptance Criteria:**
    * Markdown files are split at headers (`##`, `###`).
    * PDFs use overlapping character/paragraph chunking.

* **Story 4.3: Vector Database Upsertion**
  * **As the** backend system, **I want to** convert text chunks to embeddings and store them in Qdrant with metadata, **so that** they can be retrieved during a chat.
  * **Acceptance Criteria:**
    * Integration with an embedding model (local or API).
    * Vectors and metadata (filename, page/header) are saved to Qdrant.

## Epic 5: Chat Interface & Memory

*Goal: Build the interactive chat experience where the user queries their notes, retains conversation context, and views source citations.*

* **Story 5.1: Chat UI and LLM Streaming**
  * **As a** user, **I want to** ask questions in a chat interface and see the AI's response stream in real-time, **so that** the experience feels responsive.
  * **Acceptance Criteria:**
    * Angular chat interface with input box and message history.
    * Backend uses SSE (Server-Sent Events) or WebSockets to stream the LLM response.

* **Story 5.2: Conversation Memory (Sessions)**
  * **As a** user, **I want to** create, save, and switch between different chat sessions, **so that** the AI remembers the context of our ongoing conversation.
  * **Acceptance Criteria:**
    * UI sidebar lists past chat sessions.
    * Backend stores chat history (user prompts and AI responses).
    * Previous messages in a session are injected into the prompt context.

* **Story 5.3: Explicit Citations and Snippets**
  * **As a** user, **I want to** see exactly which files and text snippets the AI used to generate its answer, **so that** I can verify the information against my raw notes.
  * **Acceptance Criteria:**
    * Backend returns a list of used metadata (filename, header/page) alongside the LLM response.
    * Angular UI renders clickable or expandable citations at the bottom of the AI's message.

## Epic 6: Future Enhancements (Out of Scope for MVP)

* **Story 6.1:** Image/Diagram extraction and multimodal RAG.
* **Story 6.2:** Agentic web search (DuckDuckGo integration).
* **Story 6.3:** Live file-watcher for local background syncing.

## Epic 7: Azure Monitoring Dashboard

*Goal: Provide a lightweight, single-user dashboard for checking Azure resource inventory without exposing Azure credentials or write operations in the browser.*

* **Story 7.1: Authenticated Read-Only Azure Monitoring**
  * **As the** sole user, **I want** to sign in to a monitoring dashboard and view my Azure resources, **so that** I can monitor my subscription from one place.
  * **Acceptance Criteria:**
    * The Angular site authenticates the user through the selected Microsoft Entra tenant.
    * The Functions API rejects unauthenticated requests and accepts access only from the registered SPA and designated user.
    * The API lists subscription resources using its managed identity with read-only Azure access.
    * GitHub Actions deploys the site and API without storing Azure publishing credentials.
  * **Delivered:** Added Terraform for the Entra applications, Easy Auth-protected Functions API, managed identities, subscription-scoped Reader access, and GitHub OIDC deployment. The SPA supports sign-in and displays the read-only resource inventory. Terraform has been planned and validated, but infrastructure apply and live deployment remain pending.