import type { GalaxyFieldSpec, GalaxyMorphology } from '../webgl/GalaxyField';

export type GalaxyId = 'origin' | 'career' | 'stage';

export interface MoonItem {
  id: string;
  badge: string;
  title: string;
  period?: string;
  summary: string;
  concepts?: string[];
  impact?: string;
  link?: string;
}

export interface GalaxyPlanet {
  id: string;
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
  moons: MoonItem[];
}

export interface SolarSystemConfig {
  id: string;
  index: string;
  name: string;
  role: string;
  period: string;
  tagline: string;
  color: string;
  accentHex: number;
  starName: string;
  position: [number, number, number];
  planets: GalaxyPlanet[];
}

export interface GalaxyConfig {
  id: GalaxyId;
  index: string;
  name: string;
  shortLabel: string;
  subtitle: string;
  tagline: string;
  color: string;
  accentHex: number;
  morphology: GalaxyMorphology;
  seed: number;
  radius: number;
  arms: number;
  armTightness: number;
  starCount: number;
  gasDustCount: number;
  center: [number, number, number];
  tilt: [number, number, number];
  solarSystems: SolarSystemConfig[];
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
    eyebrow: '01 · DEEP-FIELD GENESIS',
    word: 'Imagine.',
    sub: 'BIG BANG EXPANDING INTO GALAXIES.',
    detail:
      'Primordial plasma cools and condenses into distinct galactic structures across deep space.',
  },
  {
    id: 'engineer',
    eyebrow: '02 · LEVEL 1 · GALACTIC DEEP FIELD',
    word: 'Explore.',
    sub: 'SELECT ANY GALAXY TO DIVE IN · RIGHT-DRAG TO ORBIT.',
    detail:
      'Grand-design spiral, barred spiral, and irregular starburst systems—click any core to enter its solar system.',
  },
  {
    id: 'ship',
    eyebrow: '03 · BEYOND THE HORIZON',
    word: 'Ship.',
    sub: 'KEEP SCROLLING FOR HIGHLIGHTS & CONTACT.',
    detail:
      'Cross past the deep field into production impact, zero-G memories, and the closing horizon.',
  },
];

export const GALAXIES: GalaxyConfig[] = [
  {
    id: 'origin',
    index: '01',
    name: 'ORIGIN',
    shortLabel: '4 Star Systems',
    subtitle: 'College Projects · Wins · LOA/LOR · Scopus R&D',
    tagline: 'Where curiosity ignited — competitions won, sessions taught, internships & international papers.',
    color: '#38BDF8',
    accentHex: 0x38bdf8,
    morphology: 'spiral',
    seed: 104729,
    radius: 6.4,
    arms: 3,
    armTightness: 2.35,
    starCount: 21000,
    gasDustCount: 1650,
    center: [-11.8, 4.2, -5.2],
    tilt: [0.88, 0.34, -0.26],
    solarSystems: [
      {
        id: 'college-projects',
        index: '01',
        name: 'COLLEGE PROJECTS',
        role: 'Hardware · IoT · Socket Systems',
        period: '2021 – 2025',
        tagline: 'Hands-on embedded hardware, BLE attendance & real-time software builds shipped during Diploma & B.E. IT.',
        color: '#38BDF8',
        accentHex: 0x38bdf8,
        starName: 'XAVIER HARDWARE STAR',
        position: [-6.4, 1.3, -0.8],
        planets: [
          {
            id: 'solarsense-technanny',
            index: '01',
            name: 'SOLARSENSE & TECHNANNY',
            subtitle: 'IoT · Embedded Telemetry',
            tagline: 'Adaptive smart street-light power management and IoE health monitoring.',
            color: '#38BDF8',
            accentHex: 0x38bdf8,
            ringColor: 0xbae6fd,
            orbitRadius: 4.5,
            angle: 2.25,
            size: 0.72,
            hasRing: true,
            moons: [
              {
                id: 'solarsense',
                badge: 'IOT · EMBEDDED',
                title: 'SolarSense Intellilight',
                summary: 'Smart street-light power management controller built with Arduino sensors and adaptive dimming.',
                concepts: ['Embedded Power Management', 'Sensor Telemetry', 'Arduino C++'],
                impact: '40% power consumption reduction',
              },
              {
                id: 'technanny',
                badge: 'IOE · HEALTH',
                title: 'TechNanny Smart Cradle',
                summary: 'IoE baby health and cry-monitoring cradle with real-time sensor alerts.',
                concepts: ['IoE Edge Monitoring', 'Real-Time Alerts'],
              },
            ],
          },
          {
            id: 'bluesign-lanchat',
            index: '02',
            name: 'BLUESIGN & LAN CHAT',
            subtitle: 'BLE · Sockets · NLP',
            tagline: 'Proximity-verified wireless attendance and offline-first cross-language chat.',
            color: '#60A5FA',
            accentHex: 0x60a5fa,
            ringColor: 0xbfdbfe,
            orbitRadius: 7.2,
            angle: -1.85,
            size: 0.66,
            hasRing: false,
            moons: [
              {
                id: 'bluesign',
                badge: 'BLE · MOBILE + SOCKET',
                title: 'BlueSign Bluetooth Attendance',
                summary: 'Proximity-verified wireless attendance engine using Flutter BLE scanning and live Socket.io sync.',
                concepts: ['BLE Advertising & RSSI', 'WebSockets', 'Node.js + Flutter'],
              },
              {
                id: 'lanchat',
                badge: 'NLP · LOCAL NETWORK',
                title: 'Multi-Linguistic LAN Chat',
                summary: 'Offline-first LAN messaging app with live Google NLP cross-language translation.',
                concepts: ['Socket.io Rooms', 'NLP Translation', 'Express.js'],
              },
            ],
          },
        ],
      },
      {
        id: 'wins-exhibitions',
        index: '02',
        name: 'WINS & EXHIBITIONS',
        role: 'Hackathons · Project Exhibitions',
        period: '2023 – 2024',
        tagline: 'Competing under pressure and winning across college exhibitions and hackathons.',
        color: '#60A5FA',
        accentHex: 0x60a5fa,
        starName: 'PODIUM BEACON',
        position: [-1.4, -1.5, 2.2],
        planets: [
          {
            id: 'hackathon-win-planet',
            index: '01',
            name: 'HACKATHON 1ST PLACE',
            subtitle: 'Full-Stack Web Dev Sprint',
            tagline: 'Built and pitched a complete production-style full-stack build to claim 1st place.',
            color: '#60A5FA',
            accentHex: 0x60a5fa,
            ringColor: 0xbfdbfe,
            orbitRadius: 4.5,
            angle: 2.35,
            size: 0.72,
            hasRing: true,
            moons: [
              {
                id: 'hackathon-1st',
                badge: '1ST PLACE',
                title: 'Full-Stack Web Dev Hackathon',
                period: 'MAR 2024',
                summary: 'Built and pitched a complete production-style full-stack build to claim 1st place.',
                impact: '1st Place Overall',
              },
            ],
          },
          {
            id: 'exhibition-win-planet',
            index: '02',
            name: 'EXHIBITION VICTORIES',
            subtitle: 'Final & Mini Project Showcases',
            tagline: 'Recognized across back-to-back college project exhibitions for engineering execution and live demos.',
            color: '#38BDF8',
            accentHex: 0x38bdf8,
            ringColor: 0xbae6fd,
            orbitRadius: 7.0,
            angle: -0.65,
            size: 0.64,
            hasRing: false,
            moons: [
              {
                id: 'final-project-win',
                badge: 'WINNER',
                title: 'Final & Mini Project Competitions',
                period: '2023 – 2024',
                summary: 'Recognized across multiple college project exhibitions for engineering execution and live demos.',
                impact: 'Back-to-Back Exhibition Winner',
              },
            ],
          },
        ],
      },
      {
        id: 'sessions-loa-lor',
        index: '03',
        name: 'SESSIONS · LOA · LOR',
        role: 'Peer Mentor · Credentials',
        period: '2023 – 2025',
        tagline: 'Stepping onto the college podium early — peer workshops, Letters of Appreciation & Recommendations.',
        color: '#E2E8F0',
        accentHex: 0xe2e8f0,
        starName: 'MENTOR CORE',
        position: [3.2, 2.0, -1.4],
        planets: [
          {
            id: 'peer-sessions-planet',
            index: '01',
            name: 'TECHNICAL SESSIONS',
            subtitle: 'Speaker & Peer Mentor',
            tagline: 'Conducted hands-on coding & project-architecture sessions for juniors and peers at Xavier Institute.',
            color: '#E2E8F0',
            accentHex: 0xe2e8f0,
            ringColor: 0x94a3b8,
            orbitRadius: 4.6,
            angle: 2.15,
            size: 0.7,
            hasRing: true,
            moons: [
              {
                id: 'college-sessions',
                badge: 'SPEAKER · PEER MENTOR',
                title: 'Technical Sessions Taken in College',
                summary: 'Conducted hands-on coding & project-architecture sessions for juniors and peers at Xavier Institute.',
                concepts: ['Live Code Walkthroughs', 'Full-Stack Fundamentals', 'Project Mentorship'],
              },
            ],
          },
          {
            id: 'loa-lor-planet',
            index: '02',
            name: 'LOA & LOR CREDENTIALS',
            subtitle: 'Faculty & Stage Recognition',
            tagline: 'Formal Letters of Appreciation for stage leadership and faculty Letters of Recommendation.',
            color: '#38BDF8',
            accentHex: 0x38bdf8,
            ringColor: 0xbae6fd,
            orbitRadius: 7.2,
            angle: -1.9,
            size: 0.66,
            hasRing: false,
            moons: [
              {
                id: 'loa-lor',
                badge: 'CREDENTIALS',
                title: 'LOA & LOR Collection',
                summary: 'Formal Letters of Appreciation (LOA) for technical/event leadership and faculty Letters of Recommendation (LOR).',
                concepts: ['DAB Invited Member (Aug 2024)', 'Transmission & Stage Leadership'],
              },
            ],
          },
        ],
      },
      {
        id: 'internships-scopus',
        index: '04',
        name: 'INTERNSHIPS & SCOPUS',
        role: 'Springer 2024 · AIR 2025 · Internships',
        period: '2023 – 2025',
        tagline: 'Bridging college internships with peer-reviewed international Scopus publications.',
        color: '#34D399',
        accentHex: 0x34d399,
        starName: 'RESEARCH BINARY',
        position: [6.8, -0.7, 1.3],
        planets: [
          {
            id: 'ctc-air-planet',
            index: '01',
            name: 'CTC ENGINE · AIR 2025',
            subtitle: 'XGBoost Regression R&D',
            tagline: 'Accepted Scopus publication combining XGBoost intelligence with full-stack analytics.',
            color: '#34D399',
            accentHex: 0x34d399,
            ringColor: 0xa7f3d0,
            orbitRadius: 4.4,
            angle: 2.35,
            size: 0.76,
            hasRing: true,
            moons: [
              {
                id: 'ctc-air',
                badge: 'SCOPUS · AIR 2025 (ACCEPTED)',
                title: 'CTC Salary Prediction Engine',
                summary: 'XGBoost regression intelligence + full-stack Node.js analytics helping students benchmark career outcomes.',
                concepts: ['XGBoost Regression', 'Feature Engineering', 'Node.js + Flask'],
                impact: '88.7% Prediction Accuracy',
                link: 'https://github.com/cooldude0786',
              },
            ],
          },
          {
            id: 'erm-springer-planet',
            index: '02',
            name: 'ERM · SPRINGER 2024',
            subtitle: 'YOLOv7 + Tesseract OCR',
            tagline: 'Published wireless Nearby Share attendance and automated grading framework.',
            color: '#38BDF8',
            accentHex: 0x38bdf8,
            ringColor: 0xbae6fd,
            orbitRadius: 6.8,
            angle: -2.15,
            size: 0.68,
            hasRing: false,
            moons: [
              {
                id: 'erm-springer',
                badge: 'SCOPUS · SPRINGER 2024',
                title: 'Educational Resource Management (ERM)',
                summary: 'Android Nearby Share wireless attendance + Tesseract OCR & YOLOv7 automated grading framework.',
                concepts: ['YOLOv7 + Tesseract OCR', 'Wireless Nearby Share', 'ERP Optimization'],
                impact: '80% Clerical Workload Reduction',
              },
            ],
          },
          {
            id: 'internships-planet',
            index: '03',
            name: 'INDUSTRY INTERNSHIPS',
            subtitle: 'Diploma (89.5%) & B.E. IT (8.44)',
            tagline: 'Transitioned directly from academic internships into multi-tenant production teams.',
            color: '#E2E8F0',
            accentHex: 0xe2e8f0,
            ringColor: 0x94a3b8,
            orbitRadius: 9.0,
            angle: -0.4,
            size: 0.62,
            hasRing: false,
            moons: [
              {
                id: 'college-internships',
                badge: 'INTERNSHIP FOUNDATION',
                title: 'Engineering Internships → Production',
                period: '2023 – 2025',
                summary: 'Transitioned from Diploma (89.5%) & B.E. IT (8.44 CGPA) internships directly into multi-tenant production teams.',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'career',
    index: '02',
    name: 'CAREER',
    shortLabel: '3 Solar Systems',
    subtitle: 'Viosa Global · Edumind · Karuyaki IT',
    tagline: 'Three distinct production solar systems — each company its own star orbiting builds, concepts & recognition.',
    color: '#F59E0B',
    accentHex: 0xf59e0b,
    morphology: 'barred',
    seed: 224737,
    radius: 7.4,
    arms: 2,
    armTightness: 2.15,
    starCount: 26000,
    gasDustCount: 1950,
    center: [0.4, -2.4, 0.8],
    tilt: [0.82, -0.24, 0.16],
    solarSystems: [
      {
        id: 'viosa',
        index: '01',
        name: 'VIOSA GLOBAL',
        role: 'Full Stack Developer',
        period: 'SEP 2025 – FEB 2026',
        tagline: 'Where worker-based architecture, concurrent automation & monolith-to-microservice migration clicked.',
        color: '#F59E0B',
        accentHex: 0xf59e0b,
        starName: 'VIOSA CORE STAR',
        position: [-6.0, 1.2, 1.2],
        planets: [
          {
            id: 'viosa-concepts',
            index: '01',
            name: 'WORKER ARCHITECTURE',
            subtitle: 'Concept Learned · 32× Speedup',
            tagline: 'Isolated concurrent Playwright worker pools batching 400+ reports without memory collapse.',
            color: '#F59E0B',
            accentHex: 0xf59e0b,
            ringColor: 0xfde68a,
            orbitRadius: 4.5,
            angle: 2.35,
            size: 0.78,
            hasRing: true,
            moons: [
              {
                id: 'viosa-concepts-moon',
                badge: 'CONCEPT LEARNED',
                title: 'Worker-Based Architecture & Concurrency',
                summary: 'Designed isolated concurrent Playwright worker pools to process heavy career reports reliably without memory collapse.',
                concepts: ['Worker-Based Architecture', 'Concurrent Browser Pools', 'Queue Throttling'],
                impact: '32× Acceleration (8h → 15m for 400 users)',
              },
            ],
          },
          {
            id: 'viosa-works',
            index: '02',
            name: 'APTIPRO & MICROSERVICES',
            subtitle: 'Works · Sep 2025 – Feb 2026',
            tagline: 'Owned Next.js + Node.js LLM evaluation modules and migrated React 17 + Mongoose monolith.',
            color: '#38BDF8',
            accentHex: 0x38bdf8,
            ringColor: 0xbae6fd,
            orbitRadius: 7.0,
            angle: -2.1,
            size: 0.7,
            hasRing: false,
            moons: [
              {
                id: 'viosa-works-moon',
                badge: 'WORKS · SEP 2025 – FEB 2026',
                title: 'AptiPro, Job Readiness & Microservice Migration',
                summary: 'Owned Next.js + Node.js LLM evaluation modules and migrated React 17 + Mongoose monolith to Next.js + Prisma microservices.',
                concepts: ['Prisma Schema Redesign', 'LLM Evaluation Pipelines', 'Monolith Migration'],
              },
            ],
          },
          {
            id: 'viosa-memories',
            index: '03',
            name: 'BATCH STABILITY',
            subtitle: 'Recognition & Memories',
            tagline: 'Eliminated high-throughput batch bottlenecks in a lean 3-person engineering team.',
            color: '#34D399',
            accentHex: 0x34d399,
            ringColor: 0xa7f3d0,
            orbitRadius: 9.2,
            angle: -0.45,
            size: 0.64,
            hasRing: false,
            moons: [
              {
                id: 'viosa-memories-moon',
                badge: 'RECOGNITION & MEMORIES',
                title: 'Eliminating Batch Bottlenecks in a 3-Person Team',
                summary: 'Maintained production stability during high-throughput batch runs while avoiding additional hiring overhead.',
              },
            ],
          },
        ],
      },
      {
        id: 'edumind',
        index: '02',
        name: 'EDUMIND',
        role: 'Full Stack & Automation',
        period: 'FEB – APR 2026',
        tagline: 'Owning independent web infrastructure, async queues, and zero-spreadsheet assessment audits.',
        color: '#34D399',
        accentHex: 0x34d399,
        starName: 'EDUMIND QUEUE STAR',
        position: [0.2, 2.3, -2.0],
        planets: [
          {
            id: 'edumind-concepts',
            index: '01',
            name: 'ASYNC EVENT QUEUES',
            subtitle: 'Concept Learned · QStash',
            tagline: 'Decoupled heavy campaign & parent report delivery with idempotent retries and audit trails.',
            color: '#34D399',
            accentHex: 0x34d399,
            ringColor: 0xa7f3d0,
            orbitRadius: 4.5,
            angle: 2.2,
            size: 0.74,
            hasRing: true,
            moons: [
              {
                id: 'edumind-concepts-moon',
                badge: 'CONCEPT LEARNED',
                title: 'Asynchronous Event Queues & Audit Trails',
                summary: 'Decoupled heavy campaign & parent report delivery using Upstash QStash + Nodemailer with traceable audit logs.',
                concepts: ['Upstash QStash', 'Idempotent Retries', 'Automated Report Auditing'],
              },
            ],
          },
          {
            id: 'edumind-works',
            index: '02',
            name: 'INDEPENDENT PLATFORM',
            subtitle: 'Works · 3 Admin Modules',
            tagline: 'Built auth, lead capture, email campaigns, media assets & Playwright report pipelines solo.',
            color: '#38BDF8',
            accentHex: 0x38bdf8,
            ringColor: 0xbae6fd,
            orbitRadius: 7.2,
            angle: -1.75,
            size: 0.68,
            hasRing: false,
            moons: [
              {
                id: 'edumind-works-moon',
                badge: 'WORKS · FEB – APR 2026',
                title: 'Independent Next.js Platform & 3 Admin Modules',
                summary: 'Built lead capture, auth, subscriber management, email campaigns, media assets & Playwright report pipelines solo.',
                impact: 'Zero Manual Spreadsheet Handling',
              },
            ],
          },
        ],
      },
      {
        id: 'karuyaki',
        index: '03',
        name: 'KARUYAKI IT',
        role: 'Junior Software Developer',
        period: 'APR 2026 – PRESENT',
        tagline: 'Multi-tenant SaaS HRMS architecture, sub-second security revocation, and design-token UI delivery.',
        color: '#38BDF8',
        accentHex: 0x38bdf8,
        starName: 'KARUYAKI SAAS STAR',
        position: [6.2, -0.6, 1.4],
        planets: [
          {
            id: 'karuyaki-concepts',
            index: '01',
            name: 'RBAC & REDIS REVOCATION',
            subtitle: 'Concept Learned · Security',
            tagline: 'Multi-tenant isolation, server-side REST RBAC validation, and sub-second Redis token revocation.',
            color: '#38BDF8',
            accentHex: 0x38bdf8,
            ringColor: 0xbae6fd,
            orbitRadius: 4.5,
            angle: 2.3,
            size: 0.8,
            hasRing: true,
            moons: [
              {
                id: 'karuyaki-concepts-moon',
                badge: 'CONCEPT LEARNED',
                title: 'Multi-Tenant Isolation, RBAC & Redis Revocation',
                summary: 'Migrated workflows to server-side REST validation with role-based access control and Redis sub-second token revocation.',
                concepts: ['Multi-Tenant Data Modeling', 'Server-Side RBAC', 'Redis Sub-Second Revocation'],
              },
            ],
          },
          {
            id: 'karuyaki-works',
            index: '02',
            name: 'UJUSTGROW & KLADOS',
            subtitle: 'Works · Apr 2026 – Present',
            tagline: 'Solely architected multi-tenant payroll engine in 14 days plus Curoverse & Klados builds.',
            color: '#F59E0B',
            accentHex: 0xf59e0b,
            ringColor: 0xfde68a,
            orbitRadius: 7.1,
            angle: -2.05,
            size: 0.74,
            hasRing: true,
            moons: [
              {
                id: 'karuyaki-works-moon',
                badge: 'WORKS · APR 2026 – PRESENT',
                title: 'UJustGrow Payroll, Curoverse & Klados',
                summary: 'Solely architected multi-tenant payroll engine in 14 days; shipped Figma-to-code component libraries & Klados group chat workflows.',
                impact: '14-Day Payroll Deployment',
              },
            ],
          },
          {
            id: 'karuyaki-memories',
            index: '03',
            name: 'OWNERSHIP & CRAFT',
            subtitle: 'Recognition & Memories',
            tagline: 'Auditable attendance adjustment logs, server-side pagination, and shared design-token composers.',
            color: '#A78BFA',
            accentHex: 0xa78bfa,
            ringColor: 0xddd6fe,
            orbitRadius: 9.4,
            angle: -0.45,
            size: 0.66,
            hasRing: false,
            moons: [
              {
                id: 'karuyaki-memories-moon',
                badge: 'RECOGNITION & MEMORIES',
                title: 'End-to-End Ownership Across Modules',
                summary: 'Delivered auditable attendance adjustment histories, server-side pagination, and shared design-token chat composers.',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'stage',
    index: '03',
    name: 'STAGE & LAB',
    shortLabel: '3 Star Systems',
    subtitle: 'Side Projects · Workshops · Judge · Essays',
    tagline: 'Returning as an invited Judge & Workshop lead, while tinkering on side projects and engineering essays.',
    color: '#A78BFA',
    accentHex: 0xa78bfa,
    morphology: 'irregular',
    seed: 350377,
    radius: 5.8,
    arms: 2,
    armTightness: 1.8,
    starCount: 17000,
    gasDustCount: 1450,
    center: [12.4, 3.0, -6.4],
    tilt: [1.02, -0.36, 0.28],
    solarSystems: [
      {
        id: 'side-projects',
        index: '01',
        name: 'SIDE PROJECTS',
        role: 'WebGL · IoT · Agentic AI',
        period: 'ONGOING',
        tagline: 'Self-driven experiments built out of pure curiosity outside office hours.',
        color: '#A78BFA',
        accentHex: 0xa78bfa,
        starName: 'SHADER LAB STAR',
        position: [-5.6, 1.0, 1.0],
        planets: [
          {
            id: 'space-portfolio-planet',
            index: '01',
            name: 'COSMIC PORTFOLIO',
            subtitle: 'Three.js · GLSL · WebGL',
            tagline: 'GPU galaxy simulation, clearcoat shaders, CubeCamera reflections & scroll-scrubbed spatial flight.',
            color: '#A78BFA',
            accentHex: 0xa78bfa,
            ringColor: 0xddd6fe,
            orbitRadius: 4.5,
            angle: 2.25,
            size: 0.74,
            hasRing: true,
            moons: [
              {
                id: 'space-portfolio',
                badge: 'THREE.JS · GLSL',
                title: 'Big Bang Cosmic Portfolio',
                summary: '90k+ GPU particles, clearcoat flake shaders, CubeCamera reflections & scroll-scrubbed spatial navigation.',
                concepts: ['GLSL Vertex Morphing', 'MeshPhysicalMaterial Clearcoat', 'Lenis + GSAP'],
                link: 'https://github.com/cooldude0786/spacePortfolio',
              },
            ],
          },
          {
            id: 'github-lab-planet',
            index: '02',
            name: 'IOT & AGENTIC LAB',
            subtitle: 'Hardware · CV · Agents',
            tagline: 'Open-source repositories blending embedded hardware, computer vision & Agentic LLM workflows.',
            color: '#38BDF8',
            accentHex: 0x38bdf8,
            ringColor: 0xbae6fd,
            orbitRadius: 7.0,
            angle: -1.85,
            size: 0.66,
            hasRing: false,
            moons: [
              {
                id: 'github-lab',
                badge: 'FULL SPECTRUM',
                title: 'IoT, Vision & Agentic Experiments',
                summary: 'Open-source repositories blending embedded hardware, computer vision & Agentic LLM workflows.',
                link: 'https://github.com/cooldude0786',
              },
            ],
          },
        ],
      },
      {
        id: 'workshops-judge',
        index: '02',
        name: 'WORKSHOPS & JUDGE',
        role: 'Invited Speaker · Official Judge',
        period: 'RECENT INVITATIONS',
        tagline: 'Full-circle moment — returning from student competitions as an invited Workshop Lead & official Judge.',
        color: '#F59E0B',
        accentHex: 0xf59e0b,
        starName: 'PODIUM STAR',
        position: [0.4, 2.1, -1.5],
        planets: [
          {
            id: 'workshops-planet',
            index: '01',
            name: 'WORKSHOPS TAKEN',
            subtitle: 'Technical Workshop Lead',
            tagline: 'Invited to conduct hands-on workshops bridging real-world full-stack architecture & AI workflows.',
            color: '#F59E0B',
            accentHex: 0xf59e0b,
            ringColor: 0xfde68a,
            orbitRadius: 4.5,
            angle: 2.3,
            size: 0.72,
            hasRing: true,
            moons: [
              {
                id: 'recent-workshop',
                badge: 'RECENT INVITATION',
                title: 'Technical Workshop Lead',
                summary: 'Invited to conduct hands-on workshops bridging real-world full-stack architecture, automation, and AI workflows.',
                concepts: ['Live System Building', 'Architecture Thinking', 'Student Q&A'],
              },
            ],
          },
          {
            id: 'judge-planet',
            index: '02',
            name: 'INVITED JUDGE',
            subtitle: 'Organizational Judging Panel',
            tagline: 'Evaluating engineering builds on real-world feasibility, system design & live execution.',
            color: '#F4F4F6',
            accentHex: 0xf4f4f6,
            ringColor: 0xcbd5e1,
            orbitRadius: 7.1,
            angle: -1.9,
            size: 0.68,
            hasRing: true,
            moons: [
              {
                id: 'org-judge',
                badge: 'OFFICIAL JUDGE',
                title: 'Organization & Hackathon Judging Panel',
                summary: 'Invited by organizations to evaluate engineering projects on real-world feasibility, system design & live execution.',
                concepts: ['Architecture Review', 'Scalability Evaluation', 'Product Critique'],
              },
            ],
          },
        ],
      },
      {
        id: 'ideas-blog',
        index: '03',
        name: 'IDEAS & BLOG',
        role: 'Engineering Essays & AI Perspectives',
        period: 'NOTES',
        tagline: 'Notes on how software engineering shifts in the era of AI, worker isolation & high-craft UI.',
        color: '#38BDF8',
        accentHex: 0x38bdf8,
        starName: 'ARCHITECT STAR',
        position: [5.8, -0.6, 1.2],
        planets: [
          {
            id: 'ai-perspective-planet',
            index: '01',
            name: 'SYNTAX VS ARCHITECTURE',
            subtitle: 'AI Leverage · LLD / HLD',
            tagline: 'When AI writes boilerplate in seconds, leverage shifts to data modeling, concurrency & failure recovery.',
            color: '#38BDF8',
            accentHex: 0x38bdf8,
            ringColor: 0xbae6fd,
            orbitRadius: 4.5,
            angle: 2.25,
            size: 0.7,
            hasRing: false,
            moons: [
              {
                id: 'ai-perspective',
                badge: 'ESSAY',
                title: 'Perspective on AI: Syntax vs. Architecture',
                summary: 'When AI writes boilerplate in seconds, real leverage moves to LLD/HLD, data modeling, concurrency & failure recovery.',
                concepts: ['LLD / HLD', 'Worker Isolation', 'Human Taste'],
              },
            ],
          },
        ],
      },
    ],
  },
];

export const BENTO_BUILDS: BentoBuild[] = [
  {
    id: 'velocity',
    tag: 'VIOSA · WORKER ARCHITECTURE',
    title: '32× Concurrent Pipeline',
    metric: '8h → 15m',
    summary: 'Concurrent Playwright worker architecture batching 400+ user career reports with zero manual bottlenecks.',
    stack: ['Node.js', 'Playwright', 'Workers', 'Next.js'],
    accent: 'from-sky-400/20 to-transparent',
  },
  {
    id: 'multitenant',
    tag: 'KARUYAKI · PRODUCTION SAAS',
    title: 'Multi-Tenant Payroll Core',
    metric: '14 Days',
    summary: 'Solely architected multi-tenant HRMS payroll engine with server-side RBAC and sub-second Redis revocation.',
    stack: ['Next.js', 'Node.js', 'Redis', 'REST RBAC'],
    accent: 'from-amber-400/20 to-transparent',
  },
  {
    id: 'edumind-async',
    tag: 'EDUMIND · ASYNC QUEUES',
    title: 'Zero-Spreadsheet Infra',
    metric: 'QSTASH · AUDIT',
    summary: 'Independent Next.js platform with 3 admin modules, Upstash QStash async delivery & Playwright report audits.',
    stack: ['Upstash QStash', 'Nodemailer', 'Playwright', 'Next.js'],
    accent: 'from-violet-400/20 to-transparent',
  },
  {
    id: 'vision-erm',
    tag: 'SCOPUS · SPRINGER & AIR',
    title: 'Published R&D Systems',
    metric: '88.7% · -80%',
    summary: 'XGBoost salary intelligence (AIR 2025) & YOLOv7 + Tesseract OCR wireless attendance framework (Springer 2024).',
    stack: ['XGBoost', 'YOLOv7', 'Tesseract', 'Arduino BLE'],
    accent: 'from-emerald-400/15 to-transparent',
    link: 'https://github.com/cooldude0786',
  },
];

export const STACK_GROUPS = [
  { label: 'FRONTEND & 3D', items: ['Next.js', 'React', 'Three.js', 'Tailwind', 'shadcn/ui'] },
  { label: 'BACKEND & DATA', items: ['Node.js', 'Express', 'PostgreSQL', 'Prisma', 'MongoDB', 'Redis'] },
  { label: 'INFRA & WORKERS', items: ['Docker', 'Playwright', 'Upstash QStash', 'Firebase', 'Supabase'] },
  { label: 'AI, VISION & IOT', items: ['Gemini / Claude', 'LangChain', 'RAG', 'YOLOv8', 'Arduino / BLE'] },
];

export const MEMORY_POLAROIDS: MemoryPolaroid[] = [
  {
    id: 'karuyaki',
    code: 'MEM // 01',
    title: 'Karuyaki IT Services',
    role: 'Junior Software Developer',
    period: '2026 – PRESENT',
    caption: '14-day multi-tenant payroll sprint, Redis RBAC & Klados/Curoverse UIs.',
    tilt: '-rotate-3',
    palette: ['#38BDF8', '#0F172A'],
    badge: 'KARUYAKI',
  },
  {
    id: 'judge-workshop',
    code: 'MEM // 02',
    title: 'Judge & Workshop Stage',
    role: 'Invited Judge & Mentor',
    period: 'RECENT',
    caption: 'Called back by organizations to judge builds & lead live workshops.',
    tilt: 'rotate-2',
    palette: ['#F59E0B', '#1C1917'],
    badge: 'STAGE',
  },
  {
    id: 'viosa',
    code: 'MEM // 03',
    title: 'Viosa Global',
    role: 'Full Stack Developer',
    period: '2025 – 2026',
    caption: 'Worker-based architecture, 32× speedup & Next.js + Prisma migration.',
    tilt: '-rotate-2',
    palette: ['#A78BFA', '#18181B'],
    badge: 'VIOSA',
  },
  {
    id: 'edumind',
    code: 'MEM // 04',
    title: 'Edumind',
    role: 'Full Stack & Automation',
    period: '2026',
    caption: 'Solo Next.js infra, async QStash mailers & automated report audits.',
    tilt: 'rotate-3',
    palette: ['#34D399', '#090D16'],
    badge: 'EDUMIND',
  },
  {
    id: 'college-roots',
    code: 'MEM // 05',
    title: 'College · LOA · Scopus',
    role: 'Speaker, Winner & Author',
    period: '2022 – 2025',
    caption: 'Sessions taught, LOA/LORs, hackathon 1st place & Springer / AIR papers.',
    tilt: '-rotate-1',
    palette: ['#F4F4F6', '#18181B'],
    badge: 'ORIGIN',
  },
];

export const AMBIENT_GALAXIES: GalaxyFieldSpec[] = [
  {
    // Giant central cD elliptical anchor uniting the Galaxy Cluster core in deep 3D space
    id: 'cluster-cd-core',
    morphology: 'elliptical',
    seed: 409211,
    center: [-0.6, 2.6, -34.0],
    tilt: [0.35, 0.28, -0.18],
    radius: 8.4,
    arms: 0,
    armTightness: 0,
    starCount: 6200,
    gasDustCount: 520,
    coreTint: '#FEF3C7',
    armTint: '#F59E0B',
    interactive: false,
  },
  {
    // Edge-on disk spiral slicing obliquely NW with razor-sharp dust plane
    id: 'cluster-edgeon-nw',
    morphology: 'spiral',
    seed: 511099,
    center: [-16.5, 11.2, -26.0],
    tilt: [1.48, 0.18, -0.48],
    radius: 5.2,
    arms: 2,
    armTightness: 2.3,
    starCount: 3400,
    gasDustCount: 360,
    coreTint: '#FDE68A',
    armTint: '#60A5FA',
    interactive: false,
  },
  {
    // Edge-on needle spiral SE
    id: 'cluster-edgeon-se',
    morphology: 'spiral',
    seed: 618233,
    center: [15.0, -7.6, -22.0],
    tilt: [1.46, -0.22, 0.38],
    radius: 5.0,
    arms: 2,
    armTightness: 2.4,
    starCount: 3400,
    gasDustCount: 360,
    coreTint: '#FBBF24',
    armTint: '#93C5FD',
    interactive: false,
  },
  {
    id: 'cluster-elliptical-sw',
    morphology: 'elliptical',
    seed: 731903,
    center: [-18.5, -7.2, -24.0],
    tilt: [0.42, 0.5, 0.15],
    radius: 4.2,
    arms: 0,
    armTightness: 0,
    starCount: 3200,
    gasDustCount: 240,
    coreTint: '#FDE68A',
    armTint: '#F59E0B',
    interactive: false,
  },
  {
    id: 'cluster-barred-north',
    morphology: 'barred',
    seed: 819431,
    center: [6.8, 11.6, -38.0],
    tilt: [0.85, 0.2, -0.45],
    radius: 4.6,
    arms: 2,
    armTightness: 2.2,
    starCount: 2600,
    gasDustCount: 260,
    coreTint: '#FDE68A',
    armTint: '#93C5FD',
    interactive: false,
  },
  {
    id: 'cluster-spiral-midwest',
    morphology: 'spiral',
    seed: 902371,
    center: [-7.6, -7.2, -30.0],
    tilt: [1.18, 0.4, -0.22],
    radius: 4.4,
    arms: 3,
    armTightness: 2.35,
    starCount: 2600,
    gasDustCount: 260,
    coreTint: '#FDE68A',
    armTint: '#38BDF8',
    interactive: false,
  },
  {
    id: 'cluster-irregular-east',
    morphology: 'irregular',
    seed: 952107,
    center: [21.5, 9.2, -36.0],
    tilt: [0.95, -0.35, 0.2],
    radius: 4.2,
    arms: 2,
    armTightness: 1.8,
    starCount: 2200,
    gasDustCount: 220,
    coreTint: '#DDD6FE',
    armTint: '#A78BFA',
    interactive: false,
  },
  {
    id: 'cluster-dwarf-far-w',
    morphology: 'elliptical',
    seed: 991243,
    center: [-26.0, 1.8, -46.0],
    tilt: [0.5, 0.2, 0.3],
    radius: 4.0,
    arms: 0,
    armTightness: 0,
    starCount: 2000,
    gasDustCount: 180,
    coreTint: '#FDE68A',
    armTint: '#FBBF24',
    interactive: false,
  },
  {
    id: 'cluster-edgeon-south',
    morphology: 'spiral',
    seed: 103919,
    center: [2.2, -13.2, -42.0],
    tilt: [1.5, 0.1, 0.55],
    radius: 4.4,
    arms: 2,
    armTightness: 2.5,
    starCount: 2000,
    gasDustCount: 200,
    coreTint: '#FDE68A',
    armTint: '#60A5FA',
    interactive: false,
  },
  {
    id: 'cluster-spiral-far-ne',
    morphology: 'spiral',
    seed: 112403,
    center: [10.8, 12.6, -48.0],
    tilt: [1.1, -0.4, -0.3],
    radius: 4.6,
    arms: 2,
    armTightness: 2.3,
    starCount: 2000,
    gasDustCount: 200,
    coreTint: '#FDE68A',
    armTint: '#818CF8',
    interactive: false,
  },
];
