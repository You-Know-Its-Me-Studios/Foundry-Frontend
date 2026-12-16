import React, { useRef, useState } from "react";
import { useApp } from "../../app/state";
import {
  createStudioDirectUpload,
  deleteStudioVideo,
  syncStudioUpload,
  updateStudioVideo,
  uploadVideoFileResumable,
  type CreatorVideoItem,
  type VideoAccessMode,
  type VideoCategory,
  type VideoVisibility,
} from "../api";

export interface VideoUploadFormState {
  title: string;
  description: string;
  category: VideoCategory;
  visibility: VideoVisibility;
  accessMode: VideoAccessMode;
  ticketPriceDollars: string;
  membersIncluded: boolean;
  tags: string;
  linkedGameSlug: string;
  linkedProductId: string;
}

export interface VideoEditDraftState {
  title: string;
  description: string;
  category: VideoCategory;
  visibility: VideoVisibility;
  accessMode: VideoAccessMode;
  ticketPriceDollars: string;
  membersIncluded: boolean;
}

export function useStudioVideos(load: (opts?: { background?: boolean }) => Promise<void>) {
  const { toast } = useApp();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadForm, setUploadForm] = useState<VideoUploadFormState>({
    title: "",
    description: "",
    category: "devlog",
    visibility: "public",
    accessMode: "free",
    ticketPriceDollars: "5",
    membersIncluded: true,
    tags: "",
    linkedGameSlug: "",
    linkedProductId: "",
  });
  const [uploading, setUploading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [pendingDeleteVideo, setPendingDeleteVideo] = useState<CreatorVideoItem | null>(null);
  const [editDraft, setEditDraft] = useState<VideoEditDraftState>({
    title: "",
    description: "",
    category: "devlog",
    visibility: "public",
    accessMode: "free",
    ticketPriceDollars: "5",
    membersIncluded: true,
  });

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      toast?.("Choose a video file to upload.");
      return;
    }
    if (!uploadForm.title.trim()) {
      toast?.("Enter a video title.");
      return;
    }
    setUploading(true);
    setUploadPercent(0);

    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const tags = uploadForm.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 8);
      const ticketPriceCents =
        uploadForm.accessMode === "ticket"
          ? Math.round((Number(uploadForm.ticketPriceDollars) || 0) * 100)
          : null;
      if (
        uploadForm.accessMode === "ticket" &&
        (!ticketPriceCents || ticketPriceCents < 300 || ticketPriceCents > 50_000)
      ) {
        toast?.("Ticketed workshops require a price between $3 and $500.");
        setUploading(false);
        return;
      }
      const created = await createStudioDirectUpload({
        title: uploadForm.title.trim(),
        description: uploadForm.description.trim(),
        category: uploadForm.category,
        visibility: uploadForm.visibility,
        accessMode: uploadForm.accessMode,
        ...(uploadForm.accessMode === "ticket" ? { ticketPriceCents } : {}),
        membersIncluded: uploadForm.membersIncluded,
        tags,
        linkedGameSlug: uploadForm.linkedGameSlug || null,
        linkedProductId: uploadForm.linkedProductId || null,
      });

      await uploadVideoFileResumable(
        created.uploadUrl,
        selectedFile,
        (pct) => setUploadPercent(pct),
        controller.signal,
      );

      await syncStudioUpload(created.video.id).catch(() => undefined);
      setSelectedFile(null);
      setUploadForm({
        title: "",
        description: "",
        category: "devlog",
        visibility: "public",
        accessMode: "free",
        ticketPriceDollars: "5",
        membersIncluded: true,
        tags: "",
        linkedGameSlug: "",
        linkedProductId: "",
      });
      toast?.("Upload complete. Video is processing and will appear on your channel shortly.");
      await load();
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Video upload failed.");
    } finally {
      abortRef.current = null;
      setUploading(false);
    }
  }

  function startEditVideo(v: CreatorVideoItem) {
    setEditingVideoId(v.id);
    setEditDraft({
      title: v.title,
      description: v.description,
      category: v.category,
      visibility: v.visibility,
      accessMode: v.accessMode ?? "free",
      ticketPriceDollars: v.ticketPriceCents ? String(Math.round(v.ticketPriceCents / 100)) : "5",
      membersIncluded: v.membersIncluded ?? true,
    });
  }

  async function handleSaveVideoEdit(e: React.FormEvent, videoId: string) {
    e.preventDefault();
    const ticketPriceCents =
      editDraft.accessMode === "ticket"
        ? Math.round((Number(editDraft.ticketPriceDollars) || 0) * 100)
        : null;
    if (
      editDraft.accessMode === "ticket" &&
      (!ticketPriceCents || ticketPriceCents < 300 || ticketPriceCents > 50_000)
    ) {
      toast?.("Ticketed workshops require a price between $3 and $500.");
      return;
    }
    try {
      await updateStudioVideo(videoId, {
        title: editDraft.title,
        description: editDraft.description,
        category: editDraft.category,
        visibility: editDraft.visibility,
        accessMode: editDraft.accessMode,
        ticketPriceCents,
        membersIncluded: editDraft.membersIncluded,
      });
      setEditingVideoId(null);
      toast?.("Video updated.");
      await load();
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not save video changes.");
    }
  }

  async function handleDeleteVideo(videoId: string) {
    await deleteStudioVideo(videoId);
    if (editingVideoId === videoId) setEditingVideoId(null);
    toast?.("Video deleted.");
    await load();
  }

  async function handleSyncVideo(videoId: string) {
    try {
      await syncStudioUpload(videoId);
      await load();
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not refresh video status.");
    }
  }

  return {
    selectedFile,
    setSelectedFile,
    uploadForm,
    setUploadForm,
    uploading,
    uploadPercent,
    abortRef,
    editingVideoId,
    setEditingVideoId,
    pendingDeleteVideo,
    setPendingDeleteVideo,
    editDraft,
    setEditDraft,
    handleUpload,
    startEditVideo,
    handleSaveVideoEdit,
    handleDeleteVideo,
    handleSyncVideo,
  };
}
