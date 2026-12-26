// Inlined into the renderer module by network_ui.py. This is shared by the
// footer and the settings dialog. A preference is not a connection check.
function M$n({ config, state, capabilities }) {
  const status = (tone, pillLabel, badgeLabel, ready = false) =>
    ({ tone, pillLabel, badgeLabel, ready })
  const issue = label => status('armed', 'Shield', label)
  if (state?.rotating) return status('rotating', 'Shield', 'Switching…')
  if (!config || !state) return issue('Unavailable')
  if (!config.enabled || config.mode === 'direct')
    return status('direct', 'Shield', 'Off')
  const method = config.activeMethod || config.mode
  if (config.mode === 'ssh-tunnel' && !config.sshTunnels?.some(t => t.enabled !== false))
    return issue('Setup needed')
  if (state.lastStatus === 'error' || state.lastError) {
    if (state.lastError === 'No SSH tunnels configured') return issue('Last switch failed')
    return issue('Last check failed')
  }
  if (!method || method === 'direct') return status('direct', 'Shield', 'Direct')
  if (method === 'cloudflare-warp' && capabilities) {
    if (!capabilities.warpInstalled) return issue('Setup needed')
    if (/\bconnecting\b/i.test(capabilities.warpStatusText || ''))
      return status('rotating', 'Shield', 'Connecting…')
    if (!capabilities.warpConnected || capabilities.warpProxyOpen === false)
      return issue('Disconnected')
  }
  if (method === 'tor' && capabilities?.torPortOpen === false)
    return issue('Disconnected')
  if (method === 'proxy-pool') {
    const proxy = config.proxies?.[config.activeProxyIndex] || config.proxies?.find(p => p.enabled)
    if (!proxy) return issue('Setup needed')
    if ((proxy.viaWarp ?? config.chainProxiesViaWarp) &&
        (!capabilities?.warpConnected || capabilities.warpProxyOpen === false))
      return issue('Disconnected')
  }
  if (state.lastStatus !== 'ok' || !state.currentIp) return issue('Unverified')
  return status('protected', 'Shield (' + k9(method) + ')', 'Connected', true)
}

function tcConnectionDetail(config, detail) {
  // A failed automatic chain reports only its final attempt. Don't present
  // that attempt as the cause of failure for the entire connection.
  if (config?.mode === 'auto')
    return 'Automatic switching failed. Check the connection in Shield settings.'
  return detail || 'Check the connection in Shield settings.'
}

async function tcRefreshStatus(refresh, read, notify) {
  const updated = await refresh()
  if (updated === false) return // superseded by a newer request
  const snapshot = read()
  if (!snapshot) {
    notify({ variant: 'error', title: 'Network status unavailable',
      description: 'Could not reach the local service.' })
    return
  }
  const status = M$n(snapshot)
  const failed = snapshot.state?.lastStatus === 'error' || snapshot.state?.lastError
  const detail = failed && status.tone === 'armed'
    ? 'Use Test Connection in Shield settings to check the connection again.'
    : 'Shield settings control the network connection.'
  notify({ title: 'Shield · ' + status.badgeLabel,
    description: detail + ' Free messages renew on the provider’s schedule.' })
}
