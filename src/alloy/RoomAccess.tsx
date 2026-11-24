import { assignableRole, type Role } from "./api";
import { Field, Select } from "./ui";
import "./hubs.css";

export type RoomAccess = { read?: string[]; send?: string[]; call?: string[] };
export function validateRoomAccess(value: RoomAccess) {
  for (const permission of ["read", "send"] as const)
    if (value[permission] !== undefined && !value[permission]?.length)
      throw new Error(`Select at least one role for ${permission} access.`);
}
export function RoomAccessFields({
  roles,
  value,
  onChange
}: {
  roles: Role[];
  value: RoomAccess;
  onChange: (next: RoomAccess) => void;
}) {
  return (
    <>
      {(["read", "send"] as const).map(permission => (
        <fieldset key={permission} className="alloy-room-access">
          <legend className="alloy-room-access-legend">
            {permission === "read" ? "Room Reading Permissions" : "Room Sending Permissions"}
          </legend>
          <Field label={permission === "read" ? "Read Access" : "Send Access"}>
            <Select
              value={value[permission] === undefined ? "default" : "selected"}
              onChange={event => {
                const next = { ...value };
                if (event.target.value === "default") delete next[permission];
                else next[permission] = [];
                onChange(next);
              }}
            >
              <option value="default">Hub Default</option>
              <option value="selected">Selected Roles</option>
            </Select>
          </Field>
          {value[permission] !== undefined && (
            <div
              className="alloy-role-options"
              role="group"
              aria-label={permission === "read" ? "Read Roles" : "Send Roles"}
            >
              {roles.filter(assignableRole).map(role => (
                <label className="alloy-check" key={role.id}>
                  <input
                    type="checkbox"
                    checked={value[permission]?.includes(role.id) ?? false}
                    onChange={event =>
                      onChange({
                        ...value,
                        [permission]: event.target.checked
                          ? [...(value[permission] ?? []), role.id]
                          : (value[permission] ?? []).filter(id => id !== role.id)
                      })
                    }
                  />
                  {role.name}
                </label>
              ))}
            </div>
          )}
          {value[permission] !== undefined && (
            <p className="alloy-role-hint">
              Only selected roles can {permission === "read" ? "read messages" : "send messages"}{" "}
              here.
            </p>
          )}
        </fieldset>
      ))}
    </>
  );
}
