import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  closestCenter,
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { Save, Undo2, Monitor, Smartphone, LayoutTemplate, Settings } from "lucide-react";
import type { Project } from "../types/project";
import type { FileManagerConfig } from "../types/fileManager";
import type { CustomBlockDefinition } from "../types/customBlock";
import type { TemplateDefinition } from "../types/template";
import { useBuilderStore } from "../store/builderStore";
import { createCustomBlock } from "../lib/createCustomBlock";
import { Sidebar } from "./Sidebar/Sidebar";
import { Canvas } from "./Canvas/Canvas";
import { PropertiesPanel } from "./PropertiesPanel/PropertiesPanel";
import { FileManagerContext } from "./FileManager/FileManagerContext";
import { CustomBlocksContext } from "./CustomBlocksContext";
import { TemplatesContext } from "./TemplatesContext";
import { TemplatesModal } from "./Templates/TemplatesModal";
import { ProjectSettingsPanel } from "./ProjectSettings/ProjectSettingsPanel";
import { PreviewModeContext, type PreviewMode } from "./PreviewModeContext";
import { ReadOnlyContext } from "./ReadOnlyContext";
import { Button } from "./ui/Button";

export interface LandingPageBuilderLabels {
  save: string;
  unsavedChanges: string;
  /** "{time}" is replaced with the save time (HH:mm) */
  savedAt: string;
}

const DEFAULT_LABELS: LandingPageBuilderLabels = {
  save: "Save",
  unsavedChanges: "Unsaved changes",
  savedAt: "Saved at {time}",
};

/** Imperative API, through `ref`: lets the host save before leaving the page. */
export interface LandingPageBuilderHandle {
  /** Saves through onSave when there are unsaved changes. Resolves false if onSave throws. */
  save: () => Promise<boolean>;
  isDirty: () => boolean;
}

const pad = (n: number) => String(n).padStart(2, "0");

export interface LandingPageBuilderProps {
  initialProject?: Project;
  /** Called by the Save button, Cmd/Ctrl+S and `ref.save()`. Throw to signal a failed save. */
  onSave?: (project: Project) => void | Promise<void>;
  /** Called when the project starts or stops differing from the last saved (or initial) one. */
  onDirtyChange?: (dirty: boolean) => void;
  labels?: Partial<LandingPageBuilderLabels>;
  /** Background color of the Save button (any CSS color). Defaults to the primary blue. */
  saveButtonColor?: string;
  /** When set, the toolbar sticks this many px from the top of the viewport while the page scrolls. */
  stickyToolbarTop?: number;
  fileManager?: FileManagerConfig;
  customBlocks?: CustomBlockDefinition[];
  templates?: TemplateDefinition[];
  /** When true, all editing interactions are disabled and the UI is visually grayed out. */
  disabled?: boolean;
  /** Controls the export target. 'web' uses Tailwind CDN; 'email' uses inline styles. Defaults to 'web'. */
  mode?: 'web' | 'email';
}

export const LandingPageBuilder = forwardRef<LandingPageBuilderHandle, LandingPageBuilderProps>(function LandingPageBuilder({
  initialProject,
  onSave,
  onDirtyChange,
  labels,
  saveButtonColor,
  stickyToolbarTop,
  fileManager,
  customBlocks = [],
  templates = [],
  disabled = false,
  mode = 'web',
}, ref) {
  const { project, history, loadProject, addBlock, addBlockDirect, moveBlock, updateProject, undo } = useBuilderStore();
  const [previewMode, setPreviewMode] = useState<PreviewMode>("desktop");
  const [showTemplates, setShowTemplates] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  // Load initial project
  useEffect(() => {
    if (initialProject) {
      loadProject(initialProject);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync mode prop into project
  useEffect(() => {
    updateProject({ mode });
  }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeData = active.data.current as {
      source: "palette" | "canvas";
      type?: string;
      customBlockDefId?: string;
    };

    if (activeData.source === "palette") {
      const overId = over.id as string;
      const afterId = overId !== "canvas-droppable" ? overId : undefined;
      if (activeData.customBlockDefId) {
        const def = customBlocks.find((d) => d.id === activeData.customBlockDefId);
        if (def) addBlockDirect(createCustomBlock(def), afterId);
      } else if (activeData.type) {
        addBlock(activeData.type as Parameters<typeof addBlock>[0], afterId);
      }
      return;
    }

    if (activeData.source === "canvas") {
      const overId = over.id as string;
      if (overId === "canvas-droppable") return;
      const blocks = project.blocks;
      const fromIdx = blocks.findIndex((b) => b.id === active.id);
      const toIdx = blocks.findIndex((b) => b.id === overId);
      if (fromIdx !== -1 && toIdx !== -1 && fromIdx !== toIdx) {
        moveBlock(active.id as string, toIdx);
      }
    }
  };

  // --- Saved state (BYT-832) ---
  const l = { ...DEFAULT_LABELS, ...labels };
  // JSON of the project as last saved; null until the effects above have loaded it into the store
  const [savedSnapshot, setSavedSnapshot] = useState<string | null>(null);
  const savedSnapshotRef = useRef<string | null>(null);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const runningSaveRef = useRef<Promise<boolean> | null>(null);
  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;

  const markSaved = (snapshot: string) => {
    savedSnapshotRef.current = snapshot;
    setSavedSnapshot(snapshot);
  };

  // Effects run in declaration order: the load and mode effects above have already updated the
  // store, so it now holds the saved state (the mode change alone is not an unsaved change)
  useEffect(() => {
    markSaved(JSON.stringify(useBuilderStore.getState().project));
  }, []);

  // JSON comparison, not history: undo back to the saved state = no unsaved changes
  const isDirty = useMemo(
    () => savedSnapshot !== null && JSON.stringify(project) !== savedSnapshot,
    [project, savedSnapshot],
  );

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = useCallback((): Promise<boolean> => {
    const handler = onSaveRef.current;
    if (!handler) return Promise.resolve(true);
    // Cmd+S twice, or button + ref.save(): one save at a time
    if (runningSaveRef.current) return runningSaveRef.current;
    const current = useBuilderStore.getState().project;
    const snapshot = JSON.stringify(current);
    if (snapshot === savedSnapshotRef.current) return Promise.resolve(true);

    const run = (async () => {
      setIsSaving(true);
      try {
        await handler(current);
        // edits made while saving stay unsaved: isDirty compares the store with this snapshot
        markSaved(snapshot);
        setSavedAt(new Date());
        return true;
      } catch (error) {
        console.error("[chantilly] onSave failed", error);
        return false;
      } finally {
        setIsSaving(false);
        runningSaveRef.current = null;
      }
    })();
    runningSaveRef.current = run;
    return run;
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      save,
      isDirty: () => JSON.stringify(useBuilderStore.getState().project) !== savedSnapshotRef.current,
    }),
    [save],
  );

  // Cmd/Ctrl + S: save instead of the browser "Save page" dialog
  const canSave = !!onSave && !disabled;
  useEffect(() => {
    if (!canSave) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void save();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canSave, save]);

  // Inline styles, not Tailwind classes: the host app may not generate classes it doesn't use itself
  const toolbarStyle: React.CSSProperties | undefined =
    stickyToolbarTop !== undefined ? { position: "sticky", top: stickyToolbarTop, zIndex: 10 } : undefined;

  return (
    <ReadOnlyContext.Provider value={disabled}>
    <TemplatesContext.Provider value={templates}>
      <CustomBlocksContext.Provider value={customBlocks}>
        <PreviewModeContext.Provider value={previewMode}>
          <FileManagerContext.Provider value={fileManager ?? null}>
            <div className={`flex h-screen flex-col bg-gray-100 font-sans${disabled ? ' opacity-60 pointer-events-none select-none' : ''}`}>
              {/* Toolbar */}
              <div className="flex items-center gap-3 px-4 py-2.5 bg-white border-b border-gray-200 shrink-0" style={toolbarStyle}>
                <div className="flex-1">
                  <input
                    type="text"
                    value={project.name}
                    onChange={(e) => updateProject({ name: e.target.value })}
                    className="text-sm font-semibold text-gray-900 bg-transparent border-none outline-none focus:ring-1 focus:ring-blue-500 rounded px-1.5 py-0.5 -ml-1.5"
                  />
                </div>
                {/* Preview mode toggle */}
                <div className="flex items-center rounded-md border border-gray-200 p-0.5 gap-0.5">
                  <button
                    onClick={() => setPreviewMode("desktop")}
                    title="Desktop preview"
                    className={`p-1.5 rounded transition-colors ${
                      previewMode === "desktop" ? "bg-gray-100 text-gray-900" : "text-gray-400 hover:text-gray-600"
                    }`}
                  >
                    <Monitor size={14} />
                  </button>
                  <button
                    onClick={() => setPreviewMode("mobile")}
                    title="Mobile preview"
                    className={`p-1.5 rounded transition-colors ${
                      previewMode === "mobile" ? "bg-gray-100 text-gray-900" : "text-gray-400 hover:text-gray-600"
                    }`}
                  >
                    <Smartphone size={14} />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setShowSettings(true)}>
                    <Settings size={14} />
                    Settings
                  </Button>
                  {templates.length > 0 && (
                    <Button variant="ghost" size="sm" onClick={() => setShowTemplates(true)}>
                      <LayoutTemplate size={14} />
                      Templates
                    </Button>
                  )}
                  <Button variant="ghost" size="sm" onClick={undo} disabled={history.length === 0} title="Undo">
                    <Undo2 size={14} />
                    Undo
                  </Button>
                  {onSave && (
                    <>
                      <span className="flex items-center gap-1.5 whitespace-nowrap text-xs text-gray-500">
                        {isDirty ? (
                          <>
                            <span
                              style={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", backgroundColor: "#f97316" }}
                            />
                            {l.unsavedChanges}
                          </>
                        ) : (
                          savedAt && l.savedAt.replace("{time}", `${pad(savedAt.getHours())}:${pad(savedAt.getMinutes())}`)
                        )}
                      </span>
                      <Button
                        variant="primary"
                        size="md"
                        onClick={() => void save()}
                        disabled={!isDirty || isSaving}
                        style={saveButtonColor ? { backgroundColor: saveButtonColor } : undefined}
                      >
                        <Save size={14} />
                        {l.save}
                      </Button>
                    </>
                  )}
                </div>
              </div>

              {/* Main layout */}
              <div className="flex flex-1 overflow-hidden">
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                  <Sidebar />
                  <Canvas />
                  <PropertiesPanel />
                </DndContext>
              </div>
            </div>
            {showSettings && <ProjectSettingsPanel onClose={() => setShowSettings(false)} />}
            {showTemplates && (
              <TemplatesModal
                onSelect={(p) => {
                  loadProject(p);
                  setShowTemplates(false);
                }}
                onClose={() => setShowTemplates(false)}
              />
            )}
          </FileManagerContext.Provider>
        </PreviewModeContext.Provider>
      </CustomBlocksContext.Provider>
    </TemplatesContext.Provider>
    </ReadOnlyContext.Provider>
  );
});
