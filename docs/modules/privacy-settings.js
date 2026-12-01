const optOut = document.getElementById("activity-opt-out");
if (optOut) {
  try {
    const storage = window.localStorage;
    const key = "dt-engagement-opt-out";
    optOut.checked = storage.getItem(key) === "1";
    optOut.disabled = false;
    optOut.addEventListener("change", () => {
      try {
        if (optOut.checked) {
          storage.setItem(key, "1");
          storage.removeItem("dt-analytics-session-v1");
        } else {
          storage.removeItem(key);
        }
      } catch {
        optOut.checked = !optOut.checked;
      }
    });
  } catch {
    // Storage unavailable: the analytics client cannot generate an ID either.
  }
}
