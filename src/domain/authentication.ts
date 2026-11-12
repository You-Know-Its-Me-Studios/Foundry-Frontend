import { safeApplicationDestination, type Application } from "./application";
export function safeAuthenticationDestination(
  value: string | null | undefined,
  application: Application = "foundry"
) {
  return safeApplicationDestination(value, application);
}
