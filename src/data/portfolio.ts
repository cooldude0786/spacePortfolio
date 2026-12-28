export interface PlanetConfig {
  id: 'forge' | 'orbits' | 'pulsar' | 'nebula';
  index: string;
  name: string;
  subtitle: string;
  tagline: string;
  color: string;
  accentHex: number;
  ringColor: number;
  orbitRadius: number;
  angle: number;
  size: number;
  hasRing: boolean;
  phase2Highlights: string[];
  featuredItems: { title: string; meta: string; detail: string; link?: string }[];
}

export interface BentoBuild {
  id: string;
  tag: string;
  title: string;
  metric: string;
  summary: string;
  stack: string[];
  accent: string;
  link?: string;
}

export interface MemoryPolaroid {
  id: string;
  code: string;
  title: string;
  role: string;
  period: string;
  caption: string;
  tilt: string;
  palette: [string, string];
  badge: string;
  imageUrl?: string;
}

export const SITE_META = {
  monogram: 'KS',
  name: 'KHIZAR SHAIKH',
  punchline: 'Still a noob developer.',
  preloaderText: "Compiling a noob's site...",
  email: 'khizarshaikh.work@gmail.com',
  github: 'https://github.com/cooldude0786',
  linkedin: 'https://www.linkedin.com/in/khizarshaikh-sde',
  oldPortfolio: 'https://cooldude0786.github.io/portfolio/',
};

export const STORY_BEATS = [
  {
    id: 'imagine',
    eyebrow: '01 · PRIMORDIAL CHAOS',
    word: 'Imagine.',
    sub: 'CURIOSITY WITHOUT BOUNDARIES.',
    detail:
      'From wild IoT hardware hacks to speculative AI interfaces — everything starts as raw dust before gravity pulls it into focus.',
  },
  {
    id: 'engineer',
    eyebrow: '02 · GRAVITY & ORDER',
    word: 'Engineer.',
    sub: 'PRECISION UNDER THE HOOD.',
    detail:
      'Turning scattered entropy into multi-tenant backends, sub-second Redis security, and 32× faster automation engines.',
  },
  {
    id: 'ship',
    eyebrow: '03 · WORLDS IGNITED',
    word: 'Ship.',
    sub: 'FROM LAB TO LIVE IMPACT.',
    detail:
      'Crossing the horizon from concept to production — fast systems, published research, and unforgettable craft.',
  },
];

export const PLANETS: PlanetConfig[] = [
  {
    id: 'forge',
    index: '01',
    name: 'THE FORGE',
    subtitle: 'Builds & Scopus R&D',
    tagline: 'Production systems, IoT/AI experiments & peer-reviewed papers.',
    color: '#38BDF8',
    accentHex: 0x38bdf8,
    ringColor: 0xbae6fd,
    orbitRadius: 5.2,
    angle: 2.35,
    size: 0.72,
    hasRing: true,
    phase2Highlights: [
      'Full interactive archive with live demos & GitHub repositories',
      'Hardware/IoT builds: SolarSense Intellilight, BlueSign BLE & TechNanny',
      'Scopus-indexed ResearchGate papers: AIR 2025 & Springer 2024',
    ],
    featuredItems: [
      {
        title: 'Velocity 32× Automation Engine',
        meta: 'PLAYWRIGHT · NODE.JS · CONCURRENCY',
        detail: 'Compressed 8 hours of manual career report processing down to 15 minutes for 400+ users.',
      },
      {
        title: 'Multi-Tenant HRMS & Payroll Core',
        meta: 'NEXT.JS · REDIS RBAC · 14-DAY SHIP',
        detail: 'Architected multi-tenant payroll in 14 days with sub-second Redis access revocation.',
      },
      {
        title: 'CTC Prediction Engine (AIR 2025)',
        meta: 'SCOPUS INDEXED · XGBOOST · 88.7%',
        detail: 'Accepted international paper pairing regression intelligence with full-stack analytics.',
        link: 'https://github.com/cooldude0786',
      },
      {
        title: 'Vision & Edge ERM (Springer 2024)',
        meta: 'SCOPUS INDEXED · YOLOV7 · TESSERACT OCR',
        detail: 'Wireless Android Nearby Share attendance + automated OCR grading cutting clerical work by 80%.',
      },
    ],
  },
  {
    id: 'orbits',
    index: '02',
    name: 'ORBITS',
    subtitle: 'Experience & Memories',
    tagline: 'Teams, shipping sprints & behind-the-scenes Polaroid moments.',
    color: '#F59E0B',
    accentHex: 0xf59e0b,
    ringColor: 0xfde68a,
    orbitRadius: 7.5,
    angle: -2.4,
    size: 0.85,
    hasRing: false,
    phase2Highlights: [
      'Karuyaki IT Services — Junior Software Developer (UJustGrow, Curoverse, Klados)',
      'Edumind — Full Stack & Automation Engineer (QStash + Playwright pipelines)',
      'Viosa Global — Full Stack Developer (32× speedup & Prisma microservice migration)',
    ],
    featuredItems: [
      {
        title: 'Karuyaki IT Services',
        meta: 'APR 2026 – PRESENT',
        detail: 'End-to-end UJustGrow HRMS modules, 14-day payroll core & Figma-to-code prototypes.',
      },
      {
        title: 'Edumind',
        meta: 'FEB 2026 – APR 2026',
        detail: 'Independent Next.js platform, Upstash QStash async mailers & zero-spreadsheet report audits.',
      },
      {
        title: 'Viosa Global',
        meta: 'SEP 2025 – FEB 2026',
        detail: '32× Playwright pipeline acceleration, AptiPro LLM workflows & React→Next/Prisma migration.',
      },
    ],
  },
  {
    id: 'pulsar',
    index: '03',
    name: 'PULSAR',
    subtitle: 'Judge, Workshops & Wins',
    tagline: 'From hackathon competitor to invited Judge & technical mentor.',
    color: '#E2E8F0',
    accentHex: 0xe2e8f0,
    ringColor: 0x94a3b8,
    orbitRadius: 9.4,
    angle: -0.75,
    size: 0.64,
    hasRing: true,
    phase2Highlights: [
      'Invited Technical Judge & Workshop Lead (drop event photos & dates in Phase 2)',
      '1st Place — Full-Stack Web Dev Hackathon (Mar 2024)',
      'College Exhibitions, Mini-Project & Final Project Competition Winner',
    ],
    featuredItems: [
      {
        title: 'Invited Judge & Workshop Mentor',
        meta: 'RECENT INVITATIONS · COMMUNITY',
        detail: 'Evaluating student builds, mentoring architecture choices & leading hands-on dev workshops.',
      },
      {
        title: '1st Place · Full-Stack Hackathon',
        meta: 'MAR 2024 · WINNER',
        detail: 'Built and shipped a complete full-stack solution under hackathon clock pressure.',
      },
      {
        title: 'Project & Exhibition Wins',
        meta: 'XAVIER INSTITUTE · 2023–2024',
        detail: 'Multiple 1st-place finishes across Mini-Project and Final-Year Project exhibitions.',
      },
    ],
  },
  {
    id: 'nebula',
    index: '04',
    name: 'NEBULA',
    subtitle: 'Ideas, Blog & Stack',
    tagline: 'Wild IoT/AI concepts, essays on engineering & the full toolbelt.',
    color: '#A78BFA',
    accentHex: 0xa78bfa,
    ringColor: 0xddd6fe,
    orbitRadius: 11.2,
    angle: 0.65,
    size: 0.78,
    hasRing: false,
    phase2Highlights: [
      'Dedicated /nebula essays on AI-era LLD/HLD thinking & system velocity',
      'Experimental IoT + hardware concepts (SolarSense, BLE, edge sensors)',
      'Interactive full-stack, infra & Agentic AI constellation map',
    ],
    featuredItems: [
      {
        title: 'Perspective on AI & System Design',
        meta: 'ESSAY · ENGINEERING MINDSET',
        detail: 'Why AI accelerates syntax, while LLD/HLD and real architecture still separate builders.',
      },
      {
        title: 'IoT & Edge Hardware Lab',
        meta: 'ARDUINO · BLE · EMBEDDED',
        detail: '40% street-light power optimization (SolarSense) and smart wireless telemetry.',
      },
    ],
  },
];

export const BENTO_BUILDS: BentoBuild[] = [
  {
    id: 'velocity',
    tag: 'AUTOMATION ENGINE',
    title: '32× Concurrent Pipeline',
    metric: '8h → 15m',
    summary: 'Concurrent Playwright orchestration batching 400+ user career reports with zero manual bottlenecks.',
    stack: ['Node.js', 'Playwright', 'Upstash QStash', 'Nodemailer'],
    accent: 'from-sky-400/20 to-transparent',
  },
  {
    id: 'multitenant',
    tag: 'PRODUCTION SAAS',
    title: 'Multi-Tenant Payroll Core',
    metric: '14 Days',
    summary: 'Solely architected multi-tenant HRMS payroll engine with server-side RBAC and sub-second Redis revocation.',
    stack: ['Next.js', 'Node.js', 'Redis', 'REST RBAC'],
    accent: 'from-amber-400/20 to-transparent',
  },
  {
    id: 'agentic',
    tag: 'AI WORKFLOWS',
    title: 'LLM Evaluation & RAG',
    metric: 'GEMINI · CLAUDE',
    summary: 'End-to-end AptiPro & Job Readiness assessment pipelines powered by structured LLM scoring and Prisma microservices.',
    stack: ['LangChain', 'RAG', 'PostgreSQL', 'Prisma'],
    accent: 'from-violet-400/20 to-transparent',
  },
  {
    id: 'vision-erm',
    tag: 'SCOPUS · SPRINGER & AIR',
    title: 'Published R&D Systems',
    metric: '88.7% · -80%',
    summary: 'XGBoost salary intelligence (AIR 2025) & YOLOv7 + Tesseract OCR wireless attendance framework (Springer 2024).',
    stack: ['XGBoost', 'YOLOv7', 'Tesseract', 'Android BLE'],
    accent: 'from-emerald-400/15 to-transparent',
    link: 'https://github.com/cooldude0786',
  },
];

export const STACK_GROUPS = [
  { label: 'FRONTEND & 3D', items: ['Next.js', 'React', 'Three.js', 'Tailwind', 'shadcn/ui'] },
  { label: 'BACKEND & DATA', items: ['Node.js', 'Express', 'PostgreSQL', 'Prisma', 'MongoDB', 'Redis'] },
  { label: 'INFRA & AUTOMATION', items: ['Docker', 'Playwright', 'Upstash QStash', 'Firebase', 'Supabase'] },
  { label: 'AI, VISION & IOT', items: ['Gemini / Claude', 'LangChain', 'RAG', 'YOLOv8', 'Arduino / BLE'] },
];

export const MEMORY_POLAROIDS: MemoryPolaroid[] = [
  {
    id: 'karuyaki',
    code: 'MEM // 01',
    title: 'Karuyaki IT Services',
    role: 'Junior Software Developer',
    period: '2026 – PRESENT',
    caption: '14-day multi-tenant payroll sprint, RBAC hardening & Klados/Curoverse UIs.',
    tilt: '-rotate-3',
    palette: ['#38BDF8', '#0F172A'],
    badge: 'PRODUCTION',
  },
  {
    id: 'judge-workshop',
    code: 'MEM // 02',
    title: 'Judge & Workshop Stage',
    role: 'Invited Judge & Mentor',
    period: 'RECENT',
    caption: 'From competing in college fests to judging builds & leading live tech workshops.',
    tilt: 'rotate-2',
    palette: ['#F59E0B', '#1C1917'],
    badge: 'COMMUNITY',
  },
  {
    id: 'viosa',
    code: 'MEM // 03',
    title: 'Viosa Global',
    role: 'Full Stack Developer',
    period: '2025 – 2026',
    caption: '32× Playwright acceleration & React monolith to Next.js + Prisma migration.',
    tilt: '-rotate-2',
    palette: ['#A78BFA', '#18181B'],
    badge: '32× SPEED',
  },
  {
    id: 'edumind',
    code: 'MEM // 04',
    title: 'Edumind',
    role: 'Full Stack & Automation',
    period: '2026',
    caption: 'Zero-manual-spreadsheet assessment pipeline & async QStash email infrastructure.',
    tilt: 'rotate-3',
    palette: ['#34D399', '#090D16'],
    badge: 'AUTOMATION',
  },
  {
    id: 'exhibitions',
    code: 'MEM // 05',
    title: 'Hackathons & Scopus R&D',
    role: '1st Place & Author',
    period: '2024 – 2025',
    caption: '1st Place Hackathon win, college exhibitions & Springer / AIR Scopus papers.',
    tilt: '-rotate-1',
    palette: ['#F4F4F6', '#18181B'],
    badge: 'RECOGNITION',
  },
];
