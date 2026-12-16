import { forwardRef, useImperativeHandle } from "react";
import { CanvasStudioWorkspace } from "./canvas-studio/CanvasStudioWorkspace";
import type {
  CanvasCardStudioProps,
  CanvasStudioHandle,
  CardSide
} from "./canvas-studio/fabricHelpers";
import { useCanvasEngine } from "./canvas-studio/useCanvasEngine";

export type { CanvasStudioHandle, CardSide };

export const CanvasCardStudio = forwardRef<CanvasStudioHandle, CanvasCardStudioProps>(
  function CanvasCardStudio(props, ref) {
    const engine = useCanvasEngine(props);

    useImperativeHandle(
      ref,
      () => ({
        exportSidePngDataUrl: engine.renderSideToPngDataUrl,
        exportPrintPdf: engine.exportPrintPdf,
        getLayoutSnapshot: engine.getLayoutSnapshot
      }),
      [engine.exportPrintPdf, engine.getLayoutSnapshot, engine.renderSideToPngDataUrl]
    );

    return (
      <CanvasStudioWorkspace
        engine={engine}
        card={props.card}
        saveAction={props.saveAction}
      />
    );
  }
);
