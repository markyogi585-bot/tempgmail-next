# Open-Source Email & OTP Engine Research Report

## Evaluated Technologies & Repositories

| Repository / Service | License | Strengths | Limitations in Current Infra |
|---|---|---|---|
| [googleapis/google-api-nodejs-client](https://github.com/googleapis/google-api-nodejs-client) | Apache-2.0 | Official Gmail REST API (`users.messages.list/get`, `users.watch`) with sub-second push via Pub/Sub. | Requires OAuth2 client/refresh tokens per Gmail account and a configured GCP Pub/Sub topic. |
| [Google Cloud Pub/Sub](https://cloud.google.com/pubsub/docs) | Apache-2.0 (SDK) | True event-driven webhook push (`POST /api/webhooks/gmail`) with zero polling. | Requires GCP project billing/IAM + OAuth2 `gmail.users.watch` renewal every 7 days. |
| [postalsys/imapflow](https://github.com/postalsys/imapflow) | MIT | Modern async IMAP client supporting App Passwords, `IDLE` (`exists` event), UID-range queries, and strict timeouts. | Persistent `IDLE` sockets cannot stay open inside stateless Vercel serverless functions (10–60s limit). |
| [nodemailer/mailparser](https://github.com/nodemailer/mailparser) | MIT | Battle-tested MIME parser extracting `html`, `text`, `subject`, `to`, `cc`, `deliveredTo`, and `messageId`. | CPU-bound on very large attachments; mitigated by only parsing unseen UIDs. |

## Selected Architecture

1. **App-Password Pool Compatibility (`imapflow` + `mailparser`)**:
   - Because admin-provisioned Gmail accounts use 16-letter App Passwords (`tg_accounts`), `imapflow` + `mailparser` works out of the box without requiring per-account GCP OAuth consent.
2. **Fast UID-Diff Sync + Supabase Cache**:
   - On each sync, `imapflow` queries only `{ uid: true }` for recent messages, diffs against `tg_messages_cache` UIDs in Supabase, and downloads `source: true` **only for unseen UIDs**.
3. **Event-Driven Frontend Delivery (SSE `/api/messages/stream`)**:
   - The frontend subscribes to Server-Sent Events (`/api/messages/stream`) with automatic reconnect and a clean fallback sync, eliminating full-page refreshes and preserving scroll position.
4. **Numeric + Alphanumeric OTP Extraction**:
   - Extracts both 4–8 digit numeric OTPs (`482913`) and alphanumeric codes (`G-123456`, `AB12CD`) while stripping remote tracking pixels and never logging verification codes.
