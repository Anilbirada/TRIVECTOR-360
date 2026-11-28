# Trivector 360 – Industrial AI-Powered CRM + ERP Platform

An enterprise-grade CRM + ERP platform built for **Trivector Solutions**, designed specifically for industrial automation, AC drives, PLCs, HMIs, servo systems, robotics, control panel manufacturing, commissioning, and after-sales field services.

---

## 1. Project Introduction
Trivector 360 connects the entire business lifecycle of an industrial automation enterprise into a unified platform. It bridges sales opportunities, commercial quotations, sales orders, engineering bills of materials (BOM), multi-warehouse stock management, procurement, fulfillment, GST tax invoicing, customer support, and artificial intelligence into a single system.

---

## 2. Business Problem
Industrial engineering and automation companies frequently face fragmented workflows:
- Sales reps draft quotes without visibility into current warehouse component stock.
- Approved quotes require manual re-entry into sales orders and engineering specifications.
- Project managers lack real-time material requirements planning (MRP) linked to procurement.
- Field service engineers encounter difficulties obtaining verified technical manuals and wiring schematics on customer sites.
- Finance teams manually calculate multi-state GST splits and reconcile partial customer payments.

---

## 3. Project Objectives
- Unify customer relationship management, sales, engineering, inventory, finance, and support into a single transactional database.
- Eliminate data silos through automated conversion pipelines: `Lead → Customer → Quotation → Sales Order → Engineering Project / PO → Delivery Challan → Tax Invoice`.
- Provide an isolated Customer Self-Service Portal for client approvals, invoice access, and service requests.
- Deploy an Industrial AI Copilot grounded in approved technical manuals and real-time database metrics.

---

## 4. Industrial Use Cases
- **VFD / AC Drive Sizing & Retrofits**: Tracking technical requirements, lead times, and application notes.
- **Control Panel & MCC Manufacturing**: Multi-level Bill of Materials (BOM) management, GA drawings, and high-voltage dielectric testing checklists.
- **Robotic Automation Cells**: Milestone progress tracking, FAT/SAT inspections, and customer acceptance.
- **Annual Maintenance Contracts (AMC)**: Scheduled preventive maintenance and breakdown service ticket dispatch.

---

## 5. Feature List
- **CRM & Leads**: Pipeline stages (`New` → `Won`/`Lost`), activity logs, and one-click customer conversion.
- **Customer 360**: Full customer profile with GSTIN, PAN, billing/shipping addresses, and transaction history.
- **Quotations**: Line-item pricing, discounts, accurate GST calculations, approval limits, PDF generation, and conversion to Sales Orders.
- **Sales Orders**: Order status tracking (`Order Received` → `Delivered`), public timelines, and customer comments.
- **Inventory & Stock Ledger**: Multi-warehouse tracking (`WH-BLR-01`, `WH-PUN-01`, `WH-CHE-01`), permanent transaction ledger, and row-level locking.
- **Procurement**: Suppliers, Purchase Requisitions, Purchase Orders with PDF, and Goods Receipt Notes (GRN).
- **Engineering Projects**: Project numbers, multi-level BOMs, revisions, milestones, task dependencies, and QA checklists.
- **Fulfilment**: Delivery challans with PDF generation, transporter tracking, and Proof of Delivery (POD) signoff.
- **Finance**: GST-compliant tax invoices, CGST/SGST/IGST calculations, partial payments, and customer ledger.
- **Service Desk**: Breakdown tickets, SLA countdowns, field engineer visit logs, and AMC contracts.
- **HR & People**: Employee directory, digital attendance check-in/out, and leave approvals.
- **Customer Portal**: Account-isolated customer dashboard for quotations, orders, and complaints.
- **Industrial AI**: Grounded RAG technical Q&A, sales assistant, and live business intelligence queries.
- **Security**: 15 database-driven roles (RBAC) and customer-isolated middleware.

---

## 6. Technology Stack
- **Frontend**: React 18, Vite, Lucide React icons, Recharts visualization.
- **Backend**: Node.js 20+, Express.js, JWT, bcryptjs, decimal.js, pdfkit.
- **Database**: PostgreSQL 16 with pgcrypto, foreign keys, and transaction management.
- **AI & RAG**: OpenAI API (gpt-4o-mini), ChromaDB vector store, PostgreSQL chunk indexing.
- **DevOps**: Docker, Docker Compose, Nginx reverse proxy.

---

## 7. System Architecture
```
[React 18 + Vite] ---> [Nginx Reverse Proxy] ---> [Node.js Express API]
                                                         |
                   +------------------+------------------+------------------+
                   |                  |                  |                  |
                   v                  v                  v                  v
             [PostgreSQL 16]    [Stock Ledger]      [ChromaDB]       [OpenAI API]
```

---

## 8. Directory Structure
```
trivector360/
├── client/              # React 18 + Vite Frontend
│   ├── src/             # Application source code
│   └── package.json
├── server/              # Node.js + Express API Service
│   ├── src/             # Modular backend architecture
│   │   ├── modules/     # crm, sales, inventory, procurement, engineering, etc.
│   │   ├── middleware/  # JWT & RBAC authorization
│   │   └── utils/       # Decimal math and PDF generators
│   ├── db/              # SQL schemas and migrations
│   └── tests/           # 20-scenario integration test suite
├── docker/              # Production Dockerfiles and Nginx configurations
├── docs/                # Technical documentation
├── scripts/             # Backup and restore scripts
├── docker-compose.yml   # Development compose
├── docker-compose.prod.yml # Production compose
└── README.md
```

---

## 9. Database Information
Database schema migration `001_enterprise_schema.sql` creates normalized tables with foreign keys and indexes. All stock modifications update `stock_movements` with transactional row-level locks.

---

## 10. Installation & Quick Start

### Prerequisites
- Node.js 20+
- PostgreSQL 16 or Docker Desktop

### Quick Start
```bash
# 1. Install dependencies
npm install
npm run install:all

# 2. Configure environment
cp .env.example server/.env

# 3. Initialize database
node server/src/seedEnterprise.js

# 4. Start applications
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:5000/api/health`

### Demo Login Credentials
- **Staff / Admin**: `admin@trivector360.local` / `Tri@360Admin!`
- **Customer Portal**: `customer@apexauto.local` / `Customer@360!`

---

## 11. Automated Testing
Run the 20-scenario automated integration test suite:
```bash
node server/tests/enterprise.test.js
```

---

## 12. Production Deployment
- **Cloud Deployment on Render**: See [docs/RENDER_DEPLOYMENT.md](docs/RENDER_DEPLOYMENT.md) for 1-click Blueprint and manual deployment on Render.
- **Docker Compose & Self-Hosted**: See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for full instructions on deploying with Docker Compose, Nginx, SSL certificates, and daily backup automation.

---

## 13. Documentation
- [Architecture](docs/ARCHITECTURE.md)
- [Database](docs/DATABASE.md)
- [API Reference](docs/API_DOCUMENTATION.md)
- [Installation Guide](docs/INSTALLATION.md)
- [Docker Deployment Guide](docs/DEPLOYMENT.md)
- [Render Cloud Deployment Guide](docs/RENDER_DEPLOYMENT.md)
- [Security Policy](docs/SECURITY.md)
- [User Roles Matrix](docs/USER_ROLES.md)
- [Development Roadmap](docs/DEVELOPMENT_ROADMAP.md)

---

## 14. License
Copyright (c) 2026 Trivector Solutions. All rights reserved.
