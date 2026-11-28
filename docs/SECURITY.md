# Trivector 360 Security Policy & Architecture

## Security Controls

### 1. Authentication & Session Management
- **Password Security**: Passwords hashed using `bcryptjs` with salt rounds = 12.
- **JWT Authentication**: High-entropy HMAC SHA-256 tokens signed with `JWT_SECRET`. Tokens expire in 12 hours.
- **Rate Limiting**: Critical endpoints like `/api/auth/login` enforce IP-based rate limits (max 30 attempts per 15 minutes) to protect against brute-force attacks.

### 2. Authorization & RBAC
- **Centralized Role-Based Access Control**: 15 distinct enterprise roles enforced strictly inside backend route middleware (`authenticate`, `authorize`, `requirePermission`).
- **Customer Data Isolation**: Users with role `Customer` are locked to their associated `customer_id`. The backend rejects queries that attempt to access or modify records of other accounts.
- **Defense in Depth**: UI buttons are conditionally displayed, but backend endpoints independently re-validate every permission before data operations.

### 3. Database & SQL Injection Protection
- **Parameterized Queries**: All database queries use parameterized placeholders (`$1, $2, ...`) through `pg.Pool`. Raw dynamic string concatenation for user input is strictly prohibited.
- **Transaction Safety**: Financial updates and inventory movements use `BEGIN ... COMMIT / ROLLBACK` transactions with row-level locks (`SELECT ... FOR UPDATE`) to prevent race conditions.

### 4. Network & Secrets Management
- **No Secrets in Code**: All configuration is injected via environment variables. `.env` is explicitly ignored by version control.
- **Network Segmentation**: In production Docker Compose, database containers and ChromaDB reside on an internal network (`backend-internal`) and do not bind to public host ports.
- **Security Headers**: Standard HTTP security headers (`Helmet`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`) are enabled across API and web servers.
