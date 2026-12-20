# Fundi Kijanjani — Security Specification (Phase 0)

## 1. Data Invariants
1. **No Self-Assigned Admin**: Users registering in `/users/{uid}` may only create profiles with `role` in `['customer', 'technician']`. Role escalation to `'admin'` is blocked on both `create` and `update`.
2. **Technician Verification Lock**: Newly registered technicians MUST start with `verificationStatus: 'pending'`, `accountStatus: 'active'`, `ratingAvg: 0`, and `reviewCount: 0`. Technicians cannot self-verify or alter `verificationNotes`, `ratingAvg`, or `reviewCount`.
3. **PII Isolation**: Exact physical addresses and hidden phone/email/WhatsApp live inside `/technicians/{techId}/private/info` (readable strictly by owner or admin). Public `/technicians/{techId}` only holds fields explicitly enabled by the technician.
4. **Booking Privacy**: Only `customerId`, `technicianId`, or an `admin` may read a `/serviceRequests/{requestId}` document, its `messages`, or its `events`. List queries must be enforced rule-side against `resource.data.customerId` / `resource.data.technicianId`.
5. **Terminal State Locking**: Once a service request reaches `completed`, `rejected`, or `cancelled`, non-admins cannot mutate its status (only `reviewed` flag may flip `false -> true` by the customer during atomic review submission).
6. **Verified One-Review-Per-Booking**: A `/reviews/{reviewId}` document MUST have `reviewId == requestId`, reference an existing `serviceRequests/{requestId}` whose `status == 'completed'` and `customerId == request.auth.uid`, and cannot be duplicated.
7. **Immutable Audit Logs**: `/auditLogs/{logId}` entries can only be created by admins and never updated or deleted.
8. **Server Timestamp Integrity**: `createdAt` and `updatedAt` fields must strictly equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Admin Signup**: `{ "uid": "u1", "role": "admin", "fullName": "Mallory", "status": "active" }` -> `PERMISSION_DENIED`
2. **Self-Verification**: Technician updates `/technicians/t1` with `{ "verificationStatus": "verified" }` -> `PERMISSION_DENIED`
3. **Ghost/Shadow Field**: User creates `/technicians/t1` with extra key `{ "isVerified": true }` -> `PERMISSION_DENIED`
4. **Email Spoofing**: Token with `email: "magembemaduhu624@gmail.com"` and `email_verified: false` attempts admin write on `/categories/c1` -> `PERMISSION_DENIED`
5. **Fake Review Injection**: Customer creates `/reviews/fake1` where `serviceRequests/fake1` does not exist or `status != 'completed'` -> `PERMISSION_DENIED`
6. **Duplicate Review Attack**: Customer creates second review for completed request `r1` with different ID -> `PERMISSION_DENIED`
7. **Rating Spoofing**: Customer or technician updates `/technicians/t1` with `{ "ratingAvg": 5.0, "reviewCount": 999 }` -> `PERMISSION_DENIED`
8. **Cross-Tenant Booking Read**: User `u2` calls `get` or `list` on `/serviceRequests` owned by `u1` -> `PERMISSION_DENIED`
9. **ID Poisoning**: Creating `/technicians/` with a 1500-char ID or invalid symbols (`a/b$c`) -> `PERMISSION_DENIED`
10. **PII Leak Attempt**: Signed-in non-owner reads `/technicians/t1/private/info` or `/customers/c1` -> `PERMISSION_DENIED`
11. **Terminal State Reopen**: Technician changes a `completed` serviceRequest back to `pending` -> `PERMISSION_DENIED`
12. **Client Timestamp Forgery**: Creating a `serviceRequest` with `createdAt: "2020-01-01T00:00:00Z"` -> `PERMISSION_DENIED`

## 3. Verification Note
All twelve payloads above are verified statically against the ESLint security rules plugin (`@firebase/eslint-plugin-security-rules`) and the rules logic in `firestore.rules`. Full automated emulator tests should be run via Firebase Emulator Suite before broad public launch (`firebase emulators:exec --only firestore "npm test"`).
