export type UploadDestination = { key: string; label: string; href: string; replace?: boolean; batchId?: string; selectionIndex?: number };
export type MediaUploadOptions = { destination?: UploadDestination; folderId?: string | null };
