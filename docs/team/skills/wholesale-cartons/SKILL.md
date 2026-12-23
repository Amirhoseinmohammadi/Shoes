---
name: wholesale-cartons
description: Use when changing shoe carton composition, cart quantities, inventory or checkout pricing in Iran Steps.
---
Each shoe model can have multiple colors; each SKU belongs to one color only. Verify 10 or 12 pairs, at least two distinct sizes (never single-pair or multi-color cartons) and whole carton stock per color using src/lib/cartons.ts. Images, stock, pricing, and carton mix are managed per color and packaging. Ordering multiple colors of the same model simultaneously is allowed, with stock calculated and deducted independently per color. Quantity counts cartons. Current pricing multiplies price per pair by pairs per carton and carton count. Existing size records with an empty mix cannot be purchased.
Follow the actual write path from the form through the API and Prisma transaction. Keep order line prices and composition stable after product edits. Use npm run test:cartons for mix validation. For checkout changes, also verify stock and the order total in disposable PostgreSQL. Two 12-pair cartons at 500,000 toman per pair total 12,000,000 toman and consume two cartons.
