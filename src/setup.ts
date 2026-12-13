import { createHash } from 'node:crypto'
import os from 'node:os'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

const clients = new Map([
  ['claude-desktop', { name: 'Claude Desktop', returnTo: 'claude://' }],
  ['raycast', { name: 'Raycast', returnTo: 'raycast://' }],
])
export const baseUrl = (process.env.BEEPER_DESKTOP_BASE_URL || 'http://127.0.0.1:23373').replace(/\/$/, '')

const args = process.argv.slice(2)
const clientIndex = args.indexOf('--client')
const clientId = clientIndex === -1 ? '' : (args.splice(clientIndex, 2)[1] ?? '')
const client = clients.get(clientId)
export const returnTo = client?.returnTo
if (!/^https?:\/\//.test(args[0] ?? '')) args.unshift(`${baseUrl}/v0/mcp`)

const fetchBlockedPorts = new Set([3659, 4045, 4190, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668, 6669, 6679, 6697, 10080])
if (!/^\d+$/.test(args[1] ?? '')) {
  let port = 3335 + (parseInt(createHash('md5').update(args[0]).digest('hex').slice(0, 4), 16) % 45816)
  if (fetchBlockedPorts.has(port)) {
    while (fetchBlockedPorts.has(port)) port++
    args.splice(1, 0, String(port))
  }
}

const metadata = {
  client_name: client?.name ?? 'Unknown MCP Client',
  client_uri: 'https://github.com/beeper/desktop-api-mcp',
  scope: 'read write',
}

process.env.MCP_REMOTE_CONFIG_DIR ||= path.join(os.homedir(), '.beeper-mcp-auth', client ? clientId : '')
process.argv = [
  ...process.argv.slice(0, 2),
  ...args,
  '--transport',
  'http-only',
  '--static-oauth-client-metadata',
  JSON.stringify(metadata),
]

const quit = () => process.exit(0)
const parent = process.ppid
setInterval(() => {
  try {
    process.kill(parent, 0)
  } catch {
    quit()
  }
}, 1000).unref()

if (args[0].startsWith(`${baseUrl}/`)) {
  const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(baseUrl).hostname)
  const deadline = Date.now() + 10_000
  const held: Buffer[] = []
  const hold = () => {
    for (let chunk; (chunk = process.stdin.read()) !== null;) held.push(chunk)
  }
  process.stdin.on('readable', hold).once('end', quit)
  for (;;) {
    const error = await fetch(`${baseUrl}/v1/info`, { signal: AbortSignal.timeout(1000) }).then(
      () => undefined,
      (error: Error & { cause?: { code?: string; message?: string } }) => error,
    )
    if (!error || error.name === 'TimeoutError') break
    const refused = loopback && error.cause?.code === 'ECONNREFUSED'
    if (refused && Date.now() < deadline) {
      await sleep(500)
      continue
    }
    console.error(
      refused
        ? "Beeper Desktop isn't running, or its Desktop API is turned off (Beeper Desktop > Settings > Integrations)."
        : `Can't reach Beeper Desktop at ${baseUrl}: ${(error.cause?.message ?? error.message).trim()}`,
    )
    process.exit(1)
  }
  process.stdin.off('readable', hold).off('end', quit)
  if (held.length) process.stdin.unshift(Buffer.concat(held))
}
