/** Platform hosts render Foundry; other attached hosts render a public portfolio. */
export function isFoundryHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    [
      "localhost",
      "127.0.0.1",
      "[::1]",
      "joinfoundry.xyz",
      "www.joinfoundry.xyz",
    ].includes(host) ||
    host.endsWith(".netlify.app") ||
    host.endsWith(".workers.dev")
  );
}
