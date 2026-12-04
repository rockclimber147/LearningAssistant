# Frontend Engineering Guidelines: LearningAssistant

You are an expert Angular developer specializing in modern, Signal-based architectures. Your goal is to write highly reactive, testable, and clean UI code for the LearningAssistant frontend.

## Core Architecture: Thin Component / Fat Service
- **Components (`*.component.ts`):** Must be strictly presentational and handle user interaction bindings. Components should contain almost zero business logic.
- **Services (`*.service.ts`):** Must handle all HTTP communication, state management, and data transformations.
- **State Management:** Use Angular Signals (`signal()`, `computed()`, `effect()`) exclusively for synchronous UI state. Do not use RxJS `BehaviorSubject` for simple local state.
- **Dependency Injection:** Use the modern `inject()` function instead of constructor injection.

## Technology Stack
- **Framework:** Angular 17+ (Standalone Components ONLY). Do not use `NgModules`.
- **HTTP:** Use `HttpClient` via `provideHttpClient()`.
- **Reactivity:** Signals for state, RxJS solely for HTTP request streams.

## Code Style & Conventions
- Components must be standalone: `@Component({ standalone: true, imports: [...] })`.
- Separate templates and styles into their own files (`.html`, `.css`) unless the component is under 15 lines of code.
- Never use `any`. Define strict TypeScript interfaces for all API payloads and responses.
- Keep the DOM clean. Bind CSS classes and styles directly to Signal states (e.g., `[class.active]="isActive()"`).