export const GROUPS = [
  { id: "library", name: "Displays" },
  { id: "scripts", name: "Scripts" },
  { id: "object-types", name: "Object types" }
];

export function groupName(id) {
  return GROUPS.find((group) => group.id === id)?.name ?? id;
}

// Names that Harmony shows for the library folders. In atvise they keep their own, which it needs.
export const OWN = "T3-Tech"; // our own displays
const FOLDERS = {
  OBJECTDISPLAYS: OWN,
  CAREL: "Carel",
  MENUSCRIPTS: "Menu scripts",
  QUICKDYNAMICS: "Quick dynamics",
  SERVERSCRIPTS: "Server scripts",
  WEBMIMETHODS: "WebMI methods"
};

export function friendly(name) {
  return name.replace(/^[A-Z]+(?=\.|$)/, (folder) => FOLDERS[folder] ?? folder);
}
