# WhatsApp appointment scheduling assistant

A local prototype for booking appointments at a single-professional barbershop, built with TypeScript, NestJS and SQLite. It models a WhatsApp conversation through HTTP requests. The WhatsApp integration is planned.

The model interprets Brazilian Portuguese messages. The backend checks the customer's constraints, ranks available slots and decides whether a booking can proceed. Customers receive a confirmation only after the booking commits or the backend retrieves a previously committed receipt.

## Booking workflow

[![Two HTTP requests take a conversation from slot offers to a booking. A matching retry returns the saved receipt before the model runs. A reused ID with different input, an invalid selection or an overlap returns HTTP 409.](docs/architecture/booking-workflow.svg)](docs/architecture/booking-workflow.svg)

The caller sends the customer's message to `POST /local/evals/slot-exclusion`. When the customer picks a time, the caller sends the reply and the offer history to `POST /local/bookings`. SQLite checks the interval again inside the write transaction because another customer may have booked it in the meantime.

## Quick start

Install Git, Node.js 24 or later and npm. From a fresh clone, run these commands in the repository root.

```bash
git clone --branch master https://github.com/Jaimera/wpp-ai-assistant.git
cd wpp-ai-assistant
npm ci
npm run eval:seed
npm run eval:regression
```

`npm ci` installs the dependencies pinned in the lockfile. Both evaluation commands compile the project and run synthetic cases with simulated model responses. They require no `.env` file, API credentials, running server or existing database.

| Command | What it checks | Expected result |
| --- | --- | --- |
| `npm run eval:seed` | Time exclusions, service duration, slot ranking and choices across conversation turns | 24 passing tests |
| `npm run eval:regression` | Acceptance, booking conflicts, temporary holds and confirmation after commit, including four SQL fixtures loaded into memory | 19 passing tests |

A failed assertion in either suite produces a nonzero exit code. These results measure the scheduling logic under controlled inputs. The [evaluation guide](evals/README.md) describes the datasets and live model checks in Portuguese.

## Try the HTTP smoke test

```bash
npm run smoke
```

The test starts two NestJS instances on temporary loopback ports, simulates the OpenAI transport and shares a temporary SQLite file. Expect 10 passing tests, including the parent test.

In the [lost-response scenario](src/smoke/app.smoke.ts#L303), the first instance commits a booking and drops the connection before returning the receipt. The second instance receives the same request, retrieves the receipt without another model call and verifies that the database contains exactly one booking.

## Run the local server

```bash
npm start
```

Open [http://127.0.0.1:3000/](http://127.0.0.1:3000/) or run the following command in another terminal.

```bash
curl -i http://127.0.0.1:3000/
```

Expect HTTP 200 and `Hello, world!`. Press Ctrl+C to stop the server. The server creates its SQLite database on startup.

For the scheduling examples, copy [.env.example](.env.example) to `.env`, set `OPENAI_API_KEY` and choose an available model in `OPENAI_MODEL`. Restart the server and use the synthetic requests in [requests/](requests/). They assume port 3000. New scheduling requests call OpenAI and may incur charges.

| Route | Behavior |
| --- | --- |
| `GET /` | Checks startup without an external provider. |
| `POST /local/evals/slot-exclusion` | Interprets constraints and offers up to two slots. With a date and customer ID, it can write temporary holds. |
| `POST /local/bookings` | Rechecks availability inside the write transaction. A successful booking returns HTTP 201 and `Agendado`. A conflicting booking returns HTTP 409. |

### Configuration

| Variable | Purpose |
| --- | --- |
| `PORT` | Loopback port, default `3000`. |
| `BOOKINGS_DB_PATH` | Writable SQLite file, default `.data/bookings.sqlite`. |
| `BOOKING_HOLD_HOURS` | Positive hold duration in hours, default `4`. |
| `OPENAI_API_KEY` | Required for live interpretation and model evaluations. |
| `OPENAI_MODEL` | A Responses API model with Structured Outputs support. Check availability in your account. |
| `LLM_CONVERSATION_ENABLED` | Set to `true` to let the model choose among approved replies on the evaluation route. Default `false`. |
| `LANGSMITH_API_KEY`, `LANGSMITH_AGENT_ID` | Optional tracing credentials and agent ID. The default agent ID is `wpp-ai-assistant`. |
| `LANGSMITH_AGENT_ENVIRONMENT` | Register the agent under `local`. The tracing code currently uses that environment explicitly. |
| `LANGSMITH_ENDPOINT`, `LANGSMITH_WORKSPACE_ID` | Optional SDK settings for the region and workspace. |

`smoke:live`, `eval:offers:live`, `eval:conversation:live` and `eval:openai` call OpenAI. `eval:conversation:trace` also sends synthetic inputs, replies and decisions to LangSmith. Use synthetic data throughout.

## Guarantees and limitations

- **Booking conflicts.** SQLite uses `BEGIN IMMEDIATE` to serialize the final availability check and write for callers sharing the same file. Model calls happen outside the transaction. Adjacent appointments can share an end and start time.
- **Retries.** Repeating a committed request with the same `requestId` and matching request fingerprint returns its saved receipt. Reusing the ID with a different fingerprint returns `409 idempotency_conflict`.
- **Trust.** The local caller supplies the conversation history, identity and candidate times. The server assumes a trusted test environment. Authentication, proof of offer delivery, human takeover and production deployment remain future work.
- **Intent.** The backend checks time references and availability. An incorrect model interpretation can still turn a hesitant or negative reply into a booking. The current tests cover a limited set of expressions.
- **Evaluation coverage.** Eight [pending acceptance cases](evals/datasets/edge-cases/offer-acceptance-cases.ts) run as `todo` in `npm run eval` and `npm run eval:offers`. Those commands can exit successfully despite discrepancies. The live acceptance examples overlap with the prompt examples, so they provide regression evidence for familiar inputs.

## Project documentation

The supporting documents are in Portuguese.

- [Domain glossary](GLOSSARY.md) and [pilot policies awaiting validation](docs/politicas-do-piloto.md)
- [Architecture decisions](docs/adr/README.md) and [technology strategy](docs/architecture/technology-strategy.md). ADR 0001 has no declared status. ADRs 0002 and 0003 are proposals.
- [Roadmap](docs/planning/README.md) and [requirements traceability](docs/planning/03-rastreabilidade.md)
- [OpenSpec publication review proposal](openspec/changes/revisar-publicacao-do-portfolio/proposal.md) with open tasks
- [Engineering workflow](docs/engineering/multi-agent-team.md) for the Codex roles and `run-team` skill
