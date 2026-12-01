# Architecture

The Vue client calls the Express API via a centralized fetch wrapper. Express validates requests and accesses SQLite through prepared statements. A single server serves the production build and API. SQLite uses a configurable file, WAL mode, and a busy timeout. Vite proxies API calls during development. Theme and view preferences alone use local storage.
