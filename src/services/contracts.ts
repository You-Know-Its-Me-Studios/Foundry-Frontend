import type { Application, ApplicationInput, SavedSearch, ExpressionOfInterest, CollaborationTerms, Conversation, Id, Invitation, InvitationInput, MediaAttachment, Milestone, Offer, OfferInput, Page, PeopleFilters, Profile, ProgressUpdate, Project, ProjectFilters, ProjectInput, Report, Role, RoleInput, ViewData } from "../domain/models";

export interface FoundryServices {
  view(signal?: AbortSignal): Promise<ViewData>;

  catalog: {
    projects(filters?: ProjectFilters): Promise<Page<Project>>;
    people(filters?: PeopleFilters): Promise<Page<Profile>>;
  };
  profiles: {
    update(input: Partial<Profile>): Promise<Profile>;
    block(personId: Id, blocked: boolean): Promise<void>;
  };
  projects: {
    save(
      input: ProjectInput,
      roles: RoleInput[],
      id?: Id,
      advanceTo?: number,
      expectedRevision?: number
    ): Promise<Project>;
    publish(id: Id): Promise<Project>;
    setRecruitment(id: Id, state: Project["recruitment"]): Promise<void>;
    archive(id: Id): Promise<void>;
    /** Deletes an unpublished private draft with no other members or recruitment activity. */
    deleteDraft(id: Id): Promise<void>;
    setRoleStatus(id: Id, state: Role["status"]): Promise<void>;
    updateTerms(id: Id, terms: CollaborationTerms): Promise<void>;
  };
  recruitment: {
    expressInterest(input: { projectId: Id; message: string }): Promise<ExpressionOfInterest>;
    reviewInterest(id: Id, action: "reviewed" | "withdrawn"): Promise<void>;
    apply(input: ApplicationInput): Promise<Application>;
    review(id: Id, status: "shortlisted" | "declined"): Promise<void>;
    withdraw(id: Id): Promise<void>;
    invite(input: InvitationInput): Promise<Invitation>;
    respondInvitation(id: Id, accept: boolean): Promise<Conversation | undefined>;
    offer(input: OfferInput, reviseId?: Id): Promise<Offer>;
    respondOffer(
      id: Id,
      revision: number,
      action: "accept" | "decline" | "changes",
      note?: string
    ): Promise<void>;
    withdrawOffer(id: Id): Promise<void>;
  };
  progress: {
    saveUpdate(
      projectId: Id,
      input: Pick<ProgressUpdate, "title" | "body" | "status">,
      id?: Id
    ): Promise<ProgressUpdate>;
    milestone(
      projectId: Id,
      input: Pick<Milestone, "title" | "dueAt" | "status">,
      id?: Id
    ): Promise<void>;
  };
  messaging: {
    start(projectId: Id, personId: Id, roleId?: Id): Promise<Conversation>;
  };
  library: {
    saveSearch(input: {
      kind: "projects" | "people";
      name: string;
      query: string;
    }): Promise<SavedSearch>;
    removeSearch(id: Id): Promise<void>;
    save(kind: "project" | "person", targetId: Id, saved: boolean): Promise<void>;
  };
  notifications: { read(id: Id): Promise<void>; readAll(ids: Id[]): Promise<void> };
  media: {
    upload(
      file: File,
      options?: import("../domain/uploads").MediaUploadOptions
    ): Promise<MediaAttachment>;
    url(id: Id): Promise<string>;
    status(id: Id, signal?: AbortSignal): Promise<MediaAttachment>;
    retryValidation(id: Id): Promise<MediaAttachment>;
    remove(id: Id): Promise<void>;
  };
  moderation: {
    report(input: Pick<Report, "kind" | "targetId" | "reason" | "details">): Promise<Report>;
  };
}
