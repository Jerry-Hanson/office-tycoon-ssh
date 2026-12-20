import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import type { OfficeSnapshot } from './protocol'

type Target = { environment: string | null; worktree: string; pane: string; key: string }
type Tab = { id: string; type: string; sessionId?: string; parentTabId?: string; leafId?: string }
type Tabs = { activeTabId?: string; tabs: Tab[] }
type View = { hostId: string; workspaceKey: string }
type WindowRow = { focused?: boolean; live?: boolean; windowKey: string; view?: { activeWorkspace?: View } }
export type Call = (env: string | null, method: string, params: Record<string, string>) => Promise<any>

// The CLI has no chat-focus command. Use the same installed runtime client as the CLI.
export function desktopClient(): Call {
  const resources = (process as NodeJS.Process & { resourcesPath?: string }).resourcesPath ??
    join(dirname(process.execPath), 'resources')
  const load = createRequire(join(resources, 'app.asar.unpacked', 'out', 'cli', 'runtime', 'client.js'))
  const { RuntimeClient } = load('./client')
  const local = new RuntimeClient(undefined, 3500, null, null)
  const { resolveRemoteConnection } = load('./pairing/runtime-remote-pairing')
  const { sendRemoteRuntimeRequestOnSocket } = load('../../shared/remote-runtime/requests/remote-runtime-request-socket')
  const chat = load('../../shared/agent-session/capabilities/structured-agent-session-surface-capabilities')
  const agent = load('../../shared/agent-session/capabilities/agent-session-runtime-capabilities')
  // Without the chat formats the server returns only terminal and editor tabs.
  const formats = [
    ...load('./connection/websocket-transport').CLI_CLIENT_CAPABILITIES,
    agent.STRUCTURED_AGENT_SESSION_RUNTIME_CAPABILITY,
    agent.CLAUDE_STRUCTURED_AGENT_SESSION_RUNTIME_CAPABILITY,
    chat.STRUCTURED_AGENT_SESSION_REGISTERED_AGENTS_RUNTIME_CAPABILITY,
    chat.PI_STRUCTURED_DIALOGS_RUNTIME_CAPABILITY
  ]
  return async (env, method, params) => {
    if (!env) return (await local.call(method, params)).result
    const connection = await resolveRemoteConnection(local.userDataPath, null, env)
    const reply = await sendRemoteRuntimeRequestOnSocket(connection, method, params, 4000, undefined, undefined, undefined, formats)
    if (!reply.ok) throw new Error(reply.error?.code ?? 'Remote tab unavailable')
    return reply.result
  }
}

function targets(snapshot: OfficeSnapshot): Target[] {
  return [...snapshot.floors, ...snapshot.bots].flatMap((group) =>
    group.desks.flatMap(({ id, environment, staff }) => staff.map(({ id: pane }) => ({
      pane, environment, worktree: environment ? id.slice(environment.length + 1) : id, key: `${id}|${pane}`
    })))
  )
}

function belongs(tab: Tab, pane: string): boolean {
  if (tab.type === 'agent-session') return !!tab.sessionId && pane.startsWith(`structured-agent-session-${tab.sessionId}:`)
  return tab.type === 'terminal' && !!tab.leafId && pane === `${tab.parentTabId}:${tab.leafId}`
}

async function workspace(call: Call): Promise<View | undefined> {
  const { windows }: { windows: WindowRow[] } = await call(null, 'window.list', {})
  const live = windows.filter((w) => w.live !== false)
  return (live.find((w) => w.focused) ?? live.find((w) => w.windowKey === 'main'))?.view?.activeWorkspace
}

function matches(t: Target, view?: View): boolean {
  const host = t.environment ? 'runtime:' + encodeURIComponent(t.environment) : 'local'
  return view?.hostId === host && view.workspaceKey === t.worktree
}

export async function currentSeat(snapshot: OfficeSnapshot, call: Call, environments: string[] = []): Promise<string | null | false> {
  if (snapshot.error) return false
  const view = await workspace(call)
  if (!view?.hostId || !view.workspaceKey) return false
  const rows = targets(snapshot).filter((t) => matches(t, view))
  if (!rows.length) {
    // Missing desks on an unreachable SSH host are not evidence that the user left.
    const read = view.hostId === 'local' || environments.some((env) => view.hostId === 'runtime:' + encodeURIComponent(env))
    return read ? null : false
  }
  const first = rows[0]
  const list: Tabs = await call(first.environment, 'session.tabs.list', { worktree: 'id:' + first.worktree })
  if (!list?.activeTabId || !Array.isArray(list.tabs)) return false
  const tab = list.tabs.find((t) => t.id === list.activeTabId)
  if (!tab?.type || (tab.type === 'agent-session' && !tab.sessionId)) return false
  return rows.find((t) => belongs(tab, t.pane))?.key ?? null
}

export async function openChat(snapshot: OfficeSnapshot, pane: string, env: string | null, call: Call) {
  // Resolve both ids from the worker's own snapshot. The frame cannot pass arbitrary RPC arguments.
  const target = targets(snapshot).find((t) => t.environment === env && t.pane === pane)
  if (!target) throw new Error('This conversation is no longer open')
  const worktree = 'id:' + target.worktree
  const list: Tabs = await call(env, 'session.tabs.list', { worktree })
  const tab = list.tabs.find((t) => t.type === 'agent-session' && belongs(t, pane))
  if (!tab) throw new Error('The chat tab has closed')
  if (!matches(target, await workspace(call))) {
    if (env) {
      // A paired server cannot focus a desktop window. Route the workspace change locally.
      await call(null, 'terminal.reveal', {
        executionHostId: 'runtime:' + encodeURIComponent(env), worktreeId: target.worktree, tabId: tab.id
      })
    } else {
      await call(null, 'worktree.activate', { worktree })
    }
    for (let i = 0; !matches(target, await workspace(call)); i++) {
      if (i >= 16) throw new Error('Orca did not switch to this workspace')
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
  }
  const result: Tabs = await call(env, 'session.tabs.activate', {
    worktree, tabId: tab.id, navigation: env ? 'clients' : 'host'
  })
  if (result.activeTabId !== tab.id) throw new Error('Orca did not select this chat')
  return target.key
}
