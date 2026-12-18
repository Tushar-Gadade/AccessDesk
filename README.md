# AccessDesk

AccessDesk replaces scattered messages about temporary tool access with a single record of who asked, why, who decided and when approval ends. It tracks approvals only. It never grants permissions in an external service.

## Technologies Used

- MongoDB — Database and data persistence
- Express.js — Backend API development
- React.js — Frontend user interface
- Node.js — Backend JavaScript runtime
- Esbuild — Frontend bundling
- Node.js Test Runner — Automated integration testing
- Git and GitHub — Version control and repository hosting
- Code0 — AI-assisted development

![Employee dashboard showing pending, active, rejected and expired requests](docs/requests.png)

## Run locally

Use Node.js 22.13 or newer with npm. The first run needs internet access for dependencies and, by default, a MongoDB 7.0.24 binary. Run these commands in the directory containing package.json.

```sh
npm ci
npm start
```

Open [AccessDesk](http://127.0.0.1:3000). Stop with Ctrl+C. Restart after source changes to rebuild the client. No API key or separate database setup is needed on supported systems.

- The local launcher starts a real MongoDB process on loopback and stores data under `.data/`. It seeds an empty requests collection with fictional examples.
- To use an existing MongoDB server instead, copy `.env.example` to `.env` and set `MONGODB_URI`. Use a dedicated demo server. The application selects the `accessdesk` database and creates an index in `requests`. Keep credentials out of Git.
- If the binary download is blocked, set the shell variable `MONGOMS_SYSTEM_BINARY` to the absolute path of a compatible mongod executable. Tests always start a separate temporary process.
- For a busy port, change `PORT` in `.env` and use the corresponding URL.

## Try the workflow

1. Start as Maya Shah. Select **New request**, choose **Notion**, enter 7 days and explain why you need it. Submit.
2. Try submitting the same resource again. The original stays pending and the form shows a conflict.
3. Use the top-right demo profile menu to switch to Alex Chen, the reviewer. Open Maya's Notion request and approve it. The access period starts now.
4. Open the seeded pending GitHub request. Choose **Reject**, explain why and confirm.
5. Switch back to Maya. Check the active approval, the rejection reason and the **Activity** timeline. Filter by **Expired** to see the seeded Jira example. Sam Patel has a separate employee view.

![Reviewer inspecting a pending request](docs/review.png)

## How the application works

React renders the interface. The client sends JSON over HTTP to Express running on Node.js. The MongoDB driver stores one document per request with a short embedded history, so a decision and its history event are written together.

| File | Responsibility |
| --- | --- |
| client/main.jsx | Profile, filters, request list, activity and refresh |
| client/Details.jsx | Form, validation hints, decision controls and history |
| client/api.js | HTTP requests and error handling |
| server/index.js | Startup, sample data and shutdown |
| server/database.js | MongoDB connection and unique index |
| server/domain.js | Resource catalogue, validation and expiry |
| server/app.js | Express routes, role rules and error responses |
| server/seed.js | Fictional examples for a fresh database |
| test/requests.test.js | Integration tests against isolated MongoDB |

### API

Send `X-Demo-User` with `maya`, `sam` or `alex`. For writes use `Content-Type: application/json`.

| Method and path | Behaviour |
| --- | --- |
| GET /api/requests | 200 with the current profile's items, people and resources |
| POST /api/requests | Employee only. Returns 201 with a pending request |
| PATCH /api/requests/:id | Reviewer only. Returns 200 with the decision and history |

Example creation body

```json
{"resource":"Notion","days":7,"justification":"Write onboarding instructions for the support team."}
```

Send `{"decision":"Approved"}` or `{"decision":"Rejected","reason":"Please specify the project."}` for a pending record. Errors include an `error` message. Invalid inputs return 400, unknown profiles 401, disallowed actions 403, missing records 404 and duplicate or stale writes 409.

### Rules and trade-offs

- A valid request uses a listed resource, 1–90 whole days and a trimmed justification of 10–500 characters. A rejection requires 1–500 non-blank trimmed characters.
- A partial unique index covers employee and resource when `open` is true. Pending and active records block duplicates. Rejection or expiry releases the pair while retaining history.
- A decision updates only a pending document. Two concurrent decisions cannot both succeed.
- A day is 24 hours. The server checks expiry on API calls, including before new submissions. The browser refreshes every 30 seconds. The expiry event uses the deadline even after downtime. Timestamps display in the browser's local time.

## Testing

Run `npm test`. Tests ignore the application database URL. They exercise real HTTP responses and MongoDB writes, including concurrent submissions, competing decisions, data visibility, invalid input, rejection and reapplication. An injected clock checks one millisecond before expiry and at the deadline without waiting days.

For a manual check, follow the demo above, refresh the page and confirm the decisions remain. Try a blank rejection reason and a duration of 91 days. Confirm that neither is saved.

## Limitations

This is a local demonstration with a selectable identity. Anyone using it can choose the reviewer profile or change the demo header. Keep it on loopback with fictional data. A shared deployment would require authenticated identities, a trusted membership directory and protected audit storage. The small demo loads the visible list in one response. Larger teams would need pagination and a scheduled expiry worker if timely external actions were required.

## AI Development Experience

OpenAI Codex assisted with initial implementation, test design, debugging and documentation. Frigga Cloud's Code0 VS Code extension was subsequently used for architecture understanding, backend validation, frontend improvements and automated testing.

| Code0 activity | How it helped | Independent check | Actual outcome |
|---|---|---|---|
| Architecture review | Explained MERN architecture, folder structure, API communication and request lifecycle | Reviewed the generated explanation with ChatGPT | Improved understanding of application structure without modifying source code |
| Backend validation | Identified misleading error messages for incorrect JSON content types | Reviewed Git diff and executed npm test locally | Improved POST and PATCH error handling with 8/8 tests passing |
| Frontend usability | Added open request indicators, activity empty state and navigation accessibility | Reviewed Git diff and manually verified the resource dropdown | Open request indicator working correctly and frontend build successful as reported by Code0 |
| Edge case testing | Added missing identity header and boundary value checks | Executed npm test locally and reviewed test changes | All 9 tests passed with zero failures |

### Final Outcome

Code0 helped improve application reliability, usability and test coverage while preserving the existing architecture and visual design.

The automated integration test suite increased from seven to nine tests, with all nine tests passing successfully.