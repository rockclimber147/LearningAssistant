# Frontend Engineering Guidelines

## Angular architecture

- Use standalone components and the existing Angular dependency-injection patterns.
- Keep components thin: coordinate view state and user events there, and put reusable business logic and HTTP access in injectable services.
- Keep component templates and styles in their own `.html` and `.css` files; avoid inline templates and styles.
- Prefer signals for local reactive state and `ChangeDetectionStrategy.OnPush`.
- Use strict TypeScript types. Avoid `any`, unsafe casts, and success-shaped fallbacks.

## UI and reliability

- Keep views accessible: use semantic elements, labels, keyboard-operable controls, and visible focus states.
- Surface loading, empty, and error states. Do not silently swallow failed requests.
- Keep API models and service methods explicit, and keep components independent of transport details where practical.
- Clean up subscriptions, editors, and other resources when their owning component is destroyed.
- Add focused tests for new behavior and run the narrowest applicable build or test command.

## Collaboration with the backend

- Treat the backend API as the source of truth for persisted data and validation.
- Send canonical workspace-relative paths; never construct filesystem paths in the browser.
- Preserve Markdown frontmatter when loading and saving notes.
- Follow `../backend/AGENT_INSTRUCTIONS.md` when changing Python or API code.
