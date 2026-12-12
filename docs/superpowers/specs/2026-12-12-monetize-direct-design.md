# Monetize checkout from pricing cards

Free opens the Chrome Web Store. Paid cards select the public subscription ID by product and billing period. All clients use the same public catalog. The annual rollout flag still applies. Clients older than 1.22.0 display every price as monthly, so users of those versions should update. Match the displayed USD charge and minute allowance and reject ambiguous or missing offers.

The website lazy-loads PaywallUI with managed authentication on click. Monetize handles targeting, sign-in, duplicate subscription checks and hosted payment. No custom email form, checkout proxy, client entitlement grant or provider secret is needed. The return page explains how to open the extension with the same account.

An active signed subscription can arrive before extension login. Insert the missing provider identity within the webhook transaction. Keep balances and geography on existing rows and let verified sign-in populate a missing region. Concurrent sign-in must reuse the winning row. Preserve normal Tier 3 eligibility and refill rules.

Deploy the backend before the landing. Verify the paywall includes Tier 3 and uses preauth. Check a controlled sandbox purchase and login with the same identity before release. Build with PUBLIC_WEB_BILLING_ENABLED=false to restore store links.
