# Monetize checkout from pricing cards

Free opens the Chrome Web Store. Paid cards select the public subscription ID by product and billing period. All clients use the same public catalog. The annual rollout flag still applies. Clients older than 1.22.0 display every price as monthly, so users of those versions should update. Match the displayed USD charge and minute allowance and reject ambiguous or missing offers.

A paid card opens a localized dialog showing the plan, billing interval, full USD charge and a single email field. Submitting the form lazy-loads PaywallUI without managed authentication, checks the catalogs and calls `checkout(priceId, { identity: { email } })`. Keep extension preauth unchanged. Do not select an identity from a previous browser login. A new SDK instance isolates attempts by different buyers. The website does not place the email in the page URL or persist form state.

Monetize handles targeting, duplicate subscription checks and hosted payment. A `purchase_completed` event with `restored: true` shows existing-subscription guidance without opening another payment. Never pass `renew` to bypass that check. The extension is where the buyer signs in to access or manage the subscription. No direct Polar link, checkout proxy, client entitlement grant or provider secret is needed. See [PaywallUI checkout](https://monetize.software/docs-v2/sdk-v3/ui).

An active signed subscription can arrive before extension login. Insert the missing provider identity within the webhook transaction. Keep balances and geography on existing rows and let verified sign-in populate a missing region. Concurrent sign-in must reuse the winning row. Preserve normal Tier 3 eligibility and refill rules.

Deploy the backend before the landing. Verify the paywall includes Tier 3 and uses preauth. Check a controlled sandbox purchase and login with the same identity before release. Build with PUBLIC_WEB_BILLING_ENABLED=false to restore store links.
