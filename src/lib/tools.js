export const SECTIONS = [
	{ id: 'generative', name: 'Generative' },
	{ id: 'networking', name: 'Networking' },
	{ id: 'guidelines', name: 'Guidelines' },
	{ id: 'tools', name: 'Tools' }
];

export const TOOLS = [
	{
		id: 'ahu',
		name: 'AHU',
		tagline: 'AHU Generator',
		description:
			'',
		section: 'generative',
		url: 'https://gorjanpesovski.github.io/auto-ahu',
		icon: 'tools/auto_ahu.svg',
		openInPage: true
	},
	{
		id: 'settings',
		name: 'Settings',
		tagline: 'Settings Generator',
		description:
			'',
		section: 'generative',
		url: 'https://gorjanpesovski.github.io/auto-settings',
		icon: 'tools/auto_settings.svg',
		openInPage: true
	},
	{
		id: 'main',
		name: 'Main Screen',
		tagline: 'Main Screen Generator',
		description:
			'',
		section: 'generative',
		url: 'https://gorjanpesovski.github.io/auto-main',
		icon: 'tools/auto_main.svg',
		openInPage: true
	},
	{
		id: 'pathfinder',
		name: 'Pathfinder',
		tagline: 'Floor plan, Hydronic Station, Network Topology',
		description:
			'',
		section: 'tools',
		url: 'https://gorjanpesovski.github.io/pathfinder',
		icon: 'tools/pathfinder.svg',
		openInPage: true
	},
	{
		id: 'modex',
		name: 'Modex',
		tagline: 'Modbus TCP Network Testing Tool',
		description:
			'',
		section: 'networking',
		url: 'https://github.com/gorjanpesovski/modex',
		icon: 'tools/modex.svg',
		openInPage: false
	}
];

export function toolSections() {
	let order = 0;

	return SECTIONS.map((section) => ({
		...section,
		tools: TOOLS.filter((tool) => tool.section === section.id).map((tool) => ({
			...tool,
			delay: 0.08 + order++ * 0.07
		}))
	})).filter((section) => section.tools.length > 0);
}
