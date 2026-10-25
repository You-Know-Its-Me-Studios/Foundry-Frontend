import { LiveInformation } from "./LiveInformation";
export function Information({ page }: { page: string }) {
  return <LiveInformation page={page} />;
}
export function Help() {
  return <LiveInformation page="help" />;
}
