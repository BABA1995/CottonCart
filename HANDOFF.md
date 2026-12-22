# CottonCart V0.13 handoff

The Ionic Angular project is in CottonCart. V0.6 through V0.13 are local only. Keep billing off. Do not deploy or change cottoncart-dev or production, push to GitHub, or build a new APK without a request. The online rules and signed APK are still V0.5. The Git checkout includes uncommitted work from multiple phases.

Use the local development server at http://localhost:4200 with demo-cottoncart Auth on 9099 and Firestore on 8080. If stopped, run Start-CottonCart.cmd from the adjacent outputs folder. Emulator data can reset. Use fictional records only. Keep My World Matterres private and untouched. QA Cotton Works 404, QA Buyer and order OWAWJ7 were used for testing.

## Admin access

1. Open http://localhost:4200/admin and select Request admin code.
2. Run CottonCart-Admin-Code.cmd in outputs or node local-admin.mjs from the project folder. Enter the six digits on the admin page.
3. Sign out when finished. This local reviewer has a separate in-memory session and an eight-hour emulator grant. Anyone with local emulator access can use the helper. Never deploy this login or use real verification documents or banking information.

## Features

Custom orders support revisions, expiry, 30% advance, 70% balance, manual verification, cancellation, simulated refunds, activity and downloads. V0.7 adds shop approval, rejection and resubmission, suspension, deactivation, customer pause and restore, product blocking, simulated payment ID review, orders, leads, support cases and admin activity. Order and payment records are read-only to admins. Account deletion requests are flagged for manual follow-up.

## Verification

Browser-tested reviewer sign-in, QA shop rejection, correction and publication, test payment ID rejection and verification, account pause and restoration, order and lead lookup and complaint resolution visible to the buyer. Product blocking, unblocking, shop suspension and listing privacy were checked with emulator rules. A browser reset interrupted the final product check. No physical-device or cloud tests for V0.7.

For tests use node --test security.test.mjs against local emulators. Run admin.test.mjs with a separate Firestore emulator bound to 127.0.0.1 port 8187 using project demo-admin and firestore.rules. All 21 checks passed together. Local angular compilation passed.

V0.8 adds a local inbox from the customer and shop dashboard bells and Messages on orders. Alerts use custom order history or the original and latest standard order state. Both parties see an alert for early custom cancellations where the actor is unknown. Existing incoming events start unread. Mark as read saves the latest incoming timestamp per order under users/{uid}/inboxReads. Only participants can exchange immutable orderMessages. Customers can open an order-linked WhatsApp draft via the existing lead tracker. No automatic sends or background push.

Run node --test notifications.test.mjs with a separate Firestore emulator at 127.0.0.1 port 8188 using project demo-alerts and firestore.rules. All three targeted tests and Angular compilation passed. No browser or mobile walkthrough for V0.8.

 V0.9 adds one verified public review per delivered order and one reply by the owning shop. Use My Orders and Incoming Orders. Each reviews/{orderId} document omits names, customer IDs and payment details. Public comments and replies are user-entered. Home and shop details derive scores from visible reviews. Overall stars determine the headline average. Quality, delivery and service have separate averages. Review and reply events appear in the order inbox. Admin Reviews can hide or restore the entire conversation. Reasons stay in the admin activity log. Standard orders now also have Order support and the existing complaint resolution workflow.

Run node --test reviews.test.mjs with a separate Firestore emulator at 127.0.0.1 port 8189 using demo-reviews and firestore.rules. All six checks and Angular compilation passed. The local demo-cottoncart public reviews query succeeded. No browser or mobile walkthrough. The pilot shares a listener for all visible reviews. Revisit pagination and aggregation before scaling.

V0.10 adds local Shop performance on the shop dashboard and Business analytics in the admin overview. Admin can compare shops or select a shop. The shop summary now counts all orders while Recent Orders shows five. Reports derive figures from existing reads without new collections, permissions or paid services. Shops load their own lead and visit queries when the panel opens. Admin uses existing dashboard records.

Filters cover the last 7, 30 (default) or 90 Indian calendar days including today, or all time. Each record is filtered by creation date and evaluated at its current status. Conversion counts new customer-shop leads with a linked delivered order once per lead. Marketing sources use original lead attribution. Offline purchases are customer-reported and may overlap. Quote acceptance counts distinct quoted orders ever accepted. Net simulated receipts use confirmed advances plus balances less acknowledged refunds on orders created in the period. Delivered value counts fully paid custom deliveries only. Standard orders do not have a recorded price. Only visible ratings count.

All six targeted tests passed with node --test performance.test.mjs and Angular compilation passed. No browser walkthrough, cloud changes or APK build.

V0.11 is local only. The customer home page uses available Bengaluru and Bangalore listings for area shortcuts and accepts a referral code. Signed-in customers can open Refer a friend on an active shop. Active shop owners can use Promote your shop for tagged campaigns. English and Kannada drafts, copyable links and downloadable QR codes use the current origin. Localhost links work only on the serving device. No WhatsApp messages are sent automatically. No payments or incentive credits.

Each public invites record contains only the shop ID. Private referrers records identify issuers. A campaign or referral can replace an ordinary browsing source before a lead is created. The first marketing source in the tab is kept for that shop. Existing lead sources remain unchanged. Self-referrals and invalid referral codes cannot earn lead attribution. Marketing views are unverified. Shop and admin analytics count delivered referral leads once each.

Run node --test marketing.test.mjs performance.test.mjs with demo-referrals on a separate Firestore emulator at 127.0.0.1 port 8191 using firestore.rules. All 12 checks and Angular compilation passed. No browser walkthrough or external sends.

V0.12 adds light and dark modes with a sun or moon toggle on role selection, customer home, shop dashboard and admin. The initial mode follows the device. Local storage remembers the selection. Shared styling adds soft shadows, interaction feedback, keyboard focus and reduced motion support. Hover titles label icon actions. Customer home retains unchanged shop catalog listeners, batches product updates per frame, debounces search by 160 ms and tracks cards by ID. Shop and product lists lazy-load thumbnails.

Run node --test appearance.test.mjs. All four focused tests and Angular compilation passed. An 18-shop simulation with 100 reordered updates needed only the original 18 subscriptions. Customer home was visually checked in the local browser in both modes including dark reload persistence and a 360px layout check. No physical-device profiling or full app visual regression test.

V0.13 local security and integration audit. Run node integration-local.mjs from CottonCart with the Auth emulator already running on 9099, Java and the local Firestore jar available. The runner starts disposable Firestore on 8193 and reuses Auth for throwaway accounts. All 46 Node checks passed, including parent suites. Local rules now restrict photo payloads and validate shop map fields and stock. Public map text is escaped. Reviewer helper writes approval status consistently. This does not certify the production rules, endpoints, Android builds or third-party integrations.

Four new shops, two customers, 52 original WebP illustrations and 48 priced items in nine categories are available in the local emulator. Recreate missing demo shops after reset using outputs/Load-CottonCart-Demo.cmd or node seed-pilot.mjs. This skips existing shops. Keep demo-assets and pilot-data.mjs with the project. The single user test workbook in outputs/CottonCart-V0.13-Integration-Guide.pdf lists local numbers and 49 manual cases. It is separate from the automated results. No real messages, payments or billing.

For lower usage, request a focused change, targeted tests, a short summary and an update to this file. Reserve full computer-use walkthroughs for integration milestones.
