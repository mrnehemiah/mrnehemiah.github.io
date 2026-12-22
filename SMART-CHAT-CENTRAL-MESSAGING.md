# Smart Chat Central Messaging — Marketplace contract

Marketplace owns buyer activity and remains authoritative for products, cart, checkout, orders, payment state, returns and buyer tracking. Smart Chat is an additional customer-facing delivery channel.

## Events
- Order created/updated/cancelled and return/refund lifecycle.
- Payment status changes confirmed by trusted server-side payment processing.
- Delivery assignment, dispatch, tracking milestones and delivery completion.
- Buyer support replies and important Marketplace service announcements.

## Rules
- Emit only after the underlying authoritative transaction commits.
- Use buyer_id/recipient identity from the trusted server-side record, never a browser-supplied recipient.
- Do not send card details, payment secrets, full delivery address, seller private data or driver private data.
- Keep existing Marketplace notifications, push delivery and preferences working during migration.
- Use stable event IDs, deduplication, retryable server-side delivery and safe internal deep links.
- Smart Chat delivery is additive; never block checkout/order/payment if Smart Chat is unavailable.

## Acceptance
A linked buyer sees their own Marketplace updates in Smart Chat, duplicates are suppressed, and existing notification delivery remains intact.
