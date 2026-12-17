import { button, close, panel, show } from './controls.ts'

const key = 'tilth:skipNotice'

export function skipNotice() {
  try {
    return localStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

// A display preference only. No agreement or consent is recorded in a garden.
export function gardenNotice(after?: () => void, back?: () => void) {
  const section = show(
    'Before you grow',
    `<p>Tilth is a garden simulation. We use real growing guides, but simplify weather, plant growth and pests. A harvest here can’t predict what will happen in your garden.</p>
    <p>You’re responsible for decisions in your own garden. Check local growing advice and always follow the actual product label.</p>
    <details><summary>Privacy in this local build</summary>
      <p>Gardens and notes stay in this browser. Tilth saves preferences here too. It doesn’t upload saves or send analytics. Clearing site data removes local gardens and preferences.</p>
      <p>Downloaded backups include your notes. Keep them private. Opening a reference visits another website, which may log your visit under its own privacy practices.</p>
    </details>
    <label class="toggle"><input type="checkbox" name="skipNotice" ${skipNotice() ? 'checked' : ''}>Don’t show again on this browser</label>
    <small role="status"></small>
    <footer>${button('proceed', back ? 'Back to settings' : 'Continue', 'sprout', 'primary')}</footer>`,
    { proceed: back ?? close },
    'wide garden-notice',
    'sprout',
  )
  const check = section.querySelector('input')!
  check.onchange = () => {
    try {
      if (check.checked) localStorage.setItem(key, '1')
      else localStorage.removeItem(key)
    } catch {
      check.checked = skipNotice()
      section.querySelector('[role=status]')!.textContent =
        'Couldn’t save this preference. You can still play.'
    }
  }
  if (after) panel.addEventListener('close', after, { once: true })
}
