// Makes the page look like the rest of ActivityWatch by using its own
// stylesheets, so nothing is copied and the look keeps up with its updates.

const DARK = '/dark.css';

function addStylesheet(href) {
  return new Promise((resolve) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    // The page still works without these, so a failure is not an error.
    link.onload = link.onerror = () => resolve(link);
    // Before style.css, so this page's own rules win.
    document.querySelector('link[href="style.css"]').before(link);
  });
}

/** The stylesheet names change with every release, so ask the dashboard. */
export async function loadDashboardStyles() {
  try {
    const html = await (await fetch('/')).text();
    const links = new DOMParser().parseFromString(html, 'text/html').querySelectorAll('link[rel="stylesheet"]');
    const local = [...links]
      .map((link) => new URL(link.getAttribute('href'), location.origin))
      .filter((url) => url.origin === location.origin);
    await Promise.all(local.map((url) => addStylesheet(url.pathname)));
  } catch {
    // Plain styling is better than no page.
  }
}

const system = matchMedia('(prefers-color-scheme: dark)');
let theme = 'auto';
let darkSheet = null;

async function update() {
  const dark = theme === 'dark' || (theme !== 'light' && system.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  if (dark) darkSheet ??= addStylesheet(DARK);
  if (darkSheet) (await darkSheet).disabled = !dark;
}
system.addEventListener('change', update);

/** Follows the theme chosen in ActivityWatch's settings. */
export function applyTheme(chosen) {
  theme = chosen;
  return update();
}
