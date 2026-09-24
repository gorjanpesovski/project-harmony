// Reference material shown on /resources, kept apart from the tool manifest.
// Every section is a plain list: add an entry and it appears on the page.

// Colour palettes, one card each on the page, in this order.
// `usage` is optional and says where the colour belongs.
// `reference` is optional and links the tool the palette is taken from.
export const PALETTES = [
	{
		id: 'text-backgrounds',
		name: 'Text and Backgrounds',
		description: '',
		reference: { name: 'Auto Settings', url: 'https://gorjanpesovski.github.io/auto-settings/' },
		colors: [
			{ name: 'Text/Heading', hex: '#1E293B', usage: 'Titles and setting labels' },
			{ name: 'Subheading', hex: '#475569', usage: 'Subtitles' },
			{ name: 'Panel', hex: '#FFFFFF', usage: 'Settings panel fill' },
			{ name: 'Panel Border', hex: '#9CA9BF', usage: 'Settings panel outline' },
			{ name: 'Background Top', hex: '#F8FAFC', usage: 'Display background gradient start' },
			{ name: 'Background Bottom', hex: '#F1F5F9', usage: 'Display background gradient end' },
			{ name: 'Divider', hex: '#E2E8F0', usage: 'Lines between settings rows' },
		]
	},
	{
		id: 'hydronic-station',
		name: 'Hydronic Station',
		description: '',
		colors: [
			{ name: 'Hot Supply', hex: '#EF4444', usage: 'Heating supply pipe' },
			{ name: 'Hot Return', hex: '#830B0B', usage: 'Heating return pipe' },
			{ name: 'Cold Supply', hex: '#3B82F6', usage: 'Cooling supply pipe' },
			{ name: 'Cold Return', hex: '#063888', usage: 'Cooling return pipe' },
			{ name: 'Glycol Supply', hex: '#A855F7', usage: 'Glycol supply pipe' },
			{ name: 'Glycol Return', hex: '#4C1D95', usage: 'Glycol return pipe' }
		]
	},
	{
		id: 'ahu',
		name: 'AHU',
		description: '',
		colors: [
			{ name: 'Exhaust', hex: '#EF4444', usage: 'Exhaust air duct, out to atmosphere' },
			{ name: 'Intake', hex: '#22C55E', usage: 'Outdoor air intake duct' },
			{ name: 'Supply', hex: '#3B82F6', usage: 'Supply air duct, into the rooms' },
			{ name: 'Return', hex: '#F59E0B', usage: 'Return air duct, back from the rooms' }
		]
	}
];

// External links. `category` groups them on the page, in first-seen order.
export const LINKS = [
	{
		name: 'Font Awesome',
		url: 'https://fontawesome.com/icons',
		description: 'Icon library — search and copy icons.',
		category: 'Icons'
	}
];

// Design guidelines. `rules` are short, one-line statements.
// export const GUIDELINES = [
// 	{
// 		id: 'screens',
// 		title: 'Designing a screen',
// 		summary: 'Example guideline — replace with your own.',
// 		rules: [
// 			'Use only colours from the palettes above.',
// 			'Keep one primary action per view.',
// 			'Align everything to a consistent grid.'
// 		]
// 	}
// ];

export function linkGroups() {
	const groups = new Map();
	for (const link of LINKS) {
		const category = link.category || 'Other';
		if (!groups.has(category)) groups.set(category, []);
		groups.get(category).push(link);
	}
	return [...groups].map(([name, links]) => ({ name, links }));
}
