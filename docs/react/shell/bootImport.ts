// Browsers cache a failed module import. Reload once when connectivity returns.
const retryKey = "dynasty-ticker-boot-retry";

export async function watchBootImport({
  importApp,
  showError,
  reload,
  storage,
}: {
  importApp: () => Promise<void>;
  showError: (retry: () => void) => void;
  reload: () => void;
  storage: Storage | null;
}) {
  let failed = false;
  let onlineDuringAttempt = false;
  let reloading = false;

  function retry() {
    if (reloading) return;
    reloading = true;
    try {
      storage?.setItem(retryKey, "1");
    } catch {
      /* Storage is optional. */
    }
    reload();
  }

  function onOnline() {
    onlineDuringAttempt = true;
    if (!failed) return;
    try {
      if (storage?.getItem(retryKey) === "1") return;
    } catch {
      /* Continue without a stored flag. */
    }
    retry();
  }

  window.addEventListener("online", onOnline);
  try {
    await importApp();
    window.removeEventListener("online", onOnline);
    try {
      storage?.removeItem(retryKey);
    } catch {
      /* Storage is optional. */
    }
  } catch (error) {
    failed = true;
    console.error("Dynasty Ticker could not open", error);
    showError(retry);
    if (onlineDuringAttempt) onOnline();
  }
}
