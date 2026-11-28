# Trivector 360 System Architecture

## Overview
Trivector 360 is an integrated CRM and ERP platform designed for industrial automation companies. The platform unifies sales leads, customer profiles, quotation generation, sales orders, bill of materials (BOM), engineering workflows, inventory management, procurement, fulfillment, tax invoicing, after-sales service, and an industrial AI assistant.

```
       +---------------------------------------------+
       |         Web Client (React 18 + Vite)        |
       |  Enterprise Management & Customer Portal    |
       +----------------------+----------------------+
                              |  HTTPS / REST / JSON
                              v
       +---------------------------------------------+
       |         Reverse Proxy & Web Server          |
       |            (Nginx / Docker Gateway)         |
       +----------------------+----------------------+
                              |
                              v
       +---------------------------------------------+
       |         Backend API Service (Express.js)    |
       |  Modular Services, Controllers, Middleware  |
       +-----+----------------+---------------+------+
             |                |               |
             v                v               v
       +-----------+   +-------------+  +------------+
       | PostgreSQL|   |   ChromaDB  |  | OpenAI API |
       |    16     |   | Vector Store|  | Copilot LLM|
       +-----------+   +-------------+  +------------+
```

## Layers

### 1. Presentation Layer (Frontend)
- **Framework**: React 18, Vite build tool, Lucide React icons, Recharts visualization.
- **Components**: Metric scorecards, real-time KPI dashboards, status-aware data tables, line-item pricing calculators, document viewer drawers, and Customer Self-Service Portal.
- **Client State**: Token-based authentication, modular route rendering, dynamic toast alerts, and persistent session storage.

### 2. Application Layer (Backend API)
- **Runtime**: Node.js 20+ with Express REST API.
- **Architecture**: Modular service-oriented design (`crm`, `customers`, `sales`, `inventory`, `procurement`, `engineering`, `fulfilment`, `finance`, `service`, `hr`, `portal`, `ai`, `reports`, `notifications`).
- **Security**: JWT authentication, bcrypt password hashing, Helmet headers, CORS controls, rate limiting, and parameter validation.

### 3. Data & Storage Layer
- **Relational Database**: PostgreSQL 16 with normalized schema, foreign keys, indexes, and schema migration tracking.
- **Stock Ledger**: Immutable stock movement audit log with row-level locking (`SELECT ... FOR UPDATE`) preventing negative inventory balances.
- **Vector Search & Documents**: ChromaDB adapter and PostgreSQL chunk indexing for RAG knowledge retrieval with source citations.
