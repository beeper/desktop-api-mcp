# `@beeper/mcp-remote`

Beeper Desktop's MCP server speaks Streamable HTTP with OAuth. Claude Desktop and other clients that only launch local stdio servers reach it through this package, which is also what the Beeper Desktop extension (`BeeperDesktop.mcpb`) runs.

It is a thin layer over the upstream [`mcp-remote`](https://github.com/punkpeye/mcp-remote) proxy, bundled at build time. `src/setup.ts` fills in the Beeper defaults, says so plainly when Beeper Desktop can't be reached, and exits the moment the client that launched it is gone, so a stuck sign-in cannot leave a proxy behind holding the OAuth callback port; `src/proxy.ts` then runs upstream in the same process. `src/authorize.ts` replaces upstream's browser opener: Beeper's sign-in is completed over loopback, so the only thing the user sees is Beeper's own approval dialog, and afterwards the client is brought back to the front.

## Install in Claude Desktop

1. In Beeper Desktop, open Settings > Integrations and turn on Allow connections.
2. Download `BeeperDesktop.mcpb` from the [latest release](https://github.com/beeper/desktop-api-mcp/releases/latest) and double-click it. Claude Desktop opens it; click Install.
3. The first time Claude uses a Beeper tool, Beeper Desktop asks you to approve the connection. Approve it once; from 0.1.3 on, the sign-in is kept across extension updates. Updating from 0.1.2 asks once more, and you can remove the older Claude Desktop entry under Approved connections.

## Usage

The npm package currently lags behind the GitHub releases, so prefer the extension above for Claude Desktop.

```json
{
  "mcpServers": {
    "beeper": {
      "command": "npx",
      "args": ["-y", "@beeper/mcp-remote", "--client", "claude-desktop"]
    }
  }
}
```

- The first argument may be the MCP URL. Without one, `BEEPER_DESKTOP_BASE_URL` (default `http://127.0.0.1:23373`) plus `/v0/mcp` is used.
- `--client claude-desktop` or `--client raycast` sets the name Beeper shows on the approval dialog.
- `MCP_REMOTE_CONFIG_DIR` is where sign-ins are stored. It defaults to `~/.beeper-mcp-auth/<client>` for the clients above and `~/.beeper-mcp-auth` otherwise, so the extension and `npx --client claude-desktop` share one sign-in and each client keeps its own approval.
- Every other flag is passed to upstream unchanged; see its README for `--debug`, `--header`, `--ignore-tool` and the rest.

## Examples

With Beeper Desktop running and the extension approved, ask Claude:

- "What did I miss in my chats since yesterday evening?"
- "Find the message where Sam sent the flight details and tell me the departure time."
- "Reply to my sister on WhatsApp that I'll call her after work."

## Troubleshooting

- **"Beeper Desktop isn't running, or its Desktop API is turned off"**: open Beeper Desktop, check that Settings > Integrations > Allow connections is on, then turn the Beeper Desktop extension off and on again in Claude's extension settings.
- **Logs**: Claude Desktop writes each server's output to `mcp-server-<name>.log`, in `~/Library/Logs/Claude` on macOS and `%LOCALAPPDATA%\Claude\logs` on Windows ([Claude Help Center](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop)).
- **Revoking access**: in Beeper Desktop, open Settings > Integrations > Approved connections and click Revoke next to the client. Claude asks for a new approval the next time it uses a Beeper tool.
- **Custom port**: Beeper Desktop listens on port 23373, or the next free port when another app already uses it. The address it uses is shown as MCP endpoint under Settings > Integrations > Advanced. If it isn't on 23373, set the extension's Beeper Desktop Base URL in Claude to that address without `/v0/mcp` (for `npx`, set `BEEPER_DESKTOP_BASE_URL`).

## Privacy Policy

The extension only talks to Beeper Desktop on your own computer (`http://127.0.0.1:23373` by default). Chats and messages go from Beeper Desktop to Claude only when Claude calls one of its tools, and only after you approve the connection in Beeper. Sign-in tokens are stored in `~/.beeper-mcp-auth` on your computer, and you can revoke them in Beeper Desktop's settings at any time. See Beeper's [privacy policy](https://www.beeper.com/privacy).

## Updating upstream

Bump `mcp-remote` in `devDependencies` and rebuild. Nothing else in this repo tracks upstream's internals.

## Building

`yarn build` produces `dist/proxy.js` and `BeeperDesktop.mcpb`.
