# Security Specification — Atik Traders (আতিক ট্রেডার্স)

## 1. Data Invariants
1. **Default Deny**: No Firestore path is accessible unless explicitly matched and permitted.
2. **RBAC Authority**: `tayebkjl@gmail.com` (verified email) is the bootstrapped Super Admin. Additional `admin`, `editor`, and `moderator` roles are stored in `users_roles/{emailLower}` with `active == true` and require `request.auth.token.email_verified == true`.
3. **Catalog Integrity**: `products/{productId}` is public-read. Only verified `admin` or `editor` can create/update products; only `admin` can delete products. Price must be `> 0 && <= 500000`; stock must be `>= 0 && <= 100000`.
4. **PII Isolation on Orders**: `orders/{orderId}` contains customer PII (`customerName`, `phone`, `address`). Public guests may ONLY `create` orders with initial `status == 'Pending'` and server timestamps (`request.time`), paired atomically (`existsAfter`) with a non-PII `order_tracking/{orderCode}` document. Public `get`/`list` on `orders` is strictly forbidden.
5. **Non-PII Tracking**: `order_tracking/{orderCode}` allows single-doc `get` by exact code (no `list` enumeration). Only verified staff can update status.
6. **Role Self-Escalation Guard**: Non-admin users cannot create, modify, or promote records in `users_roles`. Super Admin record cannot be deleted by other admins.
7. **Server Timestamps & Strict Keys**: Every write enforces `data.keys().hasAll(...) && data.keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, and `== request.time` on `createdAt`/`updatedAt`.

## 2. Dirty Dozen Attack Payloads (Must Return PERMISSION_DENIED)
1. **Unverified Admin Spoof**: Sign-in with `email == "tayebkjl@gmail.com"` and `email_verified == false` attempting `list /orders`.
2. **Public Order PII Scrape**: Unauthenticated `list /orders` or `get /orders/AT-2026-1001`.
3. **Order Status Shortcut on Create**: Guest creates `/orders/AT-2026-9999` with `status: "Delivered"`.
4. **Shadow Field Injection on Order**: Guest creates order with extra ghost field `isPaid: true` or `discount: 5000`.
5. **Orphan Order Without Tracking Sync**: Guest creates `/orders/AT-2026-8888` without atomically creating `/order_tracking/AT-2026-8888`.
6. **Timestamp Forgery on Order Create**: Guest sets `createdAt` to a client timestamp instead of `request.time`.
7. **Negative Price / Poisoning on Product**: Editor creates product with `price: -100` or `nameBn` > 140 chars.
8. **Moderator Deleting Product**: Verified moderator attempts `delete /products/p1`.
9. **Editor Self-Promoting to Admin**: Verified editor attempts `update /users_roles/editor@example.com` setting `role: "admin"`.
10. **Moderator Updating Store WhatsApp**: Verified moderator attempts `update /settings/storeInfo` changing `whatsappNumber`.
11. **Tracking Enumeration Attack**: Unauthenticated `list /order_tracking` to scrape all order codes.
12. **Super Admin Deletion Attack**: Secondary admin attempts `delete /users_roles/tayebkjl@gmail.com`.
