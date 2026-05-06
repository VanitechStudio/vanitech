import "./styles.css";

const DEFAULT_URL = "https://vanium.cloud";
const REQUEST_TIMEOUT_MS = 10000;

const targetUrl =
  typeof __VANIUM_DESKTOP_URL__ === "string" && __VANIUM_DESKTOP_URL__.trim()
    ? __VANIUM_DESKTOP_URL__.trim()
    : DEFAULT_URL;

const statusCard = document.getElementById("status-card");
const statusTitle = document.getElementById("status-title");
const statusText = document.getElementById("status-text");
const loader = document.getElementById("loader");
const actions = document.getElementById("actions");
const retryButton = document.getElementById("retry-button");
const openBrowserLink = document.getElementById("open-browser-link");

openBrowserLink.href = targetUrl;

function setLoadingState() {
  statusCard.classList.remove("offline");
  statusTitle.textContent = "Connecting to Vanium";
  statusText.textContent = "Preparing your workspace. This should only take a few seconds.";
  loader.classList.remove("hidden");
  actions.classList.add("hidden");
}

function setOfflineState() {
  statusCard.classList.add("offline");
  statusTitle.textContent = "Vanium is not reachable right now";
  statusText.textContent =
    "Check your internet connection or verify the Vanium URL, then try again.";
  loader.classList.add("hidden");
  actions.classList.remove("hidden");
}

async function probeTarget(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    // no-cors keeps this connectivity probe resilient even when the remote app
    // does not expose CORS headers for browser-like fetch requests.
    await fetch(url, {
      method: "GET",
      mode: "no-cors",
      cache: "no-store",
      signal: controller.signal,
    });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

async function boot() {
  setLoadingState();

  const ok = await probeTarget(targetUrl);
  if (!ok) {
    setOfflineState();
    return;
  }

  statusTitle.textContent = "Opening your workspace";
  statusText.textContent = "Redirecting to Vanium.";
  window.location.replace(targetUrl);
}

retryButton.addEventListener("click", () => {
  void boot();
});

void boot();
