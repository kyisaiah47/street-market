const status = document.querySelector("#assistant-status"), base = new URL("./", import.meta.url).href;
try {
  const { boot } = await import("./runtime/index.js");
  const { engine } = await boot("#agent-app", { originUrl: base, sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", base).href });
  window.stall = { engine };
  const first = document.querySelector("#ns-msgs .ns-msg.bot"); if (first) first.textContent = document.body.dataset.hello;
  status.textContent = "Listening.";
} catch (e) { status.textContent = "The owner could not be reached. Reload to try again."; console.error(e); }
