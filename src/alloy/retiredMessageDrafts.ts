// Only the two historical Alloy message-draft families are retired. Delivery outboxes,
// deliberate Workbench saves, Hub setup state and unrelated storage stay intact.
export function removeRetiredMessageDrafts(
  storage: Pick<Storage, "length" | "key" | "removeItem">
) {
  const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index));
  for (const key of keys)
    if (key && /^foundry:alloy:(?:draft|new-conversation):[^:]+:[^:]+$/.test(key))
      storage.removeItem(key);
}
