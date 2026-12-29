// What the toolkit holds before anything is changed in it: the palettes and links of the first Harmony site.
export const START = {
  palettes: [
    {
      id: "text-backgrounds", name: "Text and Backgrounds", description: "",
      reference: { name: "Auto Settings", url: "https://gorjanpesovski.github.io/auto-settings/" },
      colors: [
        { name: "Text/Heading", hex: "#1E293B", usage: "Titles and setting labels" },
        { name: "Subheading", hex: "#475569", usage: "Subtitles" },
        { name: "Panel", hex: "#FFFFFF", usage: "Settings panel fill" },
        { name: "Panel Border", hex: "#9CA9BF", usage: "Settings panel outline" },
        { name: "Background Top", hex: "#F8FAFC", usage: "Display background gradient start" },
        { name: "Background Bottom", hex: "#F1F5F9", usage: "Display background gradient end" },
        { name: "Divider", hex: "#E2E8F0", usage: "Lines between settings rows" }
      ]
    },
    {
      id: "hydronic-station", name: "Hydronic Station", description: "", reference: null,
      colors: [
        { name: "Hot Supply", hex: "#EF4444", usage: "Heating supply pipe" },
        { name: "Hot Return", hex: "#830B0B", usage: "Heating return pipe" },
        { name: "Cold Supply", hex: "#3B82F6", usage: "Cooling supply pipe" },
        { name: "Cold Return", hex: "#063888", usage: "Cooling return pipe" },
        { name: "Glycol Supply", hex: "#A855F7", usage: "Glycol supply pipe" },
        { name: "Glycol Return", hex: "#4C1D95", usage: "Glycol return pipe" }
      ]
    },
    {
      id: "ahu", name: "AHU", description: "", reference: null,
      colors: [
        { name: "Exhaust", hex: "#EF4444", usage: "Exhaust air duct, out to atmosphere" },
        { name: "Intake", hex: "#22C55E", usage: "Outdoor air intake duct" },
        { name: "Supply", hex: "#3B82F6", usage: "Supply air duct, into the rooms" },
        { name: "Return", hex: "#F59E0B", usage: "Return air duct, back from the rooms" }
      ]
    }
  ],
  links: [{ id: "font-awesome", name: "Font Awesome", url: "https://fontawesome.com/icons", description: "Icon library, search and copy icons.", category: "Icons" }],
  notes: []
};
