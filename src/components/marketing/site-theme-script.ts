/** Where the website remembers dark or light. The logged-in app never reads it. */
export const SITE_THEME_KEY = "skoolix-site-theme";

/**
 * Runs in <head> before the first paint, so a saved "light" choice never flashes dark first.
 * It marks <html>, which React does not redraw. Only website styles (.site) read it.
 */
export const siteThemeScript = `try{var t=localStorage.getItem("${SITE_THEME_KEY}");if(t==="light")document.documentElement.setAttribute("data-site-theme","light")}catch(e){}`;
