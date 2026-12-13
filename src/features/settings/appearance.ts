export type Appearance = { theme: 'Light' | 'Dark'; spacing: 'Comfortable' | 'Compact' }

export function readAppearance(): Appearance {
  const defaults: Appearance = { theme: 'Light', spacing: 'Comfortable' }
  try {
    const stored = JSON.parse(localStorage.getItem('JOBTRAC.appearance') ?? '{}')
    return {
      theme: stored.theme === 'Dark' ? 'Dark' : defaults.theme,
      spacing: stored.spacing === 'Compact' ? 'Compact' : defaults.spacing,
    }
  } catch {
    return defaults
  }
}

export function applyAppearance(appearance: Appearance) {
  document.documentElement.classList.toggle('dark', appearance.theme === 'Dark')
  document.documentElement.dataset.spacing = appearance.spacing
}

export function saveAppearance(appearance: Appearance) {
  applyAppearance(appearance)
  try {
    localStorage.setItem('JOBTRAC.appearance', JSON.stringify(appearance))
  } catch {
    // A browser with storage disabled can still change the current view.
  }
}
