# Assignment requirements

Source: the project owner supplied **“Pre-Task: Simple File Management System”** in the project conversation on **2 December 2026**. This is a structured summary of that supplied text, not an invented rubric or a claim that every deliverable is finished.

## Objective and required implementation

Build a web application for managing text-based notes, with a title and content, demonstrating create, read, update, and delete operations.

- Use **Vue.js with JavaScript** for a responsive frontend.
- Provide a RESTful CRUD API. **Node.js/Express or Java Spring Boot** are allowed.
- Use a database. **SQLite, MySQL, or Postgres** are allowed; H2 is also permitted for Spring Boot.
- Demonstrate JavaScript fundamentals, including ES6+ features such as async/await for API calls.
- Create a note with title/content, list all notes, update a note, and delete a note with a confirmation prompt.
- A clean minimal interface is sufficient. A polished/fancy UI is optional; functionality remains the priority.
- **Deploy the app and share its live URL.** Example platforms in the brief include Vercel, Heroku, Netlify, and Railway.

## Required AI-use documentation

Include a **Development Process** section in the README containing **2–3 examples** of AI use. For each, provide:

1. The prompt given.
2. The AI's output.
3. How it was modified or verified.
4. Why those changes or verification decisions were made.

The brief encourages AI assistance but asks for transparent decision-making rather than unsupported attribution.

## Optional bonus and recommendations

- Dockerfile or Docker Compose for running the application is optional.
- Tailwind, Vuetify, Bootstrap, animation libraries, and design-reference research are optional choices, not mandatory dependencies.
- Spring Boot/MySQL are recommended in one stack section, but Express and SQLite are explicitly allowed elsewhere and in that recommendation section. The selected Vue/JavaScript/Express/SQLite stack is permitted.
- Thorough CRUD/UI testing, responsive behavior, and balancing visual ambition with working functionality are encouraged.

## Deployment authorization and evidence

The owner lifted the earlier deployment restriction on 2 December 2026 and configured the existing Railway `noteflow-server` service. The [public HTTPS application](https://noteflow-server-production.up.railway.app) and `/api/health` returned 200, actual hosted browser tests passed, and Railway reported a successful deployment through its GitHub integration. The live-URL requirement is now satisfied. Detailed hosted persistence and access limitations are recorded separately in [the production report](PRODUCTION_TEST_REPORT.md) and [requirement checklist](SUBMISSION_READINESS.md).
