/** `silent` uploads run without opening the upload manager; the destination reports its own progress. */
export type UploadDestination = {
  key: string;
  label: string;
  href: string;
  replace?: boolean;
  batchId?: string;
  selectionIndex?: number;
  silent?: boolean;
};
export type MediaUploadOptions = { destination?: UploadDestination; folderId?: string | null };
/** File management lives in Foundry; uploads without a narrower destination land in My Files there. */
export const MY_FILES_DESTINATION: UploadDestination = {
  key: "my-files:root",
  label: "My Files",
  href: "/workspace/files"
};
