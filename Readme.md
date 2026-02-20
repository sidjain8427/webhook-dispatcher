<!-- # Webhook Dispatcher System Resilience Challenge

This project implements a fault-tolerant Webhook Notification Engine for a Fintech platform that guarantees **At-Least-Once Delivery**, even under system crashes, network failures, or unreliable destination servers.

The system is designed to operate correctly even when:

- Destination servers frequently fail or timeout
- Network conditions are unreliable
- The dispatcher process is terminated unexpectedly

---

## 🏗️ Architecture Overview

The system is composed of the following services:

| Service | Responsibility |
|---------|---------------|
API Service | Accept webhook events |
PostgreSQL | Durable job store |
Worker Service | Dispatch + retry logic |
Mock Receiver | Simulates unreliable merchant |

Webhook events are:

1. Persisted immediately in PostgreSQL
2. Picked asynchronously by a worker
3. Delivered via HTTP POST
4. Retried on failure using exponential backoff

---

## ⚙️ Key Design Decisions

### Durable Queue Using PostgreSQL

Instead of using in-memory queues, webhook jobs are stored in PostgreSQL to ensure:

- No message loss on process crash
- Retry scheduling persistence
- System recovery after restart

---

### Safe Concurrent Processing

The dispatcher uses:

```sql
FOR UPDATE SKIP LOCKED -->






<!-- # Fault-Tolerant Webhook Dispatcher
System Resilience Challenge Submission

This project implements a **crash-safe webhook delivery system** for a Fintech platform that guarantees **At-Least-Once Delivery**, even when:

- Merchant servers are unreliable
- Network failures occur
- The dispatcher process crashes or restarts

---

## 📌 Problem Statement

In a payment platform, once a transaction occurs, the system must notify a merchant using an HTTP webhook.

However, the merchant’s system may:

- Timeout
- Return 5xx responses
- Be temporarily offline for extended durations

A naïve implementation (direct HTTP call) risks **permanent event loss**.

This system ensures that:

> **Webhook notifications are eventually delivered regardless of system or network failures**

---

## 🏗️ System Architecture

The system is composed of four independent services:

| Service | Description |
|---------|-------------|
API Service | Accepts incoming webhook events |
PostgreSQL | Durable job store |
Worker | Dispatch + retry engine |
Mock Receiver | Simulates unreliable merchant |

Each service runs inside its own Docker container and communicates over Docker's internal network.

---

## 📥 API: Event Ingestion

### Endpoint

    POST /events

### Request Body

Send using Postman / curl:

```json
{
  "payload": {
    "amount": 500,
    "currency": "INR"
  },
  "target_url": "http://receiver:4000/webhook"
}

Example Using Terminal:

curl -X POST http://localhost:3000/events \
-H "Content-Type: application/json" \
-d '{
"payload":{"amount":500},
"target_url":"http://receiver:4000/webhook"
}'

Expected Response: 
202 Accepted -->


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

> POST /events

---

### Request Body

Send using Postman or curl:

### Using postman
```json 
{
“payload”: {
“amount”: 500,
“currency”: “INR”
},
“target_url”: “http://receiver:4000/webhook”
}
```

---

### Using curl
```bash
curl -X POST http://localhost:3000/events 
-H “Content-Type: application/json” 
-d ‘{
“payload”:{“amount”:500},
“target_url”:“http://receiver:4000/webhook”
}’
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
WHERE status IN (‘pending’,‘retrying’)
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

### Start All Services

From project root: 
```bash docker compose up –-build ```

---

## 🔍 Testing Retry Behaviour

Send event using curl or Postman.

Observe worker logs:

FAIL retry in 2s

FAIL retry in 4s

FAIL retry in 8s

SUCCESS

---

## 🛑 Testing Crash Recovery

1. Trigger webhook event.
2. Stop worker container mid retry: docker compose stop worker
3. Restart worker: docker compose up worker


Retry resumes automatically from persisted state.

---

## 📬 Environment Variables

Configured using: .env

Example:

```bash
DATABASE_URL=postgres://postgres:postgres@postgres:5432/postgres
WEBHOOK_SECRET=mysecret
```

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

- Possible duplicate delivery (At-Least-Once semantics)
- Requires idempotent receiver
- Retry limits not implemented
- Dead-letter queue not present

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
Async dispatch | Worker |
Crash recovery | Persistent DB |
Retry scheduling | next_retry_at |
No in-memory queue | PostgreSQL |
Backoff | Exponential |
Auth verification | HMAC |
Mock receiver | Chaos server |

---

## 📜 Delivery Guarantee

This system guarantees:

> At-Least-Once Delivery of webhook events even under system crashes or unreliable network conditions.


