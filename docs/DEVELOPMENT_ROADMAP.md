# Trivector 360 Development Roadmap

## Current Implementation Status

### Completed Modules & Capabilities (Production-Ready)
- [x] Centralized RBAC with 15 database-driven roles and customer account isolation.
- [x] CRM & Lead Management with pipeline stages, activity tracking, and customer conversion.
- [x] Customer 360 profiles with contact persons and transaction histories.
- [x] Quotation engine with decimal math, GST calculations, approval lifecycle, and PDF export.
- [x] Sales Order lifecycle tracking with public event timelines.
- [x] Multi-warehouse inventory with permanent stock ledger and row-level locking.
- [x] Procurement management with Purchase Orders, PO PDF generation, and GRN integration.
- [x] Engineering Projects with multi-level Bill of Materials (BOM), milestones, and QA inspections.
- [x] Fulfilment & Delivery Challans with PDF generation and Proof of Delivery (POD) signoff.
- [x] Finance with GST Tax Invoicing (CGST/SGST/IGST), payment entries, and customer ledger.
- [x] Service desk with breakdown tickets, SLA calculation, and field engineer visits.
- [x] HR management with employee directory, digital check-in/out, and leave workflows.
- [x] Customer Self-Service Portal strictly isolated by account.
- [x] Industrial AI Copilot with grounded RAG technical retrieval and live BI queries.
- [x] Production Docker Compose with isolated database networks and automated backup scripts.
- [x] 20-scenario automated integration test suite.

---

## Future Development & Planned Integrations

### Phase 1: Statutory Integrations
- [ ] Direct GST Portal e-Invoice & e-Way Bill API integration via authorized GSP.
- [ ] Payment gateway integration (Razorpay / Cashfree) for online invoice settlements.

### Phase 2: Communication Channels
- [ ] WhatsApp Business Cloud API integration for automated order and dispatch updates.
- [ ] SMTP / SendGrid email delivery adapter for quotation and invoice dispatch.

### Phase 3: Advanced AI & Vector Expansion
- [ ] Full automated document chunking and embeddings synchronization pipeline to ChromaDB.
- [ ] OCR scanning for incoming supplier paper invoices and physical GRN challans.
