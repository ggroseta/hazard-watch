// Address of the Cloudflare alert worker (see worker/SETUP.md), e.g.
// "https://hazard-watch-alerts.yourname.workers.dev". Leave empty to hide push alerts.
window.HW_CONFIG = {
  pushServer: "https://hazard-watch-alerts.ggroseta.workers.dev",
  // Public web address; alerts opened from the iPhone app link back to it.
  siteUrl: "https://ggroseta.github.io/hazard-watch/",
  // Offer Hazard Watch Plus (App Store subscriptions, iPhone app only). Prices come from
  // App Store Connect; until the products exist there the paywall says Plus isn't available.
  sellsPlus: true
};
