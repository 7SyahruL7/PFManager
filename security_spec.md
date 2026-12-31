# Security Specification — Personal Financial Manager (Firestore)

## Phase 0: Trust Boundaries & Invariants

1. **Identity & Verification**: Every operation requires a verified Google Auth account (`request.auth != null && request.auth.token.email_verified == true`). Unauthenticated access is denied everywhere.
2. **PII Isolation**: `/users/{userId}/private/info` holds user email and active `workspaceId`. Only `request.auth.uid == userId` may read or write it.
3. **Zero Enumeration on Workspaces & Join Codes**:
   - `allow list: if false;` on `/workspaces` and `/joinCodes`.
   - `/joinCodes/{code}` allows `get` only when a verified user already knows the exact secret code (`6–20` chars `[A-Z0-9_-]`).
4. **Master Gate via Membership**: All financial subcollections (`accounts`, `contacts`, `transactions`, `wishlist`, `userWishlist`, `templates`, `autoDebits`, `quickNotes`) check `exists(/databases/$(database)/documents/workspaces/$(workspaceId)/members/$(request.auth.uid))`.
5. **Secret Join Code Enforcement on Join**:
   - Joining as `role == 'member'` requires `incoming().joinCode` to match the workspace's stored `joinCode`.
   - Creating as `role == 'owner'` requires the workspace created in the same atomic batch (`getAfter`) to have `ownerUid == request.auth.uid` and matching `joinCode`.
6. **Privilege Escalation & Immutability**:
   - `ownerUid`, `createdAt` on `Workspace` are immutable. Only the owner may rotate `joinCode` or delete the workspace/joinCode/other members.
   - `uid`, `role`, `joinCode`, `joinedAt` on `WorkspaceMember` are immutable.
   - `id` on all subcollection entities (`accounts`, `contacts`, `transactions`, etc.) is immutable.
7. **Strict Schema & Bounds**:
   - Every `create` validates `hasAll` + `hasOnly`, types, enums, string lengths, list sizes, and server timestamp equality (`request.time`).
   - Every `update` validates `affectedKeys().hasOnly(...)`, schema invariants, and server timestamp equality (`request.time`).

## Dirty Dozen Adversarial Test Payloads

1. Unauthenticated read of `/workspaces/ws1/transactions/1` → DENIED.
2. Authenticated non-member listing `/workspaces/ws1/accounts` → DENIED.
3. User A reading User B's `/users/userB/private/info` → DENIED.
4. Listing `/joinCodes` to brute-force workspace codes → DENIED.
5. Joining `/workspaces/ws1/members/attacker` with wrong `joinCode` → DENIED.
6. Joining `/workspaces/ws1/members/attacker` claiming `role: 'owner'` on existing workspace → DENIED.
7. Member trying to change `ownerUid` or rotate `joinCode` on `/workspaces/ws1` → DENIED.
8. Member injecting extra unknown field `isAdmin: true` on `accounts` or `transactions` → DENIED.
9. Member forging past/future `updatedAt` timestamp instead of `serverTimestamp()` → DENIED.
10. Member changing `role` from `'member'` to `'owner'` via `update` on own member doc → DENIED.
11. Oversized `ket` (1000+ chars) or `rows` array (>100 items) on `transactions` → DENIED.
12. Deleting a `joinCode` owned by another user → DENIED.
