export const site = {
  name: 'Leelansh Kharbanda',
  initials: 'LK',
  positioning:
    'ECE undergraduate working across digital circuits, computer architecture, and software.',
  introduction: 'Digital VLSI, hardware–software co-design, and signal processing.',
  education: 'B.Tech ECE · IIIT Delhi',
  email: 'leelansh24319@iiitd.ac.in',
  github: 'https://github.com/leelanshkharbanda',
  linkedin: 'https://www.linkedin.com/in/leelansh-kharbanda-63a97a235/',
  themes: [
    'Computer architecture',
    'Digital VLSI & RTL',
    'Local-first software',
    'Signal processing',
  ],
} as const;

export const roleLabels = {
  individual: 'Solo',
  'team-project': 'Team project',
  'team-research': 'Team research',
  'team-coursework': 'Group coursework',
} as const;

export const statusLabels = {
  released: 'Released',
  'live-demo': 'Live demo',
  prototype: 'Prototype',
  research: 'Research',
  coursework: 'Coursework',
  archived: 'Archive',
} as const;
