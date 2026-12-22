---
name: wholesale-cartons
description: Use when changing shoe carton composition, cart quantities, inventory or checkout pricing in Iran Steps.
---
Each SKU belongs to one color. Verify 10 or 12 pairs, at least two distinct sizes and whole carton stock using src/lib/cartons.ts. Quantity counts cartons. Current pricing multiplies price per pair by pairs per carton and carton count. Existing size records with an empty mix cannot be purchased.
Follow the actual write path from the form through the API and Prisma transaction. Keep order line prices and composition stable after product edits. Use npm run test:cartons for mix validation. For checkout changes, also verify stock and the order total in disposable PostgreSQL. Two 12-pair cartons at 500,000 toman per pair total 12,000,000 toman and consume two cartons.
