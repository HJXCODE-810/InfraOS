# Task 000 — ChatGPT Sites runtime validation

Status: **not executed**. This is the test plan and evidence sheet for a later implementation session. The current local Fastify app is not proof of Sites compatibility.

The installed Sites skill describes a server-backed Cloudflare Worker ES module, `.openai/hosting.json`, and D1 bindings. Its storage guidance describes schema migrations and local versus hosted D1 databases. Public sharing and database durability must still be observed in an actual Site. [OpenAI's Sites help](https://help.openai.com/en/articles/20001339-creating-and-using-chatgpt-sites) documents publishing, source export, and database migration caveats.

| Check | Evidence to capture | Status |
|---|---|---|
| 1. React frontend renders | Private preview URL and screenshot | Pending |
| 2. Backend handles HTTP | Worker route status and body | Pending |
| 3. Server TypeScript runs | Build output and backend computation | Pending |
| 4. Managed D1 access | Bound database read from Worker | Pending |
| 5. Migrations | Generated SQL, applied migration record | Pending |
| 6. Persistent create/retrieve | Insert and read same synthetic record | Pending |
| 7. Pure BFS in backend | Known F-02 fixture result | Pending |
| 8. Frontend talks to backend | UI result from route, not local calculation | Pending |
| 9. React Flow works | Canvas renders and asset selection works | Pending |
| 10. Source export/GitHub | Exported source and build from checkout | Pending |
| 11. Local/hosted testing | Document supported test command and result | Pending |
| 12. Public access | Anonymous reviewer opens published URL | Pending |
| 13. Redeploy persistence | Record survives a new published version | Pending |

Record actual date, account/workspace, Site project and version IDs, exact scaffold version, commands, results, failures, and any plan/usage limits. Do not put credentials, private user data, or secret values in this file. Treat any failed check as an architecture decision input, not as permission to silently change hosting.
