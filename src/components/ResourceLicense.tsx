import { resourceLicense } from "../domain/resource-licenses";

export function ResourceLicense({ id }: { id?: string }) {
  const license = resourceLicense(id);
  return license ? (
    <div className="resource-license">
      <strong>{license.name}</strong>
      <p>{license.description}</p>
      <a href={license.url} target="_blank" rel="noopener noreferrer">
        Read Official License Terms
      </a>
    </div>
  ) : null;
}
