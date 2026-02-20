# Fault-Tolerant Webhook Dispatcher
## System Resilience Challenge – Levich Solutions Pvt Ltd.

---

## 📌 Overview

This project implements a resilient webhook delivery system for a Fintech platform.

In payment platforms, once a transaction occurs, the system must notify external merchant servers through HTTP webhooks. However, merchant systems are often unreliable and may:

- Timeout
- Return 5xx responses
- Be offline for extended durations
- Respond slowly or intermittently

A naive implementation that sends the webhook directly from the API risks permanent event loss if the receiver is unavailable.

This system is designed to guarantee:

> **At-Least-Once Delivery of Webhook Notifications even under system crashes, network failures, or unreliable destination servers**

---

## ❌ Problem With Direct Webhook Dispatch

Typical synchronous dispatch: 
> API → HTTP POST → Merchant

If this fails due to:

- Network outage
- Receiver downtime
- Dispatcher crash

The notification is permanently lost.

This is unacceptable in fintech environments where transaction notifications are critical.

---

## ✅ Proposed Solution

Persist webhook events in a durable storage system before attempting delivery and asynchronously dispatch them using a retry-enabled worker.

---

## 🏗️ System Architecture

The system consists of four independently running services:

| Service | Responsibility |
|---------|----------------|
API Service | Accepts incoming webhook events |
PostgreSQL | Persistent job queue |
Worker | Dispatch + retry logic |
Mock Receiver | Simulates unreliable merchant |

All services are containerized using Docker and communicate over Docker's internal network.

---

## 📥 API Contract

### Endpoint

POST http://localhost:3000/events

---

### Request Body

Send using Postman or curl:

### Request Body (Using postman)
Select:

Body → Raw → JSON

Paste:

```json
{
  "payload": {
    "amount": 500,
    "currency": "INR"
  },
  "target_url": "http://receiver:4000/webhook"
}
```

---

### Request Body  (Using Terminal)

```bash
curl -X POST http://localhost:3000/events \
-H "Content-Type: application/json" \
-d '{
"payload":{"amount":500},
"target_url":"http://receiver:4000/webhook"
}'
```

---

### Expected Response
```json 
202 Accepted
```

---

## 🔁 Internal Flow After API Call

1. API receives event.
2. Event is persisted in PostgreSQL with:

   - status = pending
   - attempt_count = 0
   - next_retry_at = current timestamp

3. API immediately responds to client (non-blocking ingestion).
4. Worker asynchronously polls retryable jobs from DB.

---

## 🔐 Concurrent-Safe Job Fetching

Worker uses:

```sql
SELECT * FROM webhook_events
WHERE status IN ('pending','retrying')
AND next_retry_at <= NOW()
FOR UPDATE SKIP LOCKED
```
This ensures:

- Row-level locking
- No duplicate processing
- Safe concurrent dispatch
- No thundering herd effect

---

## 🚚 Delivery Attempt

Worker attempts HTTP POST to target_url.

Each outbound request is signed using: 
> HMAC-SHA256

Header: 
> X-Webhook-Signature

This allows receiver to verify request authenticity using shared: 
> WEBHOOK_SECRET

---

## 🔁 Retry Strategy

If webhook fails due to:

- Timeout
- Network failure
- 500 response

Retry metadata is updated in DB.

Retry delay is calculated using: 
> delay = baseDelay * (2 ^ attempt_count)

Example:

| Attempt | Delay |
|---------|-------|
1 | 2s |
2 | 4s |
3 | 8s |
4 | 16s |
5 | 32s |

Retry schedule is persisted using: 
> next_retry_at

---

## 💣 Crash Recovery

If worker crashes during retry:

- Job remains stored in PostgreSQL
- Retry schedule is persisted
- No event is lost

Upon worker restart:

Retry resumes automatically based on: 
> next_retry_at

This satisfies the assignment requirement:

> Message must not be lost even if service process is killed mid retry.

---

## 🧪 Mock Receiver

Simulates real-world unreliable merchant server by:

- Failing ~70% of requests
- Introducing artificial delay
- Returning intermittent 500 responses

---

## 🐳 Running The System



### 1. Clone Repository

```bash
git clone <your-repo-link>
cd webhook-dispatcher
```

### 2. Ensure Docker Desktop Is Running
Verify:
```bash
docker info
```
### 3. Create Environment File
Create:
```bash
touch .env
```
Add:

```bash
DATABASE_URL=postgres://postgres:postgres@postgres:5432/postgres
WEBHOOK_SECRET=mysecret
```
### 4. Start All Services

From project root: 
```bash 
docker compose up --build
```

This will start:
- PostgreSQL container
- API service
- Worker service
- Mock Receiver


---

## 🔍 Testing Retry Behaviour

Send event using curl or Postman.

Observe worker logs:

FAIL retry in 2s

FAIL retry in 4s

FAIL retry in 8s

SUCCESS

This confirms:
- Receiver failure
- Exponential backoff retry
- Successful eventual delivery

---

## 🛑 Testing Crash Recovery

1. Trigger webhook event.
   - Send request using Postman or curl.

2. Stop worker container mid retry:
    ```bash 
    docker compose stop worker
    ```
    Retries will stop.

3. Restart worker: 
    ```bash 
    docker compose up worker
    ```

Retry resumes automatically from persisted state.

This proves:
- Retry schedule stored in DB
- No message loss on crash
- At-Least-Once Delivery guarantee
---

## 📬 Environment Variables

Configured using: .env

Example:

```
DATABASE_URL=postgres://postgres:postgres@postgres:5432/postgres
WEBHOOK_SECRET=mysecret
```

---

## 🧠 Design Justification

PostgreSQL is used as a durable job store instead of in-memory queues to ensure:
  - Retry scheduling survives process crashes
  - No message loss occurs on worker restarts
  - Delivery state persists across system failures

In-memory queues would result in permanent message loss if the dispatcher process is terminated mid retry.

## 📌 Delivery Semantics

This system guarantees **At-Least-Once Delivery** semantics.  
Duplicate webhook delivery may occur in failure scenarios, therefore downstream receivers must be idempotent.

---


## 📈 Advantages

- Durable job persistence
- Fault-tolerant dispatch
- Crash-safe retry scheduling
- Horizontal scalability
- Concurrent-safe processing
- Exponential backoff retry

---

## ⚠️ Limitations


#### 1. Duplicate Delivery Risk

Since the system guarantees At-Least-Once Delivery, the same webhook may be delivered more than once in case of:
- Network timeout after successful delivery
- Worker crash after sending request but before DB update

Therefore, receiver must handle idempotency using:
- Transaction ID
- Idempotency key

#### 2. No Retry Cap

Retries continue indefinitely until success.

In production:
- Retry limit should exist
- Dead Letter Queue should capture permanently failing jobs

#### 3. No Rate Limiting

Repeated retries may overload merchant server.

Production systems should implement:
- Per-merchant rate limiting
- Circuit breaker pattern

---

## 🚀 Future Improvements

- Dead Letter Queue
- Idempotency keys
- Retry cap
- Rate limiting
- Observability
- Circuit breaker pattern

---

## 📌 Assignment Requirement Mapping

| Requirement | Implementation |
|------------|----------------|
| Async dispatch | Worker |
| Crash recovery | Persistent DB |
| Retry scheduling | next_retry_at |
| No in-memory queue | PostgreSQL |
| Backoff | Exponential |
| Auth verification | HMAC |
| Mock receiver | Chaos server |

---

## 📜 Delivery Guarantee

This system guarantees:

> At-Least-Once Delivery of webhook events even under system crashes or unreliable network conditions.


