# NavaPay Security Specification (Phase 0)

## 1. Data Invariants
1. **Strict Owner Isolation (PII)**: Every document lives inside `/users/{userId}` or a direct subcollection. Only the authenticated, email-verified user whose `request.auth.uid == userId` can read or write their records.
2. **Identity Integrity**: Incoming `data.userId` must strictly equal both `{userId}` path parameter and `request.auth.uid`, and is immutable on update.
3. **Path Variable Hardening**: Every single-document target (`get`, `create`, `update`, `delete`) validates `isValidId(id)` matching `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
4. **Immutable Financial Ledger**: `/users/{userId}/transactions/{txId}` receipts are create-only (`update` and `delete` denied). Once written with `status == 'completed'`, no field can ever be modified.
5. **Master Gate**: Every subcollection write (`bankAccounts`, `contacts`, `billers`, `transactions`, `reminders`) requires the parent `/users/{userId}` document to exist.
6. **Temporal Integrity**: `createdAt` must equal `request.time` on creation and never change on update. `updatedAt` must equal `request.time` on creation and update.
7. **Volumetric Boundaries**: All strings enforce exact min/max length bounds from `firebase-blueprint.json`; amounts must be finite numbers within sensible caps.
8. **Zero Shadow Fields**: `keys().hasAll(...)` and `keys().hasOnly(...)` on create, and action-based `affectedKeys().hasOnly(...)` on update.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Cross-User Profile Read**: User B executes `get(/users/userA)` -> DENIED.
2. **Spoofed Owner Create**: User A writes `/users/userA/contacts/c1` with `{ userId: "userB" }` -> DENIED.
3. **Shadow Field Injection**: User A creates `/users/userA` adding `{ isAdmin: true }` -> DENIED.
4. **Unverified Email Write**: User A with `email_verified: false` writes `/users/userA/bankAccounts/b1` -> DENIED.
5. **Ledger Tampering**: User A updates `/users/userA/transactions/t1` to change `amount: 1` -> DENIED.
6. **Ledger Deletion**: User A deletes `/users/userA/transactions/t1` -> DENIED.
7. **ID Poisoning**: User A writes `/users/userA/contacts/` with a 200-char or slash-containing ID -> DENIED.
8. **Client-Spoofed Timestamp**: User A creates a transaction with `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()` -> DENIED.
9. **Negative Balance Poisoning**: User A updates `walletBalance: -5000` -> DENIED.
10. **Invalid IFSC Format**: User A creates a bank account with `ifsc: "BAD"` -> DENIED.
11. **Unbounded List Query**: User B lists `/users/userA/transactions` -> DENIED.
12. **Reminder Orphan**: User A creates a reminder pointing to a non-existent `billerId` -> DENIED.
