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
      "alloy.joinfoundry.xyz",
      "admin.joinfoundry.xyz",
      "status.joinfoundry.xyz",
    ].includes(host)
  );
}
