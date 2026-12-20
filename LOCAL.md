# CottonCart V0.3 local demo

Keep the launchers in outputs alongside the CottonCart and work folders. If the app is already running, open http://127.0.0.1:4200 directly. Otherwise run Start-CottonCart.cmd and wait for compilation. Never enter genuine customer information, passwords or payment details.

## Test a shop and customer

1. Select Shop Owner. Enter a fictional 10-digit number, choose Get OTP and tap Verify OTP on the prefilled test code. Enter your name once. Complete the shop form with a fictional 10-digit phone, address and six-digit PIN. Add active products under Catalog. Keep contact details out of public names, photographs, descriptions and product fields.
2. Run Review-Shops.cmd while the emulators are running. Select the shop number, review the sample information and enter publish. Enter hide to withdraw it. This tool acts as a trusted operator on this computer only. Browser users cannot approve shops. Approval is simulated and does not verify real-world identity.
3. Open the shop profile after approval to download its QR code. The link uses 127.0.0.1 and works on this computer only. Editing the shop profile withdraws the listing until another review. A private payment ID can be tested using store@demo. Review it separately in Review-Shops.cmd. No actual payment processing or bank verification takes place.
4. In a private browser window choose Browse shops as a guest. Only approved public listings and active products are available. Location is optional. Public shop coordinates are rounded to a 0.02 degree grid. Select a shop and tap the contact prompt.
5. Enter a fictional 10-digit number and choose Get OTP. The six-digit emulator OTP appears directly in the editable field. Tap Verify OTP within five minutes. If automatic lookup fails, use Local-Test-Code.cmd or the local emulator terminal. The demo limits retries in the browser. No WhatsApp or SMS is sent.
6. New users enter their name once. Returning users are routed according to their saved role. Use different test numbers for customer and shop. Old email, Google and mobile/password accounts have not been deleted or linked. Those methods cannot open private data under the local rules. Deletion requests are recorded for manual review.
7. Test-CottonCart.cmd runs security tests and creates fictional records including a published Demo shop. Stop the launcher with Ctrl+C and restart to clear emulator data. Start with a new private window to avoid stale sessions.

## Discovery and lead tracking

- Search by shop, city, neighbourhood, PIN, product or fabric. Enter a public neighbourhood in Edit Shop, then approve the listing again. Use Set location for estimated distances using rounded shop coordinates. Product category, maximum price, stock and mattress-type filters can be combined. Cards preview up to three matching products. Open the shop to browse its catalog.
- Save shops and products or compare up to three shops. Saved and recently opened shops are local to this browser and are separate for guests and each signed-in account. Filter the home page to see them.
- In a customer session, open a shop and choose Show phone number. Repeated contact actions reuse one customer/shop enquiry. Use My enquiries to share or revoke your callback number, report an offline purchase or give feedback. Feedback including problem reports goes to the seller. There is no admin complaint queue yet. Calls and WhatsApp can disclose your number outside the app. Test with fictional data and avoid opening external communications.
- In the shop dashboard, open Customer leads & follow-ups. Search by enquiry ID, product or source. Update the stage and set follow-up dates. Due reminders appear inside the app. Customers see a follow-up reminder after 48 hours without another action on an open enquiry. No reminders are sent externally.
- The WhatsApp link prefills the product and reference. Clicks do not establish whether a call connected or a message was sent. Views are counted once per tab per shop or product and are not verified visitors. The first source in a session (including a QR or shared URL with utm_source) is stored on new leads. The display uses the latest product and most recent action time per channel. Customer and seller reports may overlap with delivered orders. The percentage is the share of active leads with at least one delivered order, not a sales total.
- Order submission writes the linked lead and pending order together. Existing orders are not backfilled. The current custom form is not a quotation. Quotation pricing and advances are scheduled for later releases. The local discovery implementation loads active catalogs for approved shops; review read volume before a live rollout.

## Developer setup

On a fresh checkout use Node 22.12+ on the 22.x line, Java 21 and Firebase CLI 14.27.0. Run `npm ci --legacy-peer-deps`, then `npm run emulators` and `npm start` in separate terminals. Use `node review-shop.mjs` for manual review, `npm run test:security` for rule checks and `npm run build:local` for a development build.

Use only the demo-cottoncart project and firebase.local.json. Auth uses 9099 and Firestore uses 8080 on loopback. The repository's .firebaserc and production configuration reference a live project. Do not deploy these local tools or use a production build for testing. Cloudinary is bypassed. Use JPEG, PNG or WebP under 150 KB. No Storage emulator runs. External maps, phone and WhatsApp links are separate from Firebase.

The local rules cover the current shop and order model. They do not implement quotations, the 30% advance or production admin controls. Existing production records have not been migrated. A live launch needs separate review and deployment.

## Online Android test build

Use `ng build --configuration online` for cottoncart-dev. The original local configuration uses demo-cottoncart and the emulators. Keep the dev-only rules in firestore.online.rules separate from firestore.rules. Never deploy the online test rules to production.

The online build uses preconfigured Firebase Indian test numbers starting with +91 98 (customer) and +91 89 (shop). Keep the fixed verification codes private and outside Git and APK assets. No SMS, WhatsApp OTP, Cloud Functions or Storage uploads are needed. This build publishes the test shop listing immediately. Use synthetic data only. Public listings include approximate locations. Do not use the call or WhatsApp buttons with fictional contacts because they open real external apps.

Install CottonCart Online separately from CottonCart Dev. Use the shop role first and create a shop and an active item. Sign out, then browse as a guest and sign in as the customer to test a lead. The online app requires internet and does not use adb reverse.

## V0.4 custom mattress quotes

This development build simulates direct payment to the shop. Never send money or enter real banking data. Standard orders retain their prior flow. A custom mattress or custom size requires a quote.

1. Use the existing Indian shop account to set up a test shop if needed. Sign in as the customer and request a custom mattress quote from that shop.
2. Open Incoming Orders as the shop. Enter the full price including delivery for all units, days from confirmation to delivery and optional terms. Send the quotation.
3. In My Orders the customer can accept or decline. A declined quote is closed. Send a new request if the terms need to change.
4. On acceptance enter a simulated reference such as TEST-1001. A quote of ₹8,500 requires ₹2,550 in advance with ₹5,950 remaining on delivery.
5. As the shop, request a corrected reference if necessary. The customer can submit a different reference without paying twice. Tick the receipt confirmation and confirm to enable Start Making. Continue through Ready and Delivered.

The app stores the quote and reported advance in integer paise with ties rounded up. The shop manually confirms receipt. There is no bank verification, refund processing or balance collection. Earlier pending custom orders can receive quotes. Previously confirmed custom work without a receipt needs manual review.

Run node --test security.test.mjs against the local Auth and Firestore emulators. For the online rules test, start a separate Firestore emulator on 127.0.0.1 port 8185 with project demo-online and firestore.online.rules, then run node --test v4-online-test.mjs. Both suites use synthetic records.

## V0.5 custom order completion

After Mark Ready, the customer reports the simulated balance on My Orders. Use a new test reference distinct from the advance. The amount equals the quoted price in paise less the rounded advance. No money moves through the app.

On Incoming Orders the shop can request a correction or check receipt and confirm the balance. The paid order has a separate Mark Delivered action. A previously completed order without a recorded balance remains historical. Standard orders keep their existing flow.

The V0.4 test commands above now cover the balance and delivery transitions too. Use the V0.5 APK on both sides of online testing.

## V0.6 local development only

Use the local development server with demo-cottoncart and firestore.rules. The online app and firestore.online.rules remain on V0.5. Do not build or deploy the new client against the earlier online rules.

Custom orders now record previous states with server timestamps. A seven-day quote can be changed to 1, 3, 14 or 30 days, or one minute for expiry tests. A customer can request revised terms and the shop can issue a replacement. Changing dimensions or materials requires a new request. Delivery dates are calculated in IST from the advance receipt time plus quoted calendar days.

Customers can cancel before manufacturing. With a reported advance, work stops while the shop reconciles the payment and records a simulated full refund reference. Customers can flag an issue or confirm receipt. No money moves. Use the activity history and text downloads to review both sides. Pre-V0.6 orders have no reconstructed history.

Run node --test security.test.mjs against the local emulators. The expiry fixture only writes a synthetic order in the local emulator.
