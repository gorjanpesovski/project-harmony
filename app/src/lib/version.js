// The three sizes of a change, and the version number each one gives.
export const SIZES = [
  { id: "patch", name: "Fix" },
  { id: "minor", name: "Change" },
  { id: "major", name: "Big change" }
];

export function nextVersion(name, size) {
  const [, major, minor, patch] = name?.match(/^(\d+)\.(\d+)\.(\d+)$/)?.map(Number) ?? [];
  if (major === undefined) return "1.0.0";
  if (size === "major") return `${major + 1}.0.0`;
  if (size === "minor") return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}
