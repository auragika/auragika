// Runs before first paint so the page never flashes the wrong theme.
document.documentElement.dataset.theme = localStorage.getItem("claude_live_theme") || "dark";
