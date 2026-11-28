# Trivector 360 – Enterprise REST API Documentation

Base URL: `http://localhost:5000/api` (Local) / `https://your-domain.com/api` (Production)
Authentication: HTTP Bearer Token (`Authorization: Bearer <JWT>`)

---

## 1. Authentication & System Health
- `GET /health` – Unauthenticated API health, service status, and timestamp.
- `POST /auth/login` – Authenticate with `{ email, password }`. Returns JWT token and user profile with role permissions.
- `GET /auth/me` – Returns current authenticated user profile.
- `POST /auth/change-password` – Updates password with `{ current_password, new_password }`.
- `GET /auth/users` – Admin: List all enterprise users and statuses.
- `POST /auth/users` – Admin: Create user `{ name, email, password, role_id, department, phone }`.
- `GET /auth/roles` – List 15 enterprise roles and descriptions.

---

## 2. CRM & Lead Management (`/crm`)
- `GET /crm` – List leads with filtering (`?stage=...&search=...&priority=...`).
- `GET /crm/:id` – Retrieve lead details and full activity timeline.
- `POST /crm` – Create lead with `{ company_name, contact_name, email, phone, requirement, estimated_value, priority }`.
- `PATCH /crm/:id` – Update lead stage and fields.
- `POST /crm/:id/activities` – Record interaction `{ activity_type, notes, scheduled_at }`.
- `POST /crm/:id/convert` – Atomically converts lead to permanent Customer record and marks Won.
- `GET /crm/pipeline` – Pipeline analytics grouped by stage and sales rep.

---

## 3. Customers (`/customers`)
- `GET /customers` – List customers with outstanding balances and order counts.
- `GET /customers/:id` – 360-degree view (Contacts, Quotes, Orders, Invoices, AMC, Tickets).
- `POST /customers` – Create customer with GSTIN, PAN, billing/shipping address, contacts.
- `POST /customers/:id/contacts` – Add contact person.

---

## 4. Sales Quotations (`/quotations`)
- `GET /quotations` – List quotations with status, value, customer.
- `GET /quotations/:id` – Quotation details with line items and GST breakdown.
- `GET /quotations/:id/pdf` – Stream professional PDF commercial quotation document.
- `POST /quotations` – Create quotation with items: `[{ product_id, description, quantity, unit_price, gst_rate, discount_pct }]`.
- `PATCH /quotations/:id/status` – Update status (`Approved`, `Sent`, `Rejected`).
- `POST /quotations/:id/convert-to-order` – Converts approved quote into Sales Order.

---

## 5. Sales Orders (`/orders`)
- `GET /orders` – List sales orders with customer, promised date, status.
- `GET /orders/:id` – Order details, line items, order events timeline, comments.
- `POST /orders` – Direct sales order registration.
- `PATCH /orders/:id/status` – Advance order lifecycle (`Engineering`, `Quality Check`, `Ready to Dispatch`, `Delivered`).
- `POST /orders/:id/comments` – Add internal or customer-visible comment.

---

## 6. Inventory & Multi-Warehouse Stock Ledger (`/inventory`)
- `GET /inventory/products` – Catalogue listing with stock, SKU, price, HSN.
- `GET /inventory/warehouses` – Multi-warehouse depot listing.
- `GET /inventory/valuation` – Real-time inventory valuation and low-stock count.
- `GET /inventory/ledger` – Permanent transaction audit log of all stock movements.
- `POST /inventory/movements` – Post stock movement with database row locking (`IN_PURCHASE`, `OUT_DISPATCH`, `STOCK_ADJUSTMENT`).
- `POST /inventory/transfer` – Atomically transfer stock between warehouses.

---

## 7. Procurement (`/procurement`)
- `GET /procurement/suppliers` – List registered vendors and GST details.
- `POST /procurement/suppliers` – Register supplier.
- `GET /procurement/orders` – List purchase orders.
- `GET /procurement/orders/:id/pdf` – Generate professional PO PDF.
- `POST /procurement/orders` – Create PO with line items and terms.
- `POST /procurement/grn` – Create Goods Receipt Note. Accepted quantities automatically update inventory stock ledger!

---

## 8. Engineering Projects (`/engineering`)
- `GET /engineering` – List projects with progress percentage and manager.
- `GET /engineering/:id` – Project details, BOM items, milestones, tasks, drawings.
- `POST /engineering` – Create project mapped to customer and sales order.
- `POST /engineering/:id/bom` – Create multi-level Bill of Materials.
- `POST /engineering/:id/tasks` – Add engineering project task with priority and due date.
- `POST /engineering/:id/inspections` – Record QA testing checklist.

---

## 9. Fulfilment & Delivery (`/fulfilment`)
- `GET /fulfilment/challans` – List delivery challans with transporter details.
- `GET /fulfilment/challans/:id/pdf` – Generate professional Delivery Challan PDF.
- `POST /fulfilment/challans` – Generate challan, deduct warehouse inventory stock, and update order status.
- `POST /fulfilment/challans/:id/pod` – Record customer Proof of Delivery (POD) acknowledgement.

---

## 10. Finance & Invoicing (`/finance`)
- `GET /finance/invoices` – List GST tax invoices with amounts and balance due.
- `GET /finance/invoices/:id/pdf` – Generate professional Tax Invoice PDF.
- `POST /finance/invoices/from-order/:orderId` – Generate tax invoice from sales order with CGST/SGST/IGST breakdown.
- `POST /finance/payments` – Record payment entry (Full/Partial) and update balance.
- `GET /finance/ledger/:customerId` – Complete customer debit/credit financial ledger.

---

## 11. After-Sales Service, Warranty & AMC (`/service`)
- `GET /service/tickets` – List breakdown tickets with SLA due timestamps.
- `POST /service/tickets` – Register complaint with priority (`Critical`, `High`, `Medium`).
- `POST /service/tickets/:id/visits` – Record service engineer field visit and resolve ticket.
- `GET /service/amc` – List annual maintenance contracts.
- `POST /service/amc` – Create AMC contract.

---

## 12. HR & Employee Directory (`/hr`)
- `GET /hr/employees` – List employees with departments and managers.
- `POST /hr/attendance/check-in` – Biometric/digital attendance check-in.
- `POST /hr/attendance/check-out` – Check-out today.
- `GET /hr/leaves` – List leave requests.
- `POST /hr/leaves` – Apply for leave.
- `PATCH /hr/leaves/:id` – Approve or reject leave.

---

## 13. Customer Self-Service Portal (`/portal`)
- `GET /portal/profile` – Current customer profile.
- `GET /portal/quotations` – Customer quotations.
- `POST /portal/quotations/:id/respond` – Accept or reject quotation with reason.
- `GET /portal/orders` – Customer sales orders and delivery tracking.
- `GET /portal/invoices` – Customer invoices with balance.
- `GET /portal/tickets` – Customer service complaints.
- `POST /portal/tickets` – Raise breakdown or service complaint.

---

## 14. Industrial AI Copilot & Knowledge Base (`/ai`)
- `POST /ai/assistant` – AI Assistant query with `{ mode: "Technical" | "BI" | "Sales" | "DocSearch", message: "..." }`. Returns grounded response with document citations.
- `GET /ai/documents` – List approved technical manuals in knowledge base.
- `POST /ai/documents` – Upload and index new technical manual into RAG vector chunks.
