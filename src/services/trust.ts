import { request } from "./api";

export type BuiltWithProduct = { id: string; title: string; summary: string; storefrontId: string };
export type PackageEntry = { path: string; size: number; kind: "text" | "image" | "other" };
export type PackagePreview = {
  fileId: string;
  name: string;
  platform: string;
  size: number;
  version: string;
  generatedAt: string;
  fileCount: number;
  totalSize: number;
  extensions: { extension: string; files: number; size: number }[];
  otherExtensions: number;
  readme: { path: string; truncated: boolean; text?: string } | null;
  /** Setup excerpt from the package's QUICKSTART, INSTALL, README or SKILL file (coding assistant tools only). */
  quickStart?: { path: string; text: string };
  entries?: PackageEntry[];
};
export type Graduate = {
  person: { id: string; name: string; slug?: string; headline?: string; avatarMediaId?: string };
  projects: { id: string; name: string }[];
};

const segment = encodeURIComponent;
export const trustApi = {
  projectProducts: (projectId: string) =>
    request<{ items: BuiltWithProduct[] }>(`/trust/projects/${segment(projectId)}/built-with`),
  productProjects: (productId: string) =>
    request<{ total: number; items: { id: string; name: string; tagline: string }[] }>(
      `/trust/products/${segment(productId)}/projects`
    ),
  graduates: (courseId: string) =>
    request<{ total: number; items: Graduate[] }>(`/trust/courses/${segment(courseId)}/graduates`),
  graduate: (courseId: string) =>
    request<{ completed: boolean; showAsGraduate: boolean }>(
      `/trust/courses/${segment(courseId)}/graduate`
    ),
  setGraduate: (courseId: string, show: boolean) =>
    request<{ showAsGraduate: boolean }>(`/trust/courses/${segment(courseId)}/graduate`, "PUT", {
      show
    }),
  packagePreviews: (productId: string) =>
    request<{ packages: PackagePreview[] }>(
      `/marketplace/products/${segment(productId)}/package-preview`
    ),
  packageContents: (productId: string, fileId: string) =>
    request<PackagePreview>(
      `/marketplace/products/${segment(productId)}/package-preview/${segment(fileId)}`
    ),
  setPackagePreview: (fileId: string, enabled: boolean) =>
    request<{ fileId: string; enabled: boolean }>(
      `/marketplace/files/${segment(fileId)}/package-preview`,
      "PUT",
      { enabled }
    )
};
