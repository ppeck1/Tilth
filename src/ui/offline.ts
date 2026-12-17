import { show, button } from './controls.ts'

const script = '/tilth-offline.js'
const prefix = 'tilth-shell-'

type Operation = 'status' | 'install' | 'repair' | 'remove'
type Report = { ready: boolean; version?: string }

async function registration() {
  const reg = await navigator.serviceWorker.getRegistration('/')
  if (
    reg &&
    [reg.active, reg.waiting, reg.installing].some(
      (worker) => worker && worker.scriptURL !== location.origin + script,
    )
  )
    throw new Error('Another app manages this address.')
  return reg
}

function check(worker: ServiceWorker, repair: boolean) {
  return new Promise<Report>((resolve, reject) => {
    const { port1, port2 } = new MessageChannel()
    const timeout = window.setTimeout(() => {
      port1.close()
      reject(new Error('Offline check timed out.'))
    }, 30000)
    port1.onmessage = (event) => {
      clearTimeout(timeout)
      port1.close()
      resolve(event.data)
    }
    worker.postMessage(repair ? 'tilth:repair' : 'tilth:status', [port2])
  })
}

function settled(worker: ServiceWorker, updating: boolean) {
  return new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => finish(false), 60000)
    function finish(ok: boolean) {
      clearTimeout(timeout)
      worker.removeEventListener('statechange', changed)
      if (ok) resolve()
      else reject(new Error('Download interrupted.'))
    }
    function changed() {
      if ((updating && worker.state === 'installed') || worker.state === 'activated') finish(true)
      if (worker.state === 'redundant') finish(false)
    }
    worker.addEventListener('statechange', changed)
    changed()
  })
}

export async function offlineSettings(back: () => void) {
  const section = show(
    'Offline play',
    `<p>Keep the game, art, fonts and Field Guide in this browser. Open this same address to play offline. External links need a connection.</p>
    <p role="status" data-offline></p>
    <small>Garden saves stay separate. Your browser can clear local files and saves. Use Download save in the garden menu for a private backup.</small>
    <footer>${button('back', 'Settings')}${button('remove', 'Remove offline files', undefined, '', true)}${button('install', 'Keep offline', 'folder', 'primary', true)}</footer>`,
    { back, install: () => update(repair ? 'repair' : 'install'), remove: () => update('remove') },
    '',
    'folder',
  )
  const status = section.querySelector<HTMLElement>('[data-offline]')!
  const install = section.querySelector<HTMLButtonElement>('[data-do="install"]')!
  const remove = section.querySelector<HTMLButtonElement>('[data-do="remove"]')!
  remove.style.display = 'none'
  let repair = false
  if (
    !import.meta.env.PROD ||
    !window.isSecureContext ||
    !('serviceWorker' in navigator) ||
    !('caches' in window)
  ) {
    status.textContent =
      'Offline play requires a production build, HTTPS or localhost, and browser storage support. You can keep playing online.'
    return
  }

  async function update(op: Operation) {
    install.disabled = remove.disabled = true
    status.textContent =
      op === 'remove'
        ? 'Removing offline files…'
        : op === 'status'
          ? 'Checking this browser…'
          : 'Downloading and checking game files…'
    let failed = false
    try {
      let reg = await registration()
      if (op === 'remove') {
        if (reg) await reg.unregister()
        const names = await caches.keys()
        await Promise.all(
          names.filter((name) => name.startsWith(prefix)).map((name) => caches.delete(name)),
        )
        reg = undefined
      }
      if (op === 'install') {
        try {
          if (reg) await reg.update()
          else
            reg = await navigator.serviceWorker.register(script, { scope: '/', updateViaCache: 'none' })
          if (reg.installing) await settled(reg.installing, !!reg.active)
        } catch {
          failed = true
        }
        reg = await registration()
      }
      if (reg?.installing) await settled(reg.installing, !!reg.active)
      if (reg?.waiting && !reg.active) await settled(reg.waiting, false)
      const current = reg?.active
      const queued = reg?.waiting
      remove.style.display = reg ? '' : 'none'
      remove.disabled = !reg
      const report = current && (await check(current, op === 'repair'))
      const pending = queued && (await check(queued, false))
      repair = !!current && !report?.ready
      install.disabled = !!queued
      install.querySelector('span')!.textContent = repair
        ? 'Repair offline files'
        : reg
          ? 'Check for updates'
          : 'Keep offline'
      const state = report?.ready
        ? 'Ready offline · Build ' + report.version + '.'
        : repair
          ? 'Offline files missing or damaged. Reconnect and repair them.'
          : 'Offline play is off.'
      status.textContent = [
        state,
        pending?.ready ? 'Update downloaded. Close all Tilth tabs and reopen to switch versions.' : '',
        failed ? 'Download failed. Check the connection or storage space and try again.' : '',
      ]
        .join(' ')
        .trim()
    } catch {
      status.textContent =
        'Unable to verify offline play at this address. Check browser storage permissions and try again.'
    }
  }
  await update('status')
}
