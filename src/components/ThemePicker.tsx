import { useState } from 'react';

/** What the page is set to; System is no choice at all (AC-116.4). */
type Theme = 'system' | 'light' | 'dark';

const OPTIONS: { value: Theme; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

/**
 * Where the choice is kept. A display setting for this browser, not app data,
 * so it lives beside the database rather than in it and is never exported.
 * public/theme.js reads the same key before the page paints.
 */
const KEY = 'personal-tracker/theme';

function chosenTheme(): Theme {
  const chosen = document.documentElement.dataset.theme;
  return chosen === 'light' || chosen === 'dark' ? chosen : 'system';
}

/**
 * US-50. Paint the title bar the page's own background when a theme has been
 * chosen. The two theme-color tags in index.html follow the system; once the
 * page no longer does, both must say what the page actually shows, and go back
 * to their own colours when it does again.
 */
export function matchTitleBar() {
  const forced = chosenTheme() !== 'system';
  const background = getComputedStyle(document.body).backgroundColor;
  for (const meta of document.querySelectorAll<HTMLMetaElement>(
    'meta[name="theme-color"]',
  )) {
    meta.dataset.system ??= meta.content;
    meta.content = forced ? background : meta.dataset.system;
  }
}

/**
 * US-51 and US-116. System, light or dark.
 *
 * The page's colours come from light-dark() tokens, so switching is one
 * attribute on <html>: data-theme sets color-scheme, and every token follows.
 * With no attribute nothing is forced and the system decides.
 */
export default function ThemePicker() {
  const [theme, setTheme] = useState<Theme>(chosenTheme);

  function choose(next: Theme) {
    try {
      if (next === 'system') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, next);
    } catch {
      // Storage refused (site data blocked): the switch still applies until
      // the window closes, it just is not remembered.
    }
    const apply = () => {
      if (next === 'system') delete document.documentElement.dataset.theme;
      else document.documentElement.dataset.theme = next;
      setTheme(next);
      matchTitleBar();
    };
    // apple-design: ease a change between light and dark rather than jump.
    // A view transition crossfades the whole page in Chrome with no library;
    // it is an opacity change, which reduced motion keeps. Elsewhere it jumps.
    if (document.startViewTransition) document.startViewTransition(apply);
    else apply();
  }

  return (
    <section className="data">
      <h2 className="data__heading" id="appearance">
        Appearance
      </h2>
      <div className="data__tool">
        <div className="filter" role="group" aria-labelledby="appearance">
          {OPTIONS.map(({ value, label }) => (
            <button
              className={`filter__option ${
                theme === value ? 'filter__option--current' : ''
              }`}
              key={value}
              type="button"
              aria-pressed={theme === value}
              onClick={() => choose(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="data__what">System follows this device</p>
      </div>
    </section>
  );
}
