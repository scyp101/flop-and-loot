"use strict";
// Runs before the page is drawn, so a saved light or dark choice shows from the first moment.
{ const t = localStorage.getItem("r2c.theme"); if (t === "light" || t === "dark") document.documentElement.dataset.theme = t; }
