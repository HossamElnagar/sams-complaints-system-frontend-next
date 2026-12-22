(function initSamsTheme() {
  try {
    var theme = globalThis.localStorage.getItem('sams_theme');
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.classList.add('light');
    }
  } catch {
    // Ignore storage access errors in restricted browsing contexts
  }
})();
