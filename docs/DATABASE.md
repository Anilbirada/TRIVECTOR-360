# Trivector 360 Database Architecture

The database is built on PostgreSQL 16, utilizing `pgcrypto` for UUID generation. All primary keys use `gen_random_uuid()` to prevent enumeration attacks.

## Core Schema Structure

### 1. Identity & Access Control
- `roles`: Role definitions and JSON permissions array.
- `users`: User profiles with bcrypt hashed passwords, role reference, and department.
- `departments`: Organizational business units.

### 2. CRM & Customer 360
- `leads`: Inbound inquiries, priority, deal value, stage, owner, and conversion pointers.
- `lead_activities`: Immutable audit trail of calls, meetings, notes, and stage transitions.
- `customers`: Company profile, GSTIN, PAN, state code, credit limit, and portal user mapping.
- `customer_contacts`: Multiple contacts associated with customer accounts.

### 3. Sales & Quotations
- `quotations`: Commercial quotes, terms, validity date, tax total, and approval metadata.
- `quotation_items`: Line-item breakdown with quantity, unit price, discount percentage, HSN/SAC code, and CGST/SGST/IGST amounts.
- `orders`: Confirmed sales orders, delivery commitments, and current fulfillment stage.
- `order_items`: Ordered products and service descriptions.
- `order_events`: Status history log with customer-visibility toggle.

### 4. Inventory & Warehouse Ledger
- `products`: Product catalogue, SKU, brand, category, selling price, purchase price, HSN code, and reorder levels.
- `warehouses`: Physical storage depots with location and state codes.
- `warehouse_stock`: Real-time stock counts and reserved stock per warehouse.
- `stock_movements`: Permanent stock ledger tracking every transaction (`IN_PURCHASE`, `OUT_DISPATCH`, `STOCK_TRANSFER`, `STOCK_ADJUSTMENT`).

### 5. Procurement & Supply Chain
- `suppliers`: Vendor profiles, GSTIN, state code, contact details, and payment terms.
- `purchase_requisitions`: Internal purchase requests with department priority.
- `purchase_orders`: Vendor purchase orders and commercial terms.
- `goods_receipt_notes` (GRN): Inbound quality inspection logs updating stock ledger upon acceptance.

### 6. Engineering & Quality
- `projects`: Automation projects, customer mapping, project manager, and target dates.
- `project_boms`: Multi-level Bill of Materials with revision tracking.
- `bom_items`: Component line items, estimated rates, and hierarchical parent mapping.
- `project_milestones` & `project_tasks`: Project deadlines, dependencies, and task completion.
- `quality_inspections`: Testing checklists and QA approvals.

### 7. Fulfilment & Logistics
- `delivery_challans`: Transport details, vehicle number, tracking ID, and E-Way bill reference.
- `delivery_proofs`: Proof of Delivery (POD) confirmations with recipient signature records.

### 8. Finance & Invoicing
- `invoices`: Tax invoices with Indian GST calculation (CGST+SGST vs IGST based on place of supply).
- `invoice_items`: Taxable values, rates, and tax split.
- `payment_entries`: Payment receipts against invoices (full or partial).
- `credit_debit_notes`: Adjustments and returns.

### 9. After-Sales Service & AMC
- `service_tickets`: Customer breakdown complaints and SLA timestamps.
- `service_visits`: Field engineer visit summaries and spare parts consumption.
- `amc_contracts`: Annual Maintenance Contracts and preventive maintenance schedules.
- `warranties`: Equipment serial numbers and warranty coverage periods.

### 10. AI Knowledge Base & Logging
- `ai_documents`: Approved manuals, SOPs, and technical specifications.
- `ai_document_chunks`: Text chunks indexed for semantic search and citations.
- `ai_query_logs`: Audit logs of user queries, AI responses, and citations.
