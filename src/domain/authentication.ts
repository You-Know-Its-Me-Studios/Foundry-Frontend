export function safeAuthenticationDestination(
  value: string | null | undefined,
) {
  return value?.startsWith("/") &&
    value.length <= 2048 &&
    !value.startsWith("//") &&
    !/[\\\u0000-\u0020\u007f]/.test(value) &&
    !value.startsWith("/sign-in")
    ? value
    : "/workspace";
}
