// Prefer this portal's own functions so a Drop deploy on storysite-entry
// cannot take the management API down. Fall back to the entry site until
// the portal functions are deployed and given the Supabase env vars.
(function () {
  if (typeof window.STORYSITES_API_BASE === "string") return;
  const params = new URLSearchParams(location.search);
  if (params.get("api") === "local") {
    window.STORYSITES_API_BASE = "";
    window.STORYSITES_API_FALLBACK = "";
    return;
  }
  const host = location.hostname;
  const onPortal =
    host === "portal-experiment.netlify.app" ||
    host === "storysites-mgmt-portal.netlify.app";
  window.STORYSITES_API_BASE = onPortal ? "" : "https://portal-experiment.netlify.app";
  window.STORYSITES_API_FALLBACK = "https://storysite-entry.netlify.app";
})();
