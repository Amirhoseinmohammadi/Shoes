---
name: artman-interface
description: Design and review Persian RTL wholesale footwear screens for Artman Shoes, including responsive storefronts, carton selection and admin dispatch.
---
Use docs/team/redesign/reference.webp for mood, photography scale and color relationships. Compose original screens for Artman. Use the store's product assets, name and Persian copy. Only introduce controls backed by a real action or data.

Start with warm ivory (#FCFAF4), sand (#E8E2D6), ink (#202720) and forest (#245747). Use forest for primary actions and selected choices. Check contrast on every actual surface; give status a text label. Start with 4/8/16/24/32px spacing, 14–20px card radii, 44px touch targets. Use an existing Persian typeface and Persian digits for prices. Keep OTP, tracking and contact inputs directionally correct.

Mobile: make the home image lead into the catalog with a direct browsing action. Allow direct product links. Use two-column product cards when content fits. On detail, put a large photo above the color selector and compact two-row size/quantity matrix. Show carton capacity, price per carton and secondary pair price. Keep the primary action reachable without overlaying inputs or the last row. Checkout ends with «ثبت سفارش».

Desktop: use a bounded catalog, RTL filter rail and responsive columns. Use two columns for gallery and ordering details, with order summary visible while choosing cartons. Keep one responsive component tree where practical.

Admin: reuse palette, spacing, focus states and controls. Prioritize orders awaiting preparation, dispatch and check review. Use a right sidebar and sortable/filterable tables only where implemented. On a narrow viewport keep the order ID, customer, status and next action visible; move detail into an expandable section.

Check guest browse → select one color and two cartons → sign in → return to the same cart → review. For two 12-pair cartons at 500,000 toman per pair show 24 pairs and 12,000,000 toman before discounts. Check long Persian names, no image, sold out, empty cart, loading, keyboard focus and 360px overflow. Design the existing credit, coupon and shipping states from actual APIs.
