# Security Specification & TDD Blueprint — Industria Delili S.A.

## 1. Data Invariants
1. **Zero Unauthorized Public Access**: All reads and writes are denied by default (`match /{document=**}`). No unauthenticated or non-allowlisted user can read or write any business collection (`facturas`, `clientes`, `productos`, `proveedores`, `produccion`, `authorizedUsers`).
2. **Verified Email Identity**: Every operation requires `request.auth != null` AND `request.auth.token.email_verified == true`.
3. **Role-Based Staff Allowlist**: Only the bootstrapped administrator (`eabrego88@gmail.com`) or users explicitly listed in `/authorizedUsers/{userId}` with `activo == true` may access operational collections.
4. **Privilege Escalation Prevention**: Only `isAdmin()` can create, list, modify roles/active status, or delete `/authorizedUsers` records. Staff users cannot self-promote or activate themselves.
5. **Immutable Commercial Invoices**: Once issued, `/facturas/{invoiceId}` line items (`/items/{itemId}`), customer identity, and financial totals cannot be tampered with; only operational tracking fields (`emitida`, `estado`, `fechaPago`) may transition, with terminal state locking on `'Pagada'` for non-admins.
6. **Atomic Invoice Creation**: Line items under `/facturas/{invoiceId}/items/{itemId}` require either an existing parent invoice or `existsAfter()` atomic batch creation of `/facturas/{invoiceId}`.
7. **Temporal & Authorship Integrity**: All `createdAt` and `updatedAt` timestamps must equal `request.time`; `createdBy` must equal `request.auth.uid` on creation and remain immutable on update.
8. **Strict Path & Payload Boundaries**: Document IDs must match `^[a-zA-Z0-9_-]+$` (`<= 128` chars), and every string/number field enforces type and length constraints with `keys().hasAll(...) && keys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read/Write**: Unauthenticated user attempts `get` or `list` on `/facturas` or `/clientes` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoofing**: Attacker signs in with `email_verified: false` claiming `eabrego88@gmail.com` -> `PERMISSION_DENIED`.
3. **Non-Allowlisted Google User**: Random internet user signs in with verified Gmail (`random@gmail.com`) not in `/authorizedUsers` -> `PERMISSION_DENIED`.
4. **Deactivated Staff Member**: Ex-employee with `activo: false` in `/authorizedUsers` attempts to read `/facturas` -> `PERMISSION_DENIED`.
5. **Self-Registration / Role Escalation**: Non-admin user attempts to `create` `/authorizedUsers/random_gmail_com` with `role: "admin"` -> `PERMISSION_DENIED`.
6. **Shadow / Ghost Field Injection**: Staff creates a product with an extra ghost field `{ ..., isVerified: true }` -> `PERMISSION_DENIED`.
7. **Identity Spoofing on Create**: Staff creates an invoice setting `createdBy: "someone-elses-uid"` -> `PERMISSION_DENIED`.
8. **Client Timestamp Forgery**: Staff creates a client setting `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
9. **Path ID Poisoning**: Attacker attempts to write `/productos/../../evil$id` or a 500-char ID -> `PERMISSION_DENIED`.
10. **Invoice Amount Tampering (Update-Gap)**: Staff attempts to update `total` or `cliente` on an existing `/facturas/inv_2075` -> `PERMISSION_DENIED`.
11. **Terminal State Bypass**: Non-admin attempts to revert an already `'Pagada'` invoice back to `'Pendiente'` -> `PERMISSION_DENIED`.
12. **Orphaned Invoice Line Item**: Staff attempts to write `/facturas/nonexistent_999/items/item_0` without an existing or atomic parent invoice -> `PERMISSION_DENIED`.
