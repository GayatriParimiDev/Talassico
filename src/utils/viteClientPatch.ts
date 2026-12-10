const NOOP_TRANSPORT_SNIPPET = `const transport = normalizeModuleRunnerTransport({
  async connect() {},
  async disconnect() {},
  async send() {},
});
`;

/**
 * Replaces Vite's browser WebSocket HMR transport in `/@vite/client` with a
 * resolved no-op transport when HMR is disabled in middlewareMode, preventing
 * `WebSocket closed without opened.` errors and unhandled rejections.
 */
export function patchViteClientWithoutWebSocket(code: string): string {
  const startMarker = 'const transport = normalizeModuleRunnerTransport(';
  const endMarker = 'let willUnload = false;';
  const startIdx = code.indexOf(startMarker);
  const endIdx = startIdx >= 0 ? code.indexOf(endMarker, startIdx) : -1;

  let patched = code;
  if (startIdx >= 0 && endIdx > startIdx) {
    patched = `${code.slice(0, startIdx)}${NOOP_TRANSPORT_SNIPPET}${code.slice(endIdx)}`;
  } else {
    patched = patched.replace(
      'transport.connect(createHMRHandler(handleMessage));',
      '/* HMR disabled */'
    );
  }

  return patched.replace(
    'setupForwardConsoleHandler(transport, forwardConsole);',
    '/* HMR disabled */'
  );
}
