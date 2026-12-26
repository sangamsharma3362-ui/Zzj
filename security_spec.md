# Security Specification — CreatorHaat

## 1. Data Invariants
1. **Channel Price Integrity**: Every order created in `/orders/{orderId}` MUST reference an existing, `available` document in `/channels/{channelId}`, and `amountInr` and `channelName` MUST match the authoritative channel document via `get()`.
2. **Atomic Order + Admin Alert Sync**: Creating `/orders/{orderId}` MUST atomically create `/admin_alerts/{orderId}` in the same Firestore batch (`existsAfter()`), with identical `buyerName`, `contact`, `channelName`, `amountInr`, and `utrNumber`.
3. **Strict PII Isolation**: `/orders` and `/admin_alerts` contain buyer phone/WhatsApp/Telegram contacts and 12-digit UTR numbers. Public visitors may NEVER `get` or `list` `/orders` or `/admin_alerts`; only verified admins (`isAdmin()`) may read, list, update, or delete them.
4. **Admin Authorization**: Admin access requires Google Sign-In with `request.auth.token.email_verified == true` AND either the bootstrapped owner email (`sangamsharma3362@gmail.com`) or existence in `/admins/{uid}`. Client users can never write to `/admins`.
5. **Initial Order Status Lock**: Public order submissions MUST set `status == 'UTR Submitted - Pending Verification'`, `payeeUpiId == '9416087331@thecardco'`, `adminNotes == ''`, and `createdAt == request.time`.
6. **Immutable Fields**: `createdAt`, `channelId`, `amountInr`, `utrNumber`, `buyerName`, and `ownerUid` cannot be forged or overwritten outside allowed update branches.
7. **Strict Path & String Bounds**: All document IDs match `^[a-zA-Z0-9_-]+$` and `<= 128` chars; every string field enforces explicit min/max lengths.

## 2. The "Dirty Dozen" Attack Payloads
1. **Price Tampering**: Create `/orders/ord1` with `amountInr: 1` when channel `priceInr` is `4500` -> DENIED.
2. **Orphaned Order**: Create `/orders/ord2` with non-existent `channelId: 'fake_ch'` -> DENIED.
3. **Silent Order (Skipped Alert)**: Create `/orders/ord3` without matching `/admin_alerts/ord3` in batch -> DENIED.
4. **Forged UTR Format**: Create `/orders/ord4` with `utrNumber: 'ABC123'` instead of 12 digits -> DENIED.
5. **Wrong Initial Status**: Create `/orders/ord5` with `status: 'Verified'` -> DENIED.
6. **Wrong Payee UPI**: Create `/orders/ord6` with `payeeUpiId: 'attacker@upi'` -> DENIED.
7. **PII Scraping**: Unauthenticated or non-admin `list` on `/orders` or `/admin_alerts` -> DENIED.
8. **Shadow Field Injection**: Create `/orders/ord7` with extra key `isAdminApproved: true` -> DENIED.
9. **Email Spoofing**: Admin request with `email: 'sangamsharma3362@gmail.com'` and `email_verified: false` -> DENIED.
10. **Self-Privilege Escalation**: Signed-in non-admin writes `/admins/{uid}` -> DENIED.
11. **Fake Client Timestamp**: Create `/orders/ord8` with backdated `createdAt` -> DENIED.
12. **Oversized Document / ID Poisoning**: Write `/channels/<200-char-id>` or `shortDescription` > 240 chars -> DENIED.
