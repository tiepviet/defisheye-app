const KEY = "defisheye:prefs:v1";

export function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}") || {};
  } catch {
    return {};
  }
}

export function savePrefs(patch) {
  try {
    const next = { ...loadPrefs(), ...patch };
    localStorage.setItem(KEY, JSON.stringify(next));
    return next;
  } catch {
    return {};
  }
}

export function clearPrefs() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Storage can be unavailable in private mode; the app still works.
  }
}
