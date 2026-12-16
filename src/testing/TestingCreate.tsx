import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { ArrowLeft, Check, Eye, Plus, ShieldCheck, Trash, Warning } from "@/components/icons";
import { useApp, usePerson } from "../app/state";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { ContentLoading, ErrorBox, Field, Modal, PageHead } from "../components/ui";
import {
  RECORDING_REQUIREMENT_LABELS,
  SCENARIO_EVIDENCE_TYPE_LABELS,
  SCENARIO_RESPONSE_TYPE_LABELS,
  TESTING_LIMITS,
  WEB_DEVICE_TARGET_LABELS,
  formatCents,
  testingApi,
  type AlloyHubOption,
  type GlintGameOption,
  type MinTesterTier,
  type MyProjectOption,
  type SaveDraftTestRequestInput,
  type ScenarioEvidenceType,
  type ScenarioResponseType,
  type TestRecordingRequirement,
  type TestTargetKind,
  type TestVisibility,
  type TesterTier,
  type TestingConfigResponse,
  type WebDeviceTarget
} from "../services/testing";
import "./testing.css";

type ScenarioDraft = {
  id: string;
  title: string;
  instructions: string;
  expectedOutcome: string;
  required: boolean;
  responseType: ScenarioResponseType;
  minChars: number;
  maxChars: string;
  evidenceType: ScenarioEvidenceType;
};

type ScreenerDraft = {
  id: string;
  prompt: string;
  options: string[];
  acceptedOptionIndexes: number[];
};

function createEmptyScreener(index: number): ScreenerDraft {
  return {
    id: `sq_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 5)}`,
    prompt: "",
    options: ["", ""],
    acceptedOptionIndexes: [0]
  };
}

function bumpVersionLabel(raw: string): string {
  const match = raw.trim().match(/^(.*?)(\d+)$/);
  if (!match) return raw.trim() ? `${raw.trim()}-next` : "0.2.0";
  return `${match[1]}${Number(match[2]) + 1}`;
}

const TARGET_CHOICES: Array<{ id: TestTargetKind; label: string; hint: string }> = [
  { id: "glint", label: "Glint Build", hint: "Draft or published HTML5/WebGL with verified playtime" },
  { id: "web", label: "Web URL", hint: "Staging or production web app" },
  { id: "testflight", label: "TestFlight URL", hint: "iOS TestFlight public link" },
  { id: "apk", label: "Android APK", hint: "Scanned by Package X-Ray before download" },
  { id: "desktop_zip", label: "Desktop ZIP", hint: "Windows/macOS/Linux archive via Package X-Ray" }
];

const WEB_DEVICE_OPTIONS: readonly WebDeviceTarget[] = ["mobile", "desktop", "either"];

function createEmptyScenario(index: number): ScenarioDraft {
  return {
    id: `sc_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 6)}`,
    title: "",
    instructions: "",
    expectedOutcome: "",
    required: true,
    responseType: "verdict",
    minChars: TESTING_LIMITS.defaultTaskMinChars,
    maxChars: "",
    evidenceType: "none"
  };
}

function isCreatorTrustedOrAbove(tier: TesterTier | null): boolean {
  return tier === "trusted" || tier === "verified";
}

function allowedMinTiers(bountyCents: number, creatorTier: TesterTier | null): MinTesterTier[] {
  if (bountyCents === 0) {
    return isCreatorTrustedOrAbove(creatorTier) ? ["open", "trusted"] : ["open"];
  }
  if (bountyCents < 1000) {
    return ["trusted"];
  }
  return ["trusted", "verified"];
}

function applyProjectPrefill(
  project: MyProjectOption,
  current: { instructions: string; targetKind: TestTargetKind; targetUrl: string }
) {
  const milestone = project.nextMilestone.trim();
  const stageLabel = project.stage ? project.stage.replace(/[-_]+/g, " ").trim() : "";
  const formattedStage = stageLabel
    ? stageLabel.charAt(0).toUpperCase() + stageLabel.slice(1)
    : "";
  const versionLabel =
    milestone && milestone.length <= 40
      ? milestone
      : formattedStage && formattedStage.length <= 40
        ? formattedStage
        : "0.1.0";
  const instructions = current.instructions.trim()
    ? current.instructions
    : [milestone ? `Milestone: ${milestone}` : "", project.tagline || ""]
        .filter(Boolean)
        .join("\n\n");
  const targetUrl =
    current.targetKind === "web" && !current.targetUrl.trim() && project.previewUrl
      ? project.previewUrl
      : current.targetUrl;
  return {
    title: project.name,
    versionLabel,
    instructions,
    targetUrl
  };
}

export function TestingCreate() {
  const person = usePerson();
  const { toast } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();

  const initialHubId = params.get("hubId") || "";
  const initialGlintGameId = params.get("glintGameId") || "";
  const initialProjectId = params.get("projectId") || "";
  const cloneId = params.get("clone") || "";
  const initialDraftId = params.get("draft") || "";

  const [config, setConfig] = useState<TestingConfigResponse | null>(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [glintGames, setGlintGames] = useState<GlintGameOption[]>([]);
  const [alloyHubs, setAlloyHubs] = useState<AlloyHubOption[]>([]);
  const [myProjects, setMyProjects] = useState<MyProjectOption[]>([]);
  const [creatorTier, setCreatorTier] = useState<TesterTier | null>(null);
  const [paidTestingBanned, setPaidTestingBanned] = useState(false);
  const [clonedFromTitle, setClonedFromTitle] = useState<string | null>(null);
  const [draftId, setDraftId] = useState<string | null>(initialDraftId || null);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState(initialProjectId);
  const initialProjectAppliedRef = useRef(false);
  const lastSavedDraftIdRef = useRef<string | null>(null);

  const [targetKind, setTargetKind] = useState<TestTargetKind>(initialGlintGameId ? "glint" : "web");
  const [webDeviceTarget, setWebDeviceTarget] = useState<WebDeviceTarget>("desktop");
  const [gameId, setGameId] = useState(initialGlintGameId);
  const [targetUrl, setTargetUrl] = useState("");
  const [buildFile, setBuildFile] = useState<File | null>(null);

  const [title, setTitle] = useState("");
  const [versionLabel, setVersionLabel] = useState("0.1.0");
  const [instructions, setInstructions] = useState("");
  const [minTestMinutes, setMinTestMinutes] = useState<number>(TESTING_LIMITS.defaultMinTestMinutes);
  const [recordingRequirement, setRecordingRequirement] =
    useState<TestRecordingRequirement>("optional");
  const [sequentialTasks, setSequentialTasks] = useState(false);
  const [knownIssuesText, setKnownIssuesText] = useState("");
  const [slotCredentialsText, setSlotCredentialsText] = useState("");
  const [screenerQuestions, setScreenerQuestions] = useState<ScreenerDraft[]>([]);
  const [benchEarlyAccess, setBenchEarlyAccess] = useState(false);
  const [showTesterPreview, setShowTesterPreview] = useState(false);
  const [scenarios, setScenarios] = useState<ScenarioDraft[]>(() => [
    createEmptyScenario(1),
    createEmptyScenario(2)
  ]);

  const [pricingMode, setPricingMode] = useState<"free" | "paid">("free");
  const [bountyDollars, setBountyDollars] = useState("10");
  const [totalSlots, setTotalSlots] = useState(5);
  const [minTesterTier, setMinTesterTier] = useState<MinTesterTier>("open");
  const [claimTtlHours, setClaimTtlHours] = useState<12 | 24 | 48 | 72>(24);
  const [durationDays, setDurationDays] = useState(14);
  const [minGlintMinutes, setMinGlintMinutes] = useState(5);
  const [visibility, setVisibility] = useState<TestVisibility>("public");
  const [initialInviteCodeCount, setInitialInviteCodeCount] = useState(5);
  const [alloyHubId, setAlloyHubId] = useState(initialHubId);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<Error | string>();

  useEffect(() => {
    document.title = "Post a Test Request · UX Testing";
  }, []);

  useEffect(() => {
    if (initialDraftId && initialDraftId === lastSavedDraftIdRef.current) {
      return;
    }
    const controller = new AbortController();
    setConfigLoading(true);
    const sourceId = initialDraftId || cloneId;
    Promise.all([
      testingApi.config(controller.signal).catch(() => null),
      person ? testingApi.listMyGlintGames(controller.signal) : Promise.resolve([]),
      person ? testingApi.listMyAlloyHubs(controller.signal) : Promise.resolve([]),
      person ? testingApi.listMyProjects(controller.signal) : Promise.resolve([]),
      person
        ? testingApi
            .reputation(person.id, controller.signal)
            .then(res => res.reputation.tier)
            .catch(() => null)
        : Promise.resolve(null),
      person ? testingApi.me(controller.signal).catch(() => null) : Promise.resolve(null),
      person && sourceId ? testingApi.get(sourceId, controller.signal).catch(() => null) : Promise.resolve(null)
    ]).then(([cfg, games, hubs, projects, tier, me, loaded]) => {
      if (controller.signal.aborted) return;
      setConfig(cfg);
      setGlintGames(games);
      setAlloyHubs(hubs);
      setMyProjects(projects);
      setCreatorTier(tier ?? me?.reputation?.tier ?? null);
      setPaidTestingBanned(Boolean(me?.paidTestingBanned));
      if (loaded?.request) {
        const src = loaded.request;
        const isResumingDraft = Boolean(initialDraftId && src.status === "draft");
        if (isResumingDraft) {
          setDraftId(src.id);
          setDraftSavedAt(src.updatedAt);
          setClonedFromTitle(null);
        } else if (cloneId) {
          setClonedFromTitle(src.title);
        }
        setTargetKind(src.targetKind);
        if (src.webDeviceTarget) setWebDeviceTarget(src.webDeviceTarget);
        if (src.gameId) setGameId(src.gameId);
        if (src.targetUrl) setTargetUrl(src.targetUrl);
        if (src.projectId) setSelectedProjectId(src.projectId);
        setTitle(isResumingDraft && src.title === "Untitled Test Draft" ? "" : src.title);
        setVersionLabel(isResumingDraft ? src.versionLabel || "0.1.0" : bumpVersionLabel(src.versionLabel));
        setInstructions(src.instructions);
        setMinTestMinutes(src.minTestMinutes ?? 0);
        setRecordingRequirement(src.recordingRequirement || "optional");
        setSequentialTasks(Boolean(src.sequentialTasks));
        setKnownIssuesText((src.knownIssues || []).join("\n"));
        if (loaded.creatorSlotCredentials?.length) {
          setSlotCredentialsText(loaded.creatorSlotCredentials.join("\n"));
        }
        if (loaded.creatorScreenerQuestions?.length) {
          setScreenerQuestions(
            loaded.creatorScreenerQuestions.map(q => ({
              id: q.id,
              prompt: q.prompt,
              options: [...q.options],
              acceptedOptionIndexes: [...q.acceptedOptionIndexes]
            }))
          );
        }
        setBenchEarlyAccess(Boolean(src.benchEarlyAccess));
        if (src.scenarios.length > 0) {
          const restored: ScenarioDraft[] = src.scenarios.map(s => ({
            id: s.id,
            title: s.title,
            instructions: s.instructions,
            expectedOutcome: s.expectedOutcome || "",
            required: s.required,
            responseType: s.responseType,
            minChars: s.minChars,
            maxChars: s.maxChars ? String(s.maxChars) : "",
            evidenceType: s.evidenceType
          }));
          while (restored.length < TESTING_LIMITS.minScenarios) {
            restored.push(createEmptyScenario(restored.length + 1));
          }
          setScenarios(restored);
        }
        setTotalSlots(src.totalSlots);
        if (src.bountyPerTesterCents > 0) {
          setPricingMode("paid");
          setBountyDollars(String(Math.round(src.bountyPerTesterCents / 100)));
        } else {
          setPricingMode("free");
        }
        setMinTesterTier(src.minTesterTier);
        setClaimTtlHours(src.claimTtlHours);
        setMinGlintMinutes(Math.max(3, Math.round(src.minGlintSeconds / 60)));
        setVisibility(src.visibility);
        if (src.alloyHubId) setAlloyHubId(src.alloyHubId);
      } else if (initialProjectId && !initialProjectAppliedRef.current) {
        const matched = projects.find(p => p.id === initialProjectId);
        if (matched) {
          initialProjectAppliedRef.current = true;
          const filled = applyProjectPrefill(matched, {
            instructions: "",
            targetKind: initialGlintGameId ? "glint" : "web",
            targetUrl: ""
          });
          setSelectedProjectId(matched.id);
          setTitle(filled.title);
          setVersionLabel(filled.versionLabel);
          setInstructions(filled.instructions);
          if (filled.targetUrl) setTargetUrl(filled.targetUrl);
        }
      }
      setConfigLoading(false);
    });
    return () => controller.abort();
  }, [person, cloneId, initialDraftId, initialProjectId, initialGlintGameId]);

  const bountyPerTesterCents = useMemo(() => {
    if (pricingMode === "free") return 0;
    const parsed = Number(bountyDollars);
    if (!Number.isFinite(parsed) || parsed <= 0) return 0;
    return Math.round(parsed * 100);
  }, [pricingMode, bountyDollars]);

  const totalBudgetCents = bountyPerTesterCents * totalSlots;
  const permittedTiers = useMemo(
    () => allowedMinTiers(bountyPerTesterCents, creatorTier),
    [bountyPerTesterCents, creatorTier]
  );

  useEffect(() => {
    if (!permittedTiers.includes(minTesterTier)) {
      setMinTesterTier(permittedTiers[0] || "open");
    }
  }, [permittedTiers, minTesterTier]);

  const paidEnabled = config?.paidEnabled === true;

  function updateScenario(index: number, patch: Partial<ScenarioDraft>) {
    setScenarios(prev => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  const handleSelectProject = useCallback(
    (nextProjectId: string) => {
      setSelectedProjectId(nextProjectId);
      if (!nextProjectId) return;
      const project = myProjects.find(item => item.id === nextProjectId);
      if (!project) return;
      const filled = applyProjectPrefill(project, {
        instructions,
        targetKind,
        targetUrl
      });
      setTitle(filled.title);
      setVersionLabel(filled.versionLabel);
      setInstructions(filled.instructions);
      if (filled.targetUrl !== targetUrl) setTargetUrl(filled.targetUrl);
    },
    [myProjects, instructions, targetKind, targetUrl]
  );

  async function handleSaveDraft() {
    if (savingDraft || submitting) return;
    setError(undefined);
    setSavingDraft(true);

    const draftScenarios = scenarios
      .map(s => {
        const minChars = Math.max(
          TESTING_LIMITS.minTaskCharsFloor,
          Math.min(2000, Math.round(Number(s.minChars) || TESTING_LIMITS.defaultTaskMinChars))
        );
        const parsedMax = s.maxChars.trim() ? Math.round(Number(s.maxChars)) : undefined;
        return {
          title: s.title.trim(),
          instructions: s.instructions.trim(),
          ...(s.expectedOutcome.trim() ? { expectedOutcome: s.expectedOutcome.trim() } : {}),
          required: s.required,
          responseType: s.responseType,
          minChars,
          ...(parsedMax !== undefined && Number.isFinite(parsedMax) && parsedMax >= minChars
            ? { maxChars: parsedMax }
            : {}),
          evidenceType: s.evidenceType
        };
      })
      .filter(s => s.title || s.instructions || s.expectedOutcome);

    const draftScreeners = screenerQuestions
      .map(q => ({
        prompt: q.prompt.trim(),
        options: q.options.map(opt => opt.trim()),
        acceptedOptionIndexes: q.acceptedOptionIndexes
      }))
      .filter(q => q.prompt || q.options.some(Boolean));

    const knownIssues = knownIssuesText
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(Boolean)
      .slice(0, TESTING_LIMITS.maxKnownIssues);

    const slotCredentials = slotCredentialsText
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(Boolean)
      .slice(0, TESTING_LIMITS.maxSlotCredentials);

    const payload: SaveDraftTestRequestInput = {
      title: title.trim(),
      versionLabel: versionLabel.trim() || "0.1.0",
      targetKind,
      ...(targetKind === "web" ? { webDeviceTarget } : {}),
      ...(targetKind === "glint" && gameId.trim() ? { gameId: gameId.trim() } : {}),
      ...((targetKind === "web" || targetKind === "testflight") && targetUrl.trim()
        ? { targetUrl: targetUrl.trim() }
        : {}),
      instructions: instructions.trim(),
      scenarios: draftScenarios,
      sequentialTasks,
      screenerQuestions: draftScreeners,
      knownIssues,
      slotCredentials,
      benchEarlyAccess,
      totalSlots,
      bountyPerTesterCents,
      minTesterTier,
      claimTtlHours,
      minTestMinutes,
      durationDays,
      minGlintSeconds: minGlintMinutes * 60,
      recordingRequirement,
      visibility,
      ...(visibility === "invite_only" ? { initialInviteCodeCount } : {}),
      ...(alloyHubId.trim() ? { alloyHubId: alloyHubId.trim() } : {}),
      ...(selectedProjectId.trim() ? { projectId: selectedProjectId.trim() } : {})
    };

    try {
      const saved = draftId
        ? await testingApi.updateDraft(draftId, payload)
        : await testingApi.saveDraft(payload);
      lastSavedDraftIdRef.current = saved.request.id;
      setDraftId(saved.request.id);
      setDraftSavedAt(saved.request.updatedAt || new Date().toISOString());
      if (params.get("draft") !== saved.request.id) {
        navigate(`/testing/new?draft=${encodeURIComponent(saved.request.id)}`, { replace: true });
      }
      toast("Playtest draft saved. Resume anytime from My Tests.");
    } catch (err) {
      setError(err instanceof Error ? err : "Could not save draft.");
    } finally {
      setSavingDraft(false);
    }
  }

  async function handleCreateSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setError(undefined);

    if (pricingMode === "paid") {
      if (!paidEnabled) {
        setError("Paid tests are currently unavailable. You can still post a free ($0) test.");
        return;
      }
      if (paidTestingBanned) {
        setError(
          "Your account is permanently banned from creating paid tests under the One-Strike Rule. You can still post a Free ($0) test."
        );
        return;
      }
      if (
        bountyPerTesterCents < TESTING_LIMITS.minBountyCents ||
        bountyPerTesterCents > TESTING_LIMITS.maxBountyCents
      ) {
        setError("Paid tests must be between $3.00 and $500.00 per tester.");
        return;
      }
    }

    if ((targetKind === "apk" || targetKind === "desktop_zip") && !buildFile) {
      setError(`Upload your ${targetKind === "apk" ? "APK" : "ZIP"} build file before publishing.`);
      return;
    }

    const cleanedScenarios = scenarios
      .map(s => {
        const minChars = Math.max(
          TESTING_LIMITS.minTaskCharsFloor,
          Math.min(2000, Math.round(Number(s.minChars) || TESTING_LIMITS.defaultTaskMinChars))
        );
        const parsedMax = s.maxChars.trim() ? Math.round(Number(s.maxChars)) : undefined;
        return {
          title: s.title.trim(),
          instructions: s.instructions.trim(),
          ...(s.expectedOutcome.trim() ? { expectedOutcome: s.expectedOutcome.trim() } : {}),
          required: s.required,
          responseType: s.responseType,
          minChars,
          ...(parsedMax !== undefined && Number.isFinite(parsedMax) ? { maxChars: parsedMax } : {}),
          evidenceType: s.evidenceType
        };
      })
      .filter(s => s.title || s.instructions);

    if (
      cleanedScenarios.length < TESTING_LIMITS.minScenarios ||
      cleanedScenarios.length > TESTING_LIMITS.maxScenarios
    ) {
      setError(`Add between ${TESTING_LIMITS.minScenarios} and ${TESTING_LIMITS.maxScenarios} test tasks.`);
      return;
    }

    const requiredCount = cleanedScenarios.filter(s => s.required).length;
    if (requiredCount < 1) {
      setError("Mark at least one task as required.");
      return;
    }
    if (pricingMode === "paid" && requiredCount < 2) {
      setError("Paid tests need at least 2 required tasks so partial report previews mask unpaid answers.");
      return;
    }

    for (let i = 0; i < cleanedScenarios.length; i++) {
      const task = cleanedScenarios[i];
      if (task.maxChars !== undefined && task.maxChars < task.minChars) {
        setError(`Task ${i + 1}: Max characters must be greater than or equal to min characters.`);
        return;
      }
    }

    const cleanedScreeners: Array<{
      prompt: string;
      options: string[];
      acceptedOptionIndexes: number[];
    }> = [];
    for (let i = 0; i < screenerQuestions.length; i++) {
      const q = screenerQuestions[i];
      const prompt = q.prompt.trim();
      const nonEmptyPairs = q.options
        .map((opt, idx) => ({ text: opt.trim(), accepted: q.acceptedOptionIndexes.includes(idx) }))
        .filter(item => item.text.length > 0);
      if (!prompt && nonEmptyPairs.length === 0) continue;
      if (prompt.length < 5) {
        setError(`Screener Question ${i + 1}: prompt needs at least 5 characters.`);
        return;
      }
      if (nonEmptyPairs.length < 2) {
        setError(`Screener Question ${i + 1}: add at least 2 answer choices.`);
        return;
      }
      const acceptedIndexes = nonEmptyPairs
        .map((item, idx) => (item.accepted ? idx : -1))
        .filter(idx => idx >= 0);
      if (acceptedIndexes.length === 0) {
        setError(`Screener Question ${i + 1}: mark at least 1 qualifying answer.`);
        return;
      }
      cleanedScreeners.push({
        prompt,
        options: nonEmptyPairs.map(item => item.text),
        acceptedOptionIndexes: acceptedIndexes
      });
    }

    const knownIssues = knownIssuesText
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(line => line.length >= 3)
      .slice(0, TESTING_LIMITS.maxKnownIssues);

    const slotCredentials = slotCredentialsText
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(line => line.length >= 3)
      .slice(0, TESTING_LIMITS.maxSlotCredentials);

    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        versionLabel: versionLabel.trim() || "0.1.0",
        targetKind,
        ...(targetKind === "web" ? { webDeviceTarget } : {}),
        ...(targetKind === "glint" ? { gameId: gameId.trim() } : {}),
        ...(targetKind === "web" || targetKind === "testflight" ? { targetUrl: targetUrl.trim() } : {}),
        instructions: instructions.trim(),
        scenarios: cleanedScenarios,
        sequentialTasks,
        ...(cleanedScreeners.length ? { screenerQuestions: cleanedScreeners } : {}),
        ...(knownIssues.length ? { knownIssues } : {}),
        ...(slotCredentials.length ? { slotCredentials } : {}),
        benchEarlyAccess,
        totalSlots,
        bountyPerTesterCents,
        minTesterTier,
        claimTtlHours,
        minTestMinutes,
        durationDays,
        minGlintSeconds: minGlintMinutes * 60,
        recordingRequirement,
        visibility,
        ...(visibility === "invite_only" ? { initialInviteCodeCount } : {}),
        ...(alloyHubId.trim() ? { alloyHubId: alloyHubId.trim() } : {}),
        ...(selectedProjectId.trim() ? { projectId: selectedProjectId.trim() } : {})
      };

      const created = draftId
        ? await testingApi.publishDraft(draftId, payload)
        : await testingApi.create(payload);

      let latestRequest = created.request;
      if ((targetKind === "apk" || targetKind === "desktop_zip") && buildFile) {
        const uploaded = await testingApi.uploadBuild(latestRequest.id, buildFile);
        latestRequest = uploaded.request;
      }

      navigate(`/testing/manage/${latestRequest.id}`);
    } catch (err) {
      setError(err instanceof Error ? err : "Could not create test request.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!person) {
    const nextUrl = encodeURIComponent(`${location.pathname}${location.search}`);
    return (
      <PageFrame>
        <div className="testing-root">
          <PageHead
            eyebrow="UX Testing"
            title="Post a Test Request"
            body="Sign in with a verified Foundry account to post a $0 community test or a paid direct-to-tester campaign."
          />
          <section className="testing-panel">
            <div className="testing-row">
              <Link className="button" to={`/sign-in?next=${nextUrl}`}>
                Sign In
              </Link>
              <Link className="button subtle" to={`/register?next=${nextUrl}`}>
                Create Account
              </Link>
              <Link className="text-link" to="/testing">
                Back to Open Tests
              </Link>
            </div>
          </section>
        </div>
      </PageFrame>
    );
  }

  return (
    <PageFrame>
      <div className="testing-root">
        <PageHead
          eyebrow="UX Testing"
          title="Post a Test Request"
          body="Set tasks, target platform, and payout."
          actions={
            <div className="testing-row">
              <button
                type="button"
                className="button subtle small"
                disabled={savingDraft || submitting || configLoading}
                onClick={() => void handleSaveDraft()}
              >
                {savingDraft ? "Saving..." : draftId ? "Update Draft" : "Save Draft"}
              </button>
              <button
                type="button"
                className="button subtle small"
                onClick={() => setShowTesterPreview(true)}
              >
                <Eye size={14} aria-hidden="true" />
                Preview as Tester
              </button>
              <Link className="button subtle" to="/testing">
                <ArrowLeft size={15} aria-hidden="true" />
                All Open Tests
              </Link>
            </div>
          }
        />

        {draftId && (
          <div className="testing-banner is-info" role="status">
            <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Check size={15} aria-hidden="true" />
              {draftSavedAt ? "Draft saved" : "Editing saved draft"}
            </strong>
            <p>
              This draft stays private until you publish. You can leave and resume it anytime from{" "}
              <Link className="text-link" to="/workspace/testing">
                My Tests
              </Link>
              .
            </p>
          </div>
        )}

        {clonedFromTitle && (
          <div className="testing-banner is-info" role="status">
            <strong>Cloned from &ldquo;{clonedFromTitle}&rdquo;</strong>
            <p>
              All tasks, rules, screeners, and known issues were copied below. Update the version label or target build before publishing.
            </p>
          </div>
        )}

        {configLoading ? (
          <ContentLoading label="Loading testing configuration..." />
        ) : (
          <form className="testing-stack" onSubmit={event => void handleCreateSubmit(event)}>
            <ErrorBox error={error} />

            {/* 1. Target Picker */}
            <section className="testing-panel" aria-labelledby="create-target-heading">
              <h2 id="create-target-heading">1. Build Target</h2>
              <div className="testing-target-grid" role="group" aria-label="Target platform">
                {TARGET_CHOICES.map(choice => (
                  <button
                    key={choice.id}
                    type="button"
                    className="testing-target-option"
                    aria-pressed={targetKind === choice.id}
                    onClick={() => setTargetKind(choice.id)}
                  >
                    <strong>{choice.label}</strong>
                    <span>{choice.hint}</span>
                  </button>
                ))}
              </div>

              {targetKind === "glint" && (
                <div className="testing-form-grid">
                  <Field
                    label="Glint Game (Draft or Published)"
                    name="gameId"
                    required
                    hint="Active testers receive a claim-scoped launch grant even for unpublished drafts."
                  >
                    {glintGames.length > 0 ? (
                      <select value={gameId} onChange={e => setGameId(e.target.value)} required>
                        <option value="">Select a Glint game...</option>
                        {glintGames.map(game => (
                          <option key={game.id} value={game.id}>
                            {game.title} ({game.state})
                          </option>
                        ))}
                        {initialGlintGameId && !glintGames.some(g => g.id === initialGlintGameId) && (
                          <option value={initialGlintGameId}>{initialGlintGameId}</option>
                        )}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={gameId}
                        onChange={e => setGameId(e.target.value)}
                        placeholder="Enter Glint game ID"
                        required
                      />
                    )}
                  </Field>

                  <Field
                    label="Minimum Verified Playtime (minutes)"
                    name="minGlintMinutes"
                    hint="Range: 3 to 15 minutes of server-verified active Glint playtime."
                  >
                    <input
                      type="number"
                      min={3}
                      max={15}
                      value={minGlintMinutes}
                      onChange={e =>
                        setMinGlintMinutes(Math.min(15, Math.max(3, Number(e.target.value) || 5)))
                      }
                    />
                  </Field>
                </div>
              )}

              {targetKind === "web" && (
                <Field
                  label="Required Tester Device"
                  name="webDeviceTarget"
                  required
                  hint={
                    webDeviceTarget === "desktop"
                      ? "Enforced: mobile browsers are blocked from claiming or submitting. Testers must use a desktop browser."
                      : webDeviceTarget === "mobile"
                        ? "Enforced: desktop browsers are blocked from claiming or submitting. Testers must use a mobile browser."
                        : "Testers may run and submit from either a mobile or desktop browser."
                  }
                >
                  <div className="testing-row" role="group" aria-label="Required tester device">
                    {WEB_DEVICE_OPTIONS.map(option => (
                      <button
                        key={option}
                        type="button"
                        className="testing-pill"
                        aria-pressed={webDeviceTarget === option}
                        onClick={() => setWebDeviceTarget(option)}
                      >
                        {WEB_DEVICE_TARGET_LABELS[option]}
                      </button>
                    ))}
                  </div>
                </Field>
              )}

              {(targetKind === "web" || targetKind === "testflight") && (
                <Field
                  label={targetKind === "testflight" ? "TestFlight Public URL" : "Web App URL"}
                  name="targetUrl"
                  required
                  hint="Use an HTTPS URL accessible to claimed testers."
                >
                  <input
                    type="url"
                    value={targetUrl}
                    onChange={e => setTargetUrl(e.target.value)}
                    placeholder={
                      targetKind === "testflight"
                        ? "https://testflight.apple.com/join/..."
                        : "https://staging.yourapp.dev"
                    }
                    required
                  />
                </Field>
              )}

              {(targetKind === "apk" || targetKind === "desktop_zip") && (
                <div className="testing-subpanel">
                  <Field
                    label={
                      targetKind === "apk"
                        ? "Upload Android APK (max 100 MB)"
                        : "Upload Desktop ZIP (max 100 MB)"
                    }
                    name="buildFile"
                    required
                    hint="Uploaded binaries stay quarantined until Package X-Ray static inspection passes."
                  >
                    <input
                      type="file"
                      accept={
                        targetKind === "apk"
                          ? ".apk,application/vnd.android.package-archive"
                          : ".zip,application/zip"
                      }
                      onChange={e => setBuildFile(e.target.files?.[0] || null)}
                      required
                    />
                  </Field>
                  {buildFile && (
                    <div className="testing-row">
                      <ShieldCheck size={16} aria-hidden="true" />
                      <span className="testing-mono">{buildFile.name}</span>
                      <span className="testing-chip is-info">Ready for Package X-Ray scan on submit</span>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* 2. Brief & Strict Curated Task Builder */}
            <section className="testing-panel" aria-labelledby="create-brief-heading">
              <h2 id="create-brief-heading">2. Test Brief &amp; Curated Tasks</h2>

              {myProjects.length > 0 && (
                <Field
                  label="Fill from a Project (Optional)"
                  name="projectId"
                  hint="Pre-fills the test title and milestone from an existing project."
                >
                  <select
                    aria-label="Fill from a Project (Optional)"
                    value={selectedProjectId}
                    onChange={e => handleSelectProject(e.target.value)}
                  >
                    <option value="">None (standalone test)</option>
                    {myProjects.map(project => (
                      <option key={project.id} value={project.id}>
                        {project.name}
                        {project.nextMilestone ? ` · ${project.nextMilestone}` : ""}
                        {project.status === "draft" ? " (Draft)" : ""}
                      </option>
                    ))}
                  </select>
                </Field>
              )}

              <div className="testing-form-grid-3">
                <Field label="Test Title" name="title" required>
                  <input
                    type="text"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    placeholder="e.g. Checkout & Editor Smoke Pass"
                    minLength={3}
                    maxLength={140}
                    required
                  />
                </Field>

                <Field label="Build Version Label" name="versionLabel" required>
                  <input
                    type="text"
                    value={versionLabel}
                    onChange={e => setVersionLabel(e.target.value)}
                    placeholder="0.4.2-rc1"
                    maxLength={40}
                    required
                  />
                </Field>

                <Field
                  label="Minimum Time on Test"
                  name="minTestMinutes"
                  hint="Server blocks speed-run submissions before this elapsed time."
                >
                  <select
                    value={minTestMinutes}
                    onChange={e => setMinTestMinutes(Number(e.target.value))}
                  >
                    {TESTING_LIMITS.validMinTestMinutes.map(mins => (
                      <option key={mins} value={mins}>
                        {mins === 0 ? "No minimum wait (0 min)" : `${mins} minutes`}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              <Field
                label="Session Recording Requirement"
                name="recordingRequirement"
                hint="Full-session recordings run up to 30 min (150 MB), auto-stamp task chapters, unlock on payment, and auto-delete after 30 days."
              >
                <select
                  value={recordingRequirement}
                  onChange={e => setRecordingRequirement(e.target.value as TestRecordingRequirement)}
                >
                  {(Object.keys(RECORDING_REQUIREMENT_LABELS) as TestRecordingRequirement[]).map(
                    opt => (
                      <option key={opt} value={opt}>
                        {RECORDING_REQUIREMENT_LABELS[opt]}
                      </option>
                    )
                  )}
                </select>
              </Field>

              <Field
                label="Testing Instructions"
                name="instructions"
                required
                hint="Tell testers what matters most, known issues to ignore, and any test credentials."
              >
                <textarea
                  rows={4}
                  value={instructions}
                  onChange={e => setInstructions(e.target.value)}
                  placeholder="Walk through onboarding, complete the core flow, and document anything broken or confusing."
                  minLength={10}
                  maxLength={6000}
                  required
                />
              </Field>

              <div className="testing-stack-sm">
                <div className="testing-row-between">
                  <div>
                    <strong>
                      Curated Test Tasks ({scenarios.length} / {TESTING_LIMITS.maxScenarios})
                    </strong>
                    <p className="testing-muted">
                      Set exact instructions, required vs optional status, response format, character limits, and per-task proof. Padding, copy-pasting your instructions, and duplicate screenshots are rejected on submit.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="button subtle small"
                    disabled={scenarios.length >= TESTING_LIMITS.maxScenarios}
                    onClick={() =>
                      setScenarios(prev => [...prev, createEmptyScenario(prev.length + 1)])
                    }
                  >
                    <Plus size={14} aria-hidden="true" />
                    Add Task
                  </button>
                </div>

                <label className="testing-task-toggle">
                  <input
                    type="checkbox"
                    checked={sequentialTasks}
                    onChange={e => setSequentialTasks(e.target.checked)}
                  />
                  <span>
                    Sequential blind-step mode (reveal tasks one by one so later prompts do not spoil first impressions)
                  </span>
                </label>

                {scenarios.map((scenario, idx) => (
                  <div key={scenario.id} className="testing-scenario-row">
                    <span className="testing-scenario-num">{idx + 1}</span>
                    <div className="testing-stack-sm">
                      <div className="testing-form-grid">
                        <input
                          type="text"
                          aria-label={`Task ${idx + 1} title`}
                          value={scenario.title}
                          onChange={e => updateScenario(idx, { title: e.target.value })}
                          placeholder={`Task ${idx + 1} name (min 3 chars)`}
                          minLength={3}
                          maxLength={140}
                          required
                        />
                        <label className="testing-task-toggle">
                          <input
                            type="checkbox"
                            checked={scenario.required}
                            onChange={e => updateScenario(idx, { required: e.target.checked })}
                          />
                          <span>{scenario.required ? "Required task" : "Optional task (tester may skip)"}</span>
                        </label>
                      </div>

                      <textarea
                        rows={2}
                        aria-label={`Task ${idx + 1} instructions`}
                        value={scenario.instructions}
                        onChange={e => updateScenario(idx, { instructions: e.target.value })}
                        placeholder="Exact steps for the tester to run (min 10 chars)"
                        minLength={10}
                        maxLength={1500}
                        required
                      />

                      <input
                        type="text"
                        aria-label={`Task ${idx + 1} expected outcome`}
                        value={scenario.expectedOutcome}
                        onChange={e => updateScenario(idx, { expectedOutcome: e.target.value })}
                        placeholder="Optional: expected outcome or specific check (e.g. confirmation toast appears and state persists on reload)"
                        maxLength={500}
                      />

                      <div className="testing-task-controls">
                        <Field label="Response Format" name={`task-resp-${idx}`}>
                          <select
                            aria-label={`Task ${idx + 1} response format`}
                            value={scenario.responseType}
                            onChange={e =>
                              updateScenario(idx, {
                                responseType: e.target.value as ScenarioResponseType
                              })
                            }
                          >
                            {(Object.keys(SCENARIO_RESPONSE_TYPE_LABELS) as ScenarioResponseType[]).map(
                              type => (
                                <option key={type} value={type}>
                                  {SCENARIO_RESPONSE_TYPE_LABELS[type]}
                                </option>
                              )
                            )}
                          </select>
                        </Field>

                        <Field label="Min Tester Answer (chars)" name={`task-min-${idx}`}>
                          <input
                            type="number"
                            aria-label={`Task ${idx + 1} minimum characters`}
                            min={TESTING_LIMITS.minTaskCharsFloor}
                            max={2000}
                            value={scenario.minChars}
                            onChange={e =>
                              updateScenario(idx, {
                                minChars: Math.max(
                                  TESTING_LIMITS.minTaskCharsFloor,
                                  Math.min(2000, Number(e.target.value) || TESTING_LIMITS.minTaskCharsFloor)
                                )
                              })
                            }
                          />
                        </Field>

                        <Field label="Max Tester Answer (optional)" name={`task-max-${idx}`}>
                          <input
                            type="number"
                            aria-label={`Task ${idx + 1} maximum characters`}
                            min={scenario.minChars}
                            max={TESTING_LIMITS.maxTaskCharsCeiling}
                            value={scenario.maxChars}
                            onChange={e => updateScenario(idx, { maxChars: e.target.value })}
                            placeholder="No cap"
                          />
                        </Field>

                        <Field label="Task Proof" name={`task-ev-${idx}`}>
                          <select
                            aria-label={`Task ${idx + 1} proof requirement`}
                            value={scenario.evidenceType}
                            onChange={e =>
                              updateScenario(idx, {
                                evidenceType: e.target.value as ScenarioEvidenceType
                              })
                            }
                          >
                            {(Object.keys(SCENARIO_EVIDENCE_TYPE_LABELS) as ScenarioEvidenceType[]).map(
                              ev => (
                                <option key={ev} value={ev}>
                                  {SCENARIO_EVIDENCE_TYPE_LABELS[ev]}
                                </option>
                              )
                            )}
                          </select>
                        </Field>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="button subtle small"
                      aria-label={`Remove task ${idx + 1}`}
                      disabled={scenarios.length <= TESTING_LIMITS.minScenarios}
                      onClick={() => setScenarios(prev => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash size={14} aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="testing-form-grid">
                <Field
                  label="Known Issues (Optional, 1 per line)"
                  name="knownIssues"
                  hint="Displayed above the bug form so testers do not duplicate issues you already know about."
                >
                  <textarea
                    rows={3}
                    value={knownIssuesText}
                    onChange={e => setKnownIssuesText(e.target.value)}
                    placeholder={"Settings modal flickers on Safari\nLeaderboard pagination resets on filter change"}
                  />
                </Field>

                <Field
                  label="Per-Slot Private Test Credentials (Optional, 1 per line)"
                  name="slotCredentials"
                  hint="Never shown publicly. Each claimed tester privately gets 1 unique line (recycled if a slot is released)."
                >
                  <textarea
                    rows={3}
                    value={slotCredentialsText}
                    onChange={e => setSlotCredentialsText(e.target.value)}
                    placeholder={"qa1@yourapp.dev / TempPass1!\nqa2@yourapp.dev / TempPass2!"}
                  />
                </Field>
              </div>

              <div className="testing-stack-sm">
                <div className="testing-row-between">
                  <div>
                    <strong>
                      Pre-Claim Screener Questions ({screenerQuestions.length} / {TESTING_LIMITS.maxScreenerQuestions})
                    </strong>
                    <p className="testing-muted">
                      Optional 1-3 multiple-choice questions to verify target-audience fit before claiming. Wrong answers lock retries for that tester on this test.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="button subtle small"
                    disabled={screenerQuestions.length >= TESTING_LIMITS.maxScreenerQuestions}
                    onClick={() =>
                      setScreenerQuestions(prev => [...prev, createEmptyScreener(prev.length + 1)])
                    }
                  >
                    <Plus size={14} aria-hidden="true" />
                    Add Screener Question
                  </button>
                </div>

                {screenerQuestions.map((sq, qIdx) => (
                  <div key={sq.id} className="testing-subpanel testing-stack-sm">
                    <div className="testing-row-between">
                      <strong>Screener Question #{qIdx + 1}</strong>
                      <button
                        type="button"
                        className="button subtle small"
                        onClick={() =>
                          setScreenerQuestions(prev => prev.filter((_, idx) => idx !== qIdx))
                        }
                      >
                        <Trash size={14} aria-hidden="true" />
                        Remove
                      </button>
                    </div>
                    <input
                      type="text"
                      aria-label={`Screener question ${qIdx + 1} prompt`}
                      value={sq.prompt}
                      onChange={e =>
                        setScreenerQuestions(prev =>
                          prev.map((item, idx) =>
                            idx === qIdx ? { ...item, prompt: e.target.value } : item
                          )
                        )
                      }
                      placeholder="e.g. Which tool do you use weekly to manage game builds?"
                      maxLength={240}
                    />
                    <div className="testing-stack-sm">
                      <span className="testing-muted" style={{ fontSize: 12 }}>
                        Check each qualifying answer choice:
                      </span>
                      {sq.options.map((opt, oIdx) => {
                        const checked = sq.acceptedOptionIndexes.includes(oIdx);
                        return (
                          <div key={oIdx} className="testing-row">
                            <label className="testing-task-toggle" style={{ minHeight: "auto" }}>
                              <input
                                type="checkbox"
                                checked={checked}
                                aria-label={`Question ${qIdx + 1} option ${oIdx + 1} qualifies`}
                                onChange={e =>
                                  setScreenerQuestions(prev =>
                                    prev.map((item, idx) => {
                                      if (idx !== qIdx) return item;
                                      const nextAcc = e.target.checked
                                        ? [...new Set([...item.acceptedOptionIndexes, oIdx])]
                                        : item.acceptedOptionIndexes.filter(n => n !== oIdx);
                                      return { ...item, acceptedOptionIndexes: nextAcc };
                                    })
                                  )
                                }
                              />
                              <span>Qualifies</span>
                            </label>
                            <input
                              type="text"
                              value={opt}
                              aria-label={`Question ${qIdx + 1} option ${oIdx + 1}`}
                              placeholder={`Choice ${oIdx + 1}`}
                              maxLength={140}
                              style={{ flex: 1, minWidth: 160 }}
                              onChange={e =>
                                setScreenerQuestions(prev =>
                                  prev.map((item, idx) =>
                                    idx === qIdx
                                      ? {
                                          ...item,
                                          options: item.options.map((v, k) =>
                                            k === oIdx ? e.target.value : v
                                          )
                                        }
                                      : item
                                  )
                                )
                              }
                            />
                            {sq.options.length > 2 && (
                              <button
                                type="button"
                                className="button subtle small"
                                aria-label={`Remove option ${oIdx + 1}`}
                                onClick={() =>
                                  setScreenerQuestions(prev =>
                                    prev.map((item, idx) => {
                                      if (idx !== qIdx) return item;
                                      const nextOptions = item.options.filter((_, k) => k !== oIdx);
                                      const nextAcc = item.acceptedOptionIndexes
                                        .filter(n => n !== oIdx)
                                        .map(n => (n > oIdx ? n - 1 : n));
                                      return {
                                        ...item,
                                        options: nextOptions,
                                        acceptedOptionIndexes: nextAcc
                                      };
                                    })
                                  )
                                }
                              >
                                <Trash size={13} aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                      {sq.options.length < TESTING_LIMITS.maxScreenerOptions && (
                        <div>
                          <button
                            type="button"
                            className="button subtle small"
                            onClick={() =>
                              setScreenerQuestions(prev =>
                                prev.map((item, idx) =>
                                  idx === qIdx ? { ...item, options: [...item.options, ""] } : item
                                )
                              )
                            }
                          >
                            <Plus size={13} aria-hidden="true" />
                            Add Choice
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* 3. Compensation, Merit Gating & Schedule */}
            <section className="testing-panel" aria-labelledby="create-bounty-heading">
              <h2 id="create-bounty-heading">3. Payout, Merit Gating &amp; Logistics</h2>

              <div className="testing-row" role="group" aria-label="Payout type">
                <button
                  type="button"
                  className="testing-pill"
                  aria-pressed={pricingMode === "free"}
                  onClick={() => setPricingMode("free")}
                >
                  $0 Free Test
                </button>
                <button
                  type="button"
                  className="testing-pill"
                  aria-pressed={pricingMode === "paid"}
                  onClick={() => setPricingMode("paid")}
                >
                  Paid Direct to Tester
                </button>
              </div>

              <div className="testing-form-grid-3">
                <Field label="Tester Slots (1 to 50)" name="totalSlots" required>
                  <input
                    type="number"
                    min={TESTING_LIMITS.minSlots}
                    max={TESTING_LIMITS.maxSlots}
                    value={totalSlots}
                    onChange={e =>
                      setTotalSlots(
                        Math.min(
                          TESTING_LIMITS.maxSlots,
                          Math.max(TESTING_LIMITS.minSlots, Number(e.target.value) || 1)
                        )
                      )
                    }
                    required
                  />
                </Field>

                {pricingMode === "paid" ? (
                  <Field
                    label="Pay Per Report (USD, $3 to $500)"
                    name="bountyPerTester"
                    required
                    hint="Nothing charged upfront. You pay each tester directly when you unlock their report."
                  >
                    <input
                      type="number"
                      min={3}
                      max={500}
                      step="1"
                      value={bountyDollars}
                      onChange={e => setBountyDollars(e.target.value)}
                      required
                    />
                  </Field>
                ) : (
                  <div className="testing-subpanel">
                    <span className="testing-stat-label">Payout Per Tester</span>
                    <strong className="testing-stat-value">$0.00 Free</strong>
                    <span className="testing-muted">Zero Stripe setup required.</span>
                  </div>
                )}

                <Field
                  label="Minimum Tester Rank"
                  name="minTesterTier"
                  hint={
                    pricingMode === "free" && !isCreatorTrustedOrAbove(creatorTier)
                      ? "Free tests are Open to All unless you hold Trusted or Verified rank yourself."
                      : pricingMode === "paid"
                        ? "Paid tests require Trusted testers. Verified unlocks at $10+."
                        : "Filter by earned tester rank."
                  }
                >
                  <select
                    value={minTesterTier}
                    onChange={e => setMinTesterTier(e.target.value as MinTesterTier)}
                  >
                    {pricingMode === "free" && <option value="open">Open to All</option>}
                    <option value="trusted" disabled={!permittedTiers.includes("trusted")}>
                      Trusted{" "}
                      {!permittedTiers.includes("trusted")
                        ? "(Earn Trusted rank or offer a paid payout)"
                        : ""}
                    </option>
                    <option value="verified" disabled={!permittedTiers.includes("verified")}>
                      Verified{" "}
                      {!permittedTiers.includes("verified") ? "($10+ paid test required)" : ""}
                    </option>
                  </select>
                </Field>
              </div>

              {pricingMode === "paid" && paidTestingBanned && (
                <div className="testing-banner is-error" role="alert">
                  <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <Warning size={16} aria-hidden="true" />
                    Paid Testing Permanently Disabled on Your Account
                  </strong>
                  <p>
                    Your account refused or missed payment on a submitted paid test report. Under the One-Strike Rule, paid tests are permanently disabled on this account. You can still post Free ($0) tests.
                  </p>
                  <div className="testing-row">
                    <button
                      type="button"
                      className="button small"
                      onClick={() => setPricingMode("free")}
                    >
                      Switch to $0 Free Test
                    </button>
                  </div>
                </div>
              )}

              {pricingMode === "paid" && !paidEnabled && !paidTestingBanned && (
                <div className="testing-banner is-warning" role="status">
                  <strong>Paid Tests Unavailable</strong>
                  <p>
                    Paid tests are currently unavailable. You can still post a free ($0) test.
                  </p>
                  <div className="testing-row">
                    <button
                      type="button"
                      className="button small"
                      onClick={() => setPricingMode("free")}
                    >
                      Switch to $0 Free Test
                    </button>
                  </div>
                </div>
              )}

              {pricingMode === "paid" && paidEnabled && !paidTestingBanned && (
                <div className="testing-quote-box" aria-label="C2C direct payout summary">
                  <strong>Pay on Approval · Direct to Tester (No Foundry Cut)</strong>
                  <div className="testing-quote-line">
                    <span>
                      Max Budget ({totalSlots} x {formatCents(bountyPerTesterCents)})
                    </span>
                    <strong className="testing-num">{formatCents(totalBudgetCents)}</strong>
                  </div>
                  <div className="testing-quote-line">
                    <span>Charged Upfront Today</span>
                    <strong className="testing-num">$0.00</strong>
                  </div>
                  <div className="testing-quote-line">
                    <span>Foundry Cut</span>
                    <strong className="testing-num">None ($0.00)</strong>
                  </div>
                  <p className="testing-muted">
                    When a tester submits a report, you review a randomized 50% preview first. Click Approve &amp; Pay to pay the tester directly through Stripe Hosted Checkout (no card info stored on Foundry) and unlock 100% of the report immediately.
                  </p>
                  <p className="testing-muted">
                    <strong>One-Strike Rule:</strong> You have 72 hours to pay each submitted report. Refusing to pay or ghosting past 72 hours permanently bans your account from paid tests.
                  </p>
                </div>
              )}

              <div className="testing-form-grid-3">
                <Field label="Time to Submit" name="claimTtlHours" hint="Hours a tester has to submit after claiming a slot.">
                  <select
                    value={claimTtlHours}
                    onChange={e => setClaimTtlHours(Number(e.target.value) as 12 | 24 | 48 | 72)}
                  >
                    <option value={12}>12 hours</option>
                    <option value={24}>24 hours (default)</option>
                    <option value={48}>48 hours</option>
                    <option value={72}>72 hours</option>
                  </select>
                </Field>

                <Field label="Open Duration (days, max 21)" name="durationDays">
                  <input
                    type="number"
                    min={1}
                    max={TESTING_LIMITS.maxDurationDays}
                    value={durationDays}
                    onChange={e =>
                      setDurationDays(
                        Math.min(
                          TESTING_LIMITS.maxDurationDays,
                          Math.max(1, Number(e.target.value) || 14)
                        )
                      )
                    }
                  />
                </Field>

                <Field label="Visibility" name="visibility">
                  <select
                    value={visibility}
                    onChange={e => setVisibility(e.target.value as TestVisibility)}
                  >
                    <option value="public">Public Directory</option>
                    <option value="invite_only">Invite-Only (Private Codes)</option>
                  </select>
                </Field>
              </div>

              <div className="testing-form-grid">
                <Field
                  label="Linked Alloy Hub (Optional)"
                  name="alloyHubId"
                  hint="Optional hub link for organizing bugs reported on this test."
                >
                  {alloyHubs.length > 0 ? (
                    <select value={alloyHubId} onChange={e => setAlloyHubId(e.target.value)}>
                      <option value="">No linked Alloy Hub</option>
                      {alloyHubs.map(hub => (
                        <option key={hub.id} value={hub.id}>
                          {hub.name}
                        </option>
                      ))}
                      {initialHubId && !alloyHubs.some(h => h.id === initialHubId) && (
                        <option value={initialHubId}>{initialHubId}</option>
                      )}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={alloyHubId}
                      onChange={e => setAlloyHubId(e.target.value)}
                      placeholder="Optional Alloy Hub ID"
                    />
                  )}
                </Field>

                {visibility === "invite_only" && (
                  <Field
                    label="Initial Invite Codes"
                    name="initialInviteCodeCount"
                    hint="Generate 1 to 50 single-use codes immediately."
                  >
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={initialInviteCodeCount}
                      onChange={e =>
                        setInitialInviteCodeCount(Math.min(50, Math.max(1, Number(e.target.value) || 5)))
                      }
                    />
                  </Field>
                )}
              </div>

              <label className="testing-task-toggle">
                <input
                  type="checkbox"
                  checked={benchEarlyAccess}
                  onChange={e => setBenchEarlyAccess(e.target.checked)}
                />
                <span>
                  Give my Saved Bench testers 24-hour exclusive early access and instant invite notifications
                </span>
              </label>

              <div className="testing-row">
                <button
                  type="button"
                  className="button subtle"
                  disabled={savingDraft || submitting}
                  onClick={() => void handleSaveDraft()}
                >
                  {savingDraft ? "Saving Draft..." : draftId ? "Update Draft" : "Save Draft"}
                </button>
                <button
                  type="button"
                  className="button subtle"
                  onClick={() => setShowTesterPreview(true)}
                >
                  <Eye size={14} aria-hidden="true" />
                  Preview as Tester
                </button>
                <button
                  type="submit"
                  className="button"
                  disabled={
                    submitting ||
                    savingDraft ||
                    (pricingMode === "paid" &&
                      (!paidEnabled ||
                        paidTestingBanned ||
                        bountyPerTesterCents < TESTING_LIMITS.minBountyCents))
                  }
                >
                  {submitting
                    ? "Publishing..."
                    : pricingMode === "paid"
                      ? `Publish Paid Test (${formatCents(bountyPerTesterCents, true)} / Tester)`
                      : "Publish $0 Free Test Request"}
                </button>
                <Link className="button subtle" to="/testing">
                  Cancel
                </Link>
              </div>
            </section>
          </form>
        )}

        {showTesterPreview && (
          <Modal title="Preview as Tester" onClose={() => setShowTesterPreview(false)}>
            <div className="testing-stack">
              <div className="testing-row-between">
                <strong>{title.trim() || "Untitled Test Request"}</strong>
                <span className={`testing-bounty-pill ${pricingMode === "paid" ? "is-paid" : "is-free"}`}>
                  {pricingMode === "paid"
                    ? `${formatCents(bountyPerTesterCents, true)} / Report`
                    : "Free ($0)"}
                </span>
              </div>
              <div className="testing-row">
                <span className="testing-chip">v{versionLabel.trim() || "0.1.0"}</span>
                {recordingRequirement !== "optional" && (
                  <span className="testing-chip is-info">
                    {RECORDING_REQUIREMENT_LABELS[recordingRequirement]}
                  </span>
                )}
                {sequentialTasks && <span className="testing-chip is-info">Sequential Blind-Step</span>}
                {minTestMinutes > 0 && (
                  <span className="testing-chip">Min {minTestMinutes}m on build</span>
                )}
                {benchEarlyAccess && <span className="testing-chip is-info">24h Saved Bench Window</span>}
              </div>

              <div className="testing-subpanel">
                <strong>Brief</strong>
                <p className="testing-muted" style={{ whiteSpace: "pre-wrap" }}>
                  {instructions.trim() || "No instructions written yet."}
                </p>
              </div>

              {knownIssuesText.trim() && (
                <div className="testing-subpanel">
                  <strong>Known Issues</strong>
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {knownIssuesText
                      .split(/\r?\n/)
                      .map(l => l.trim())
                      .filter(Boolean)
                      .map((issue, i) => (
                        <li key={i} className="testing-muted">
                          {issue}
                        </li>
                      ))}
                  </ul>
                </div>
              )}

              {screenerQuestions.some(q => q.prompt.trim()) && (
                <div className="testing-subpanel testing-stack-sm">
                  <strong>Pre-Claim Screener (Qualifying answers hidden from testers)</strong>
                  {screenerQuestions
                    .filter(q => q.prompt.trim())
                    .map((q, i) => (
                      <div key={q.id}>
                        <div>
                          {i + 1}. {q.prompt}
                        </div>
                        <div className="testing-row" style={{ marginTop: 4 }}>
                          {q.options
                            .filter(o => o.trim())
                            .map((opt, oi) => (
                              <span key={oi} className="testing-chip">
                                {opt}
                              </span>
                            ))}
                        </div>
                      </div>
                    ))}
                </div>
              )}

              <div className="testing-stack-sm">
                <strong>
                  Tasks ({scenarios.length}){sequentialTasks ? " · Revealed 1 step at a time" : ""}
                </strong>
                {scenarios.map((sc, i) => (
                  <div key={sc.id} className="testing-subpanel">
                    <div className="testing-row-between">
                      <strong>
                        {i + 1}. {sc.title.trim() || `Task ${i + 1}`}
                      </strong>
                      <span className="testing-chip testing-num">
                        {sc.minChars}+ chars · {SCENARIO_RESPONSE_TYPE_LABELS[sc.responseType]}
                      </span>
                    </div>
                    <p className="testing-muted">{sc.instructions.trim() || "No steps yet."}</p>
                  </div>
                ))}
              </div>

              <div className="testing-row">
                <button
                  type="button"
                  className="button"
                  onClick={() => setShowTesterPreview(false)}
                >
                  Back to Editor
                </button>
              </div>
            </div>
          </Modal>
        )}
      </div>
    </PageFrame>
  );
}
