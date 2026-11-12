import {
  Children,
  createContext,
  useContext,
  cloneElement,
  isValidElement,
  useId,
  type ReactElement,
  type ReactNode
} from "react";
import { uiLabel } from "../../domain/labels";
import { interfaceLabel } from "../../domain/live-ux";
import { isDemoMode } from "../../services/api";

const FieldControlContext = createContext<
  | {
      id: string;
      "aria-labelledby": string;
      "aria-describedby"?: string;
      "aria-invalid"?: true;
      "aria-required"?: true;
    }
  | undefined
>(undefined);
export const useFieldControl = () => useContext(FieldControlContext);
export function Field({
  label,
  children,
  hint,
  required = false,
  labelHidden = false,
  name,
  error
}: {
  label: string;
  children: ReactNode;
  hint?: string;
  required?: boolean;
  labelHidden?: boolean;
  name?: string;
  error?: string;
}) {
  label = uiLabel(label);
  if (!isDemoMode) label = interfaceLabel(label);
  const fieldId = useId();
  const labelId = fieldId + "-label";
  const hintId = fieldId + "-hint";
  const errorId = fieldId + "-error";
  const describedBy =
    [hint && hintId, error && errorId, required && `${fieldId}-required`]
      .filter(Boolean)
      .join(" ") || undefined;
  const controls = (nodes: ReactNode): ReactNode =>
    Children.map(nodes, node => {
      if (!isValidElement(node)) return node;
      const el = node as ReactElement<{
        children?: ReactNode;
        [key: string]: unknown;
      }>;
      if (typeof el.type === "string" && ["input", "select", "textarea"].includes(el.type))
        return cloneElement(el, {
          id: fieldId,
          "aria-label": label,
          "aria-labelledby": labelId,
          "aria-describedby": describedBy,
          "aria-invalid": error ? true : undefined,
          ...(!isDemoMode && required ? { "aria-required": true } : {})
        });
      if (el.props.children) return cloneElement(el, {}, controls(el.props.children));
      return el;
    });
  return (
    <div className={`field${error ? " field-invalid" : ""}`} data-field={name}>
      <label htmlFor={fieldId} className={labelHidden ? "sr-only" : undefined}>
        <span id={labelId}>{label}</span>
        {required && (
          <span className="required" aria-hidden="true">
            {" "}
            *
          </span>
        )}
      </label>
      <FieldControlContext.Provider
        value={
          !isDemoMode
            ? {
                id: fieldId,
                "aria-labelledby": labelId,
                "aria-describedby": describedBy,
                "aria-invalid": error ? true : undefined,
                "aria-required": required ? true : undefined
              }
            : undefined
        }
      >
        {controls(children)}
      </FieldControlContext.Provider>
      {required && (
        <span id={`${fieldId}-required`} className="sr-only">
          Required
        </span>
      )}
      {hint && <small id={hintId}>{hint}</small>}
      {error && (
        <small className="field-error" id={errorId}>
          {error}
        </small>
      )}
    </div>
  );
}
