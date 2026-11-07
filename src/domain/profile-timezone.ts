export function profileTimeZoneLabel(
  zone: string,
  at = new Date(),
): string | undefined {
  if (!zone || zone === "Not shared") return;
  try {
    const offset = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      timeZoneName: "longOffset",
    })
      .formatToParts(at)
      .find((part) => part.type === "timeZoneName")
      ?.value.replace("GMT", "UTC");
    return offset ? `${zone} (${offset})` : undefined;
  } catch {
    return;
  }
}
export const profileTimeZones = ["UTC", ...Intl.supportedValuesOf("timeZone")];
