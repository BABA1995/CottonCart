# CottonCart V0.3 local demo

Keep the launchers in outputs alongside the CottonCart and work folders. If the app is already running, open http://127.0.0.1:4200 directly. Otherwise run Start-CottonCart.cmd and wait for compilation. Never enter genuine customer information, passwords or payment details.

## Test a shop and customer

1. Select Shop Owner. Enter a fictional 10-digit number, choose Get OTP and verify it using Local-Test-Code.cmd. Enter your name once. Complete the shop form with a fictional 10-digit phone, address and six-digit PIN. Add active products under Catalog. Keep contact details out of public names, photographs, descriptions and product fields.
2. Run Review-Shops.cmd while the emulators are running. Select the shop number, review the sample information and enter publish. Enter hide to withdraw it. This tool acts as a trusted operator on this computer only. Browser users cannot approve shops. Approval is simulated and does not verify real-world identity.
3. Open the shop profile after approval to download its QR code. The link uses 127.0.0.1 and works on this computer only. Editing the shop profile withdraws the listing until another review. A private payment ID can be tested using store@demo. Review it separately in Review-Shops.cmd. No actual payment processing or bank verification takes place.
4. In a private browser window choose Browse shops as a guest. Only approved public listings and active products are available. Location is optional. Public shop coordinates are rounded to a 0.02 degree grid. Select a shop and tap the contact prompt.
5. Enter a fictional 10-digit number and choose Get OTP. Run Local-Test-Code.cmd or read the local emulator terminal. Enter the six digits within five minutes. The demo limits retries in the browser. No WhatsApp or SMS is sent.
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
