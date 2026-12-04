# LearningAssistant: System Architecture

This document outlines the high-level architecture, technology stack, and data flows for the LearningAssistant application. The system is designed to be fully containerized, allowing for seamless transitions between local development and cloud deployment.

## 1. Core Technology Stack

The application is built on a modern, microservice-inspired stack using Docker to manage the following core components:

### 1.1 Client Tier
* **Frontend:** Angular
  * **Role:** Single Page Application (SPA) providing the user interface for file management, document visualization, and chat.
  * **Responsibilities:** Handling user authentication, uploading files, rendering chat messages (including markdown and citations), and managing chat sessions.

### 1.2 Application Tier
* **Backend Orchestrator:** FastAPI (Python)
  * **Role:** The central nervous system of the application.
  * **Responsibilities:**
    * Exposing RESTful APIs for the frontend.
    * Handling JWT authentication and session management.
    * Managing the physical file storage.
    * Orchestrating the RAG pipeline (parsing, chunking, and routing data).
    * Formatting prompts and managing LLM streams via Server-Sent Events (SSE).

### 1.3 Data & Storage Tier
* **Relational Database:** PostgreSQL (or SQLite for minimal resource usage)
  * **Role:** State management and structured data storage.
  * **Responsibilities:** Storing user credentials, chat sessions, message history, and file metadata (e.g., upload date, sync status, file path).
* **Vector Database:** Qdrant
  * **Role:** Semantic memory.
  * **Responsibilities:** Storing document embeddings and executing fast nearest-neighbor similarity searches for the RAG pipeline.
* **File Storage:** Local Docker Volume (`/data/uploads`)
  * **Role:** Persistent storage for raw files.
  * **Responsibilities:** Holding the original `.md`, `.pdf`, and `.docx` files uploaded by the user.

### 1.4 AI / Model Tier
* **LLM & Embedding Engine:** Ollama (Local) / Cloud API (Production)
  * **Role:** Generating text and mathematical embeddings.
  * **Responsibilities:** Converting text chunks into vectors (`nomic-embed-text`) and generating conversational responses (`llama3`, `mistral`, or external APIs like OpenAI).

---

## 2. System Data Flows

### 2.1 Document Ingestion Flow
1. **Upload:** User uploads a document via the Angular UI.
2. **Storage:** FastAPI receives the file, saves it to the Docker Volume, and creates a "Pending" record in the SQL database.
3. **Trigger:** User clicks "Sync" in the UI.
4. **Processing:** FastAPI reads the file from the volume, parses the text, and splits it into semantic chunks.
5. **Embedding:** FastAPI sends the chunks to the Embedding Engine to get vector representations.
6. **Database Write:** 
   * Vectors and metadata are upserted into Qdrant.
   * File status is updated to "Vectorized" in the SQL database.

### 2.2 Chat & Retrieval Flow
1. **Query:** User selects a chat session and sends a message in the Angular UI.
2. **Record:** FastAPI saves the user's message to the SQL database.
3. **Vectorize Query:** FastAPI sends the query to the Embedding Engine to convert it into a vector.
4. **Search:** FastAPI queries Qdrant with the vector to find the top $k$ most relevant document chunks.
5. **Prompt Assembly:** FastAPI combines the retrieved chunks, the user's query, and recent chat history (fetched from SQL) into a single prompt.
6. **Generation:** The prompt is sent to the LLM.
7. **Streaming:** The LLM's response is streamed back to the Angular UI via FastAPI. Once complete, the final AI message and its citations are saved to the SQL database.

---

## 3. Deployment Strategy

* **Local Development:** A single `docker-compose.yml` orchestrates all services (Angular dev server, FastAPI, PostgreSQL, Qdrant). Ollama runs on the host machine to utilize local GPU hardware.
* **Cloud Production (Azure Free Tier):** 
  * Infrastructure managed via Terraform.
  * FastAPI and Angular (served via Nginx) deployed to Azure App Service or a basic Virtual Machine.
  * LLM points to a cost-effective cloud API (via environment variables) to avoid cloud GPU costs.