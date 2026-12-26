// Runs before the page is drawn, so there is no flash of the wrong theme.
(function () {
  var saved = null;
  try { saved = localStorage.getItem("riyad-theme"); } catch (e) {}
  var dark = saved ? saved === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.classList.toggle("dark", dark);
})();
