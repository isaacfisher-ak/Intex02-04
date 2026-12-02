// =========================================================================
    // 1. UTILITIES & INLINE SVG BRAND ASSETS (ZERO EXTERNAL JS)
    // =========================================================================
    function esc(v) {
      return String(v == null ? '' : v)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    function deepClone(obj) { return JSON.parse(JSON.stringify(obj)); }
    function nowStamp() {
      const d = new Date();
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + ' ' +
             d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    }

    function logoSVG(dark = false, compact = false) {
      const sz = compact ? 36 : 44;
      const titleColor = dark ? '#FFFFFF' : '#0E4532';
      const subColor = dark ? '#D5E4DD' : '#2B8A9C';
      return `
        <div class="flex items-center gap-2" style="user-select:none;">
          <svg width="${sz}" height="${Math.round(sz * 0.88)}" viewBox="0 0 64 56" fill="none" aria-label="SRCA Logo">
            <path d="M36 10V4M44 12L47 7M50 18L55 15M52 26H58M28 13L25 8" stroke="#D97706" stroke-width="2.6" stroke-linecap="round"/>
            <path d="M27 29C27 22.9 31.9 18 38 18C44.1 18 49 22.9 49 29H27Z" fill="#D97706"/>
            <path d="M12 42C8 30 12 14 27 8C28 20 23 32 14 41L12 42Z" fill="#34A853"/>
            <path d="M13 41C16 30 21 20 26 11" stroke="#EBF4F0" stroke-width="1.8" stroke-linecap="round"/>
            <path d="M8 44C18 34 31 31 44 37C50 40 55 39 58 37C54 45 44 49 32 46C22 43 15 44 8 48V44Z" fill="#2B8A9C"/>
            <path d="M14 49C23 45 33 46 43 49C49 51 54 50 57 48" stroke="#1E6B7A" stroke-width="2.2" stroke-linecap="round"/>
          </svg>
          <div style="line-height:1.15;text-align:left;">
            <div class="font-display font-bold" style="font-size:${compact ? 17 : 22}px;color:${titleColor};">SRCA</div>
            <div style="font-size:10px;font-weight:600;color:${subColor};">Solomon Rise &amp; Care${compact ? '' : ' Association'}</div>
          </div>
        </div>
      `;
    }

    function waveSVG(style = '') {
      return `
        <svg viewBox="0 0 360 90" fill="none" style="${style}" aria-hidden="true">
          <path d="M0 78C65 72 95 24 165 26C235 28 265 68 360 12" stroke="#D5E4DD" stroke-width="12" stroke-linecap="round"/>
          <path d="M40 86C105 78 135 38 205 40C275 42 300 76 360 32" stroke="#EBF4F0" stroke-width="8" stroke-linecap="round"/>
          <polygon points="155,20 170,10 180,24" fill="#D5E4DD" opacity="0.75"/>
          <polygon points="186,25 202,14 210,30" fill="#D5E4DD" opacity="0.65"/>
        </svg>
      `;
    }

    function thumbSVG(theme = 'education') {
      const m = {
        education: ['#0E4532', '#2B8A9C', `<rect x="28" y="34" width="64" height="40" rx="4" fill="#FAF9F5" opacity="0.95"/><line x1="36" y1="46" x2="84" y2="46" stroke="#0E4532" stroke-width="3"/><line x1="36" y1="56" x2="72" y2="56" stroke="#2B8A9C" stroke-width="3"/><circle cx="94" cy="24" r="9" fill="#D97706"/>`],
        water: ['#155E75', '#2B8A9C', `<path d="M60 18C60 18 38 42 38 56C38 68 48 78 60 78C72 78 82 68 82 56C82 42 60 18 60 18Z" fill="#EBF4F0"/>`],
        jobs: ['#0A3325', '#2D6A4F', `<rect x="26" y="42" width="68" height="34" rx="6" fill="#FAF9F5"/><path d="M46 42V34C46 30 49 28 53 28H67C71 28 74 30 74 34V42" stroke="#D97706" stroke-width="4"/>`],
        shelter: ['#165D45', '#34A853', `<path d="M24 52L60 22L96 52H86V76H34V52H24Z" fill="#FAF9F5"/><rect x="52" y="54" width="16" height="22" rx="2" fill="#0E4532"/>`],
      };
      const [c1, c2, ic] = m[theme] || m.education;
      return `<svg viewBox="0 0 120 90" preserveAspectRatio="xMidYMid slice" style="width:100%;height:100%;display:block;"><defs><linearGradient id="tg-${theme}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs><rect width="120" height="90" fill="url(#tg-${theme})"/>${ic}</svg>`;
    }

    // =========================================================================
    // 2. CENTRALIZED STATE (LIVE PUBLIC CONTENT + DRAFTS + VERSION HISTORY)
    // =========================================================================
    const initialLive = {
      home: {
        heroTitle: 'Empowering Communities Across the Solomon Islands',
        heroSubtitle: 'Through education, clean water & shelter, and locally-run small businesses, we partner with Solomon Islanders to build lasting self-reliance.',
        ctaText: 'Get Involved',
        missionStatement: 'Solomon Rise & Care Association (SRCA) walks alongside local villages to expand classrooms, deliver clean water, and launch community-owned businesses.',
        asOfDate: 'Dec 1, 2026',
        pillarSummaries: {
          Education: 'Equipping rural villages with solar-lit learning spaces, local teachers, and offline educational tools.',
          'Basic Human Needs': 'Delivering clean gravity-fed water stations and cyclone-resilient shelter to underserved coastal communities.',
          'Job Creation': 'Launching community-owned small businesses that hire and train local staff before transitioning to independent ownership.',
        },
        faqs: [
          { q: 'How are headline impact numbers calculated?', a: 'Every counter on this page is calculated automatically from approved field entries recorded by SRCA staff in the Solomon Islands â€” never typed in manually.' },
          { q: 'How does SRCAâ€™s job-creation model work?', a: 'We start small local businesses and hire community members first, teaching job and management skills before transitioning to independent ownership.' },
          { q: 'How can universities or businesses partner with SRCA?', a: 'Visit Get Involved or our University Project Board to propose a partnership or apply for a milestone-funded student capstone project.' },
        ],
      },
      about: {
        history: 'Established in 2025 by a couple serving a mission in the Solomon Islands, Solomon Rise & Care Association (SRCA) has grown into a locally anchored charitable association employing ~115 staff across Guadalcanal, Malaita, and Western Province.',
        legalStatus: 'Registered Non-Profit Charitable Association in the Solomon Islands with US donor partnership governance and annual independent financial review.',
        board: [
          { name: 'Mark & Lisa Bennett', role: 'Co-Founders & Board Chairs', bio: 'Founded SRCA in 2025 while serving in Honiara; lead donor stewardship and strategic governance.' },
          { name: 'David Kera', role: 'Honiara Operations Director', bio: 'Oversees ~115 local staff, small business launches, and provincial field logistics.' },
          { name: 'Sarah Jenkins', role: 'US Donor & Partner Relations', bio: 'Coordinates institutional funders, university capstone teams, and annual reporting.' },
          { name: 'Mary Kolo', role: 'Clean Water & Field Lead', bio: 'Leads gravity-fed water engineering and village consent protocols across Malaita and Guadalcanal.' },
        ],
        partners: ['BYU Marriott Global Impact Lab', 'Pacific Horizon Foundation', 'Honiara Community Health', 'Pacific Skills Hub'],
      },
      work: {
        pillars: {
          Education: {
            intro: 'Expanding access to quality primary education and solar-lit village classrooms across rural provinces.',
            goals: ['Build 12 solar-lit village learning hubs by 2027', 'Train 35 local community teachers', 'Deploy offline literacy tablets in Pijin & English'],
            projects: ['Malaita Village Learning Hub (642 students)', 'Isabel Coastal Classroom Expansion (Buala)'],
          },
          'Basic Human Needs': {
            intro: 'Providing reliable gravity-fed clean drinking water and cyclone-resilient family shelter.',
            goals: ['Maintain 50+ community water filtration stations', 'Ensure 100% quarterly water turbidity testing', 'Construct 25 cyclone-resistant family homes'],
            projects: ['East Guadalcanal Clean Water Network (34 stations)', 'Western Province Rainwater & Shelter (19 stations)'],
          },
          'Job Creation': {
            intro: 'Starting sustainable local businesses that hire community members and build lasting career skills.',
            goals: ['Transition 3 SRCA startups to 100% self-sustaining revenue', 'Employ 80+ local community members', 'Provide bookkeeping & management mentorship'],
            projects: ['Honiara Timber & Joinery', 'Solomon Fresh Ice & Cold Chain', 'Guadalcanal Market Gardens'],
          },
        },
        stories: [
          { id: 'ST-1', title: 'Learning Closer to Home', pillar: 'Education', description: 'A solar-lit village learning space in Malaita helps 140 children continue primary education locally.', theme: 'education', status: 'Published', consent: 'Recorded', consentDate: '2026-10-12', childGuardian: true, guardianName: 'Parent Council (Signed)' },
          { id: 'ST-2', title: 'Clean Water, Stronger Community', pillar: 'Basic Human Needs', description: 'Gravity-fed filtration brings reliable safe drinking water to 320 residents in East Guadalcanal.', theme: 'water', status: 'Published', consent: 'Recorded', consentDate: '2026-11-02', childGuardian: false, guardianName: 'N/A' },
          { id: 'ST-3', title: 'Building Skills Through Local Work', pillar: 'Job Creation', description: 'Honiara Timber & Joinery trains 18 young adults in carpentry, bookkeeping, and customer service.', theme: 'jobs', status: 'Published', consent: 'Recorded', consentDate: '2026-11-14', childGuardian: false, guardianName: 'N/A' },
          { id: 'ST-4', title: 'A Safer Place to Call Home', pillar: 'Basic Human Needs', description: 'Families in Western Province complete cyclone-resistant timber homes with rainwater catchment.', theme: 'shelter', status: 'In review', consent: 'Pending', consentDate: 'â€”', childGuardian: true, guardianName: 'Awaiting guardian signature' },
        ],
      },
      map: {
        headline: 'Solomon Islands Impact Map',
        intro: 'Every pin below is fed by approved field entries recorded by SRCA staff. Click any pin to inspect GPS coordinates and verified results.',
      },
      businesses: {
        intro: 'Our job-creation model launches local small businesses and hires community members so they build lasting career and management skills.',
        items: [
          { id: 'BIZ-1', name: 'Honiara Timber & Joinery', description: 'Produces school desks, cyclone-resilient house framing, and local furniture.', employees: 24, startDate: 'Mar 2025', sustainabilityPct: 86, theme: 'jobs' },
          { id: 'BIZ-2', name: 'Solomon Fresh Ice & Cold Chain', description: 'Solar-powered ice blocks helping coastal fishermen preserve daily catch for market.', employees: 16, startDate: 'Jul 2025', sustainabilityPct: 72, theme: 'water' },
          { id: 'BIZ-3', name: 'Guadalcanal Market Gardens', description: 'Sustainable produce farm supplying fresh vegetables to Honiara schools and markets.', employees: 21, startDate: 'Nov 2025', sustainabilityPct: 61, theme: 'shelter' },
        ],
      },
      accountability: {
        intro: 'We publish transparent fund allocations, annual impact reports, and governance documents so donors and institutional funders can verify every dollar.',
        totalHeadline: '$58,400',
        allocations: [
          { label: 'Education & Village Classrooms', amount: 19850 },
          { label: 'Clean Water & Shelter Stations', amount: 18100 },
          { label: 'Small Business Job Creation', amount: 15770 },
          { label: 'Operations & Local Governance', amount: 4680 },
        ],
        docs: [
          { title: '2026 Annual Impact Report (PDF)', updated: 'Nov 2026' },
          { title: 'SRCA Governance & Board Charter', updated: 'Oct 2026' },
          { title: 'Audited Financial Summary FY26', updated: 'Nov 2026' },
        ],
      },
      involved: {
        intro: 'Choose a partnership path below to pre-fill the inquiry form. Every submission routes directly into SRCAâ€™s CRM for rapid follow-up.',
        pathways: [
          { type: 'Donor', title: 'Donors & Funders', description: 'Fund clean water stations, village classrooms, or small business launches.', buttonLabel: 'Start Donor Inquiry' },
          { type: 'University', title: 'Universities', description: 'Sponsor student capstone teams to solve real engineering & literacy challenges.', buttonLabel: 'Propose University Project' },
          { type: 'Business', title: 'Businesses & NGOs', description: 'Partner with mentorship, equipment, or co-funded community initiatives.', buttonLabel: 'Partner as a Business' },
        ],
      },
      university: {
        intro: 'Open real-world problems for university student teams. Approved teams receive milestone-based funding with progress reports at each stage.',
        projects: [
          { id: 'UC-1', title: 'Low-Cost Solar Water Pump Telemetry', pillar: 'Basic Human Needs', funding: '$3,500', milestones: '3 milestones (Prototype, Field Test, Handoff)' },
          { id: 'UC-2', title: 'Offline Pijin & English Literacy App', pillar: 'Education', funding: '$2,800', milestones: '3 milestones (UX, Offline Sync, Pilot)' },
          { id: 'UC-3', title: 'Small Business Cashflow Ledger (SMS)', pillar: 'Job Creation', funding: '$2,200', milestones: '2 milestones (MVP, Honiara Training)' },
        ],
      },
      contact: {
        officeLocation: 'Mendana Ave, Honiara, Solomon Islands & Provo, UT (US Partner Office)',
        footerTagline: 'Established in 2025. Serving communities across the Solomon Islands through education, clean water & shelter, and local job creation.',
        contacts: [
          { name: 'Sarah Jenkins', role: 'US Donor & Partner Relations', email: 'donors@srca.org', phone: '+1 (801) 555-0140' },
          { name: 'David Kera', role: 'Honiara Operations Director', email: 'honiara@srca.org', phone: '+677 21904 (Solomon Islands)' },
        ],
      },
    };

    const state = {
      mode: 'public', // 'public' | 'login' | 'admin'
      publicPage: 'home',
      lastPublicPage: 'Home',
      activePillarTab: 'Education',
      activeMapPinId: 'FE-101',
      preselectedInquiryType: 'Donor',
      mobilePublicMenuOpen: false,

      // Login
      loginStep: 1,
      loginEmail: '',
      loginError: '',
      loginChallenge: '',
      loginSubmitting: false,

      // Admin
      adminPage: 'crm',
      editSiteExpanded: true,
      editWorkPillar: 'Education',
      mobileSidebarOpen: false,
      expandedCrmIds: ['INQ-1001'],
      staffUsers: [],
      staffLoading: false,
      staffError: '',
      staffSubmitting: false,

      auth: (() => {
        const user = window.__STAFF_USER__;
        return user ? {
          isLoggedIn: true,
          name: user.name || user.email,
          initials: (user.name || user.email || 'S').split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
          email: user.email,
          role: user.role || 'Viewer',
        } : { isLoggedIn: false, name: '', initials: '', email: '', role: '' };
      })(),
      staffList: ['Jordan Davis', 'Sarah Jenkins', 'David Kera', 'Unassigned'],

      // CMS Live, Drafts & Version History
      live: deepClone(initialLive),
      drafts: {},
      hasDraft: {},
      versionHistory: {
        home: [{ ts: 'Nov 30, 2026 9:15 AM', by: 'Jordan Davis', note: 'Initial launch snapshot', data: deepClone(initialLive.home) }],
      },

      // Field Entries (Approved feed Public Home counters + Impact Map)
      fieldEntries: [
        { id: 'FE-101', project: 'Malaita Village Learning Hub', province: 'Malaita', pillar: 'Education', date: '2026-11-18', gps: '-8.9833, 160.9000', mapX: 372, mapY: 196, peopleServed: 642, waterStations: 0, startups: 0, employees: 14, note: 'Completed term 3 literacy assessments across 4 coastal villages.', recordedBy: 'David Kera', status: 'Approved', theme: 'education' },
        { id: 'FE-102', project: 'East Guadalcanal Clean Water', province: 'Guadalcanal', pillar: 'Basic Human Needs', date: '2026-11-22', gps: '-9.4456, 159.9729', mapX: 295, mapY: 238, peopleServed: 355, waterStations: 34, startups: 0, employees: 9, note: 'All 34 gravity-fed filtration stations passing turbidity tests.', recordedBy: 'Mary Kolo', status: 'Approved', theme: 'water' },
        { id: 'FE-103', project: 'Western Province Water & Shelter', province: 'Western Province', pillar: 'Basic Human Needs', date: '2026-11-25', gps: '-8.1000, 156.8500', mapX: 156, mapY: 166, peopleServed: 0, waterStations: 19, startups: 0, employees: 12, note: '19 rainwater catchment & filtration stations verified operational.', recordedBy: 'Mary Kolo', status: 'Approved', theme: 'shelter' },
        { id: 'FE-104', project: 'Honiara Social Startups Cluster', province: 'Guadalcanal (Honiara)', pillar: 'Job Creation', date: '2026-11-28', gps: '-9.4333, 159.9500', mapX: 274, mapY: 229, peopleServed: 0, waterStations: 0, startups: 3, employees: 61, note: '3 active SRCA startups employing 61 local community members.', recordedBy: 'David Kera', status: 'Approved', theme: 'jobs' },
        { id: 'FE-105', project: 'Isabel Coastal Classroom Expansion', province: 'Isabel', pillar: 'Education', date: '2026-11-30', gps: '-8.0500, 159.1500', mapX: 248, mapY: 142, peopleServed: 85, waterStations: 0, startups: 0, employees: 4, note: 'New solar classroom opened in Buala; 85 children enrolled with signed guardian consent.', recordedBy: 'David Kera', status: 'Pending', theme: 'education' },
        { id: 'FE-106', project: 'Makira Clean Water Catchment', province: 'Makira', pillar: 'Basic Human Needs', date: '2026-12-01', gps: '-10.4500, 161.9000', mapX: 432, mapY: 292, peopleServed: 0, waterStations: 4, startups: 0, employees: 6, note: 'Installed 4 new village water stations near Kirakira.', recordedBy: 'Mary Kolo', status: 'Pending', theme: 'water' },
      ],

      // CRM
      crmAccuracy: { correct: 28, total: 30 },
      crmFilters: { search: '', type: 'All', status: 'All', pillar: 'All', owner: 'All' },
      crmRecords: [
        {
          id: 'INQ-1001', submitterId: 'SUB-201', repeatSubmitter: false,
          title: 'Dr.', firstName: 'Elena', lastName: 'Vance', email: 'e.vance@university.edu', phone: '+1 (801) 555-0192',
          organization: 'BYU Marriott School â€” Global Impact Lab', role: 'Faculty Director', university: 'Brigham Young University', program: 'IS Capstone',
          inquiryType: 'University', pillars: ['Basic Human Needs', 'Education'], supportTypes: ['Student Projects', 'Expertise'],
          givingRange: 'N/A', country: 'United States', state: 'Utah', sourcePage: 'University Board â†’ Get Involved',
          submittedAt: '2026-11-28 14:22 UTC', newsletterOptIn: true, consentToBeContacted: true,
          message: 'Interested in sponsoring 2 senior capstone teams for solar water pump telemetry and offline literacy tools in Malaita.',
          status: 'In conversation', overdue: false, staffOwner: 'Sarah Jenkins', lastResponseAt: '2026-11-30 16:05 UTC',
          staffNotes: 'Sent capstone rubric PDF. Follow-up Zoom scheduled for Thursday.',
          aiTriageValue: 'High-Value University Partner', aiSpamFlag: 'Clean (0.02)', aiSuggestedOwner: 'Sarah Jenkins', aiOverrideType: 'None',
          aiOverrideLog: ['2026-11-28 14:22 â€” Auto-triaged (Confidence: 96%)'],
          additionalContacts: [{ firstName: 'Liam', lastName: 'Brooks', email: 'l.brooks@university.edu', relation: 'Student Team Lead' }],
        },
        {
          id: 'INQ-1002', submitterId: 'SUB-202', repeatSubmitter: false,
          title: 'Mr.', firstName: 'Marcus', lastName: 'Sterling', email: 'msterling@pacifichorizon.org', phone: '+1 (415) 555-0148',
          organization: 'Pacific Horizon Foundation', role: 'Senior Program Officer', university: '', program: '',
          inquiryType: 'Funder', pillars: ['Education'], supportTypes: ['Funding'],
          givingRange: '$25,000â€“$50,000', country: 'United States', state: 'California', sourcePage: 'Accountability â†’ Get Involved',
          submittedAt: '2026-11-23 09:10 UTC', newsletterOptIn: true, consentToBeContacted: true,
          message: 'Requesting 2026 governance docs and a $25kâ€“$50k rural literacy grant proposal for Malaita Province.',
          status: 'New', overdue: true, staffOwner: 'Unassigned', lastResponseAt: 'No response yet (>5 business days)',
          staffNotes: 'Needs board-approved 2026 governance packet attached to first reply.',
          aiTriageValue: 'Institutional Funder ($25kâ€“$50k)', aiSpamFlag: 'Clean (0.01)', aiSuggestedOwner: 'Sarah Jenkins', aiOverrideType: 'None',
          aiOverrideLog: ['2026-11-23 09:10 â€” Auto-triaged as High-Priority Funder'],
          additionalContacts: [{ firstName: 'Hannah', lastName: 'Cho', email: 'hcho@pacifichorizon.org', relation: 'Grants Manager' }],
        },
        {
          id: 'INQ-1003', submitterId: 'SUB-203', repeatSubmitter: true,
          title: 'Ms.', firstName: 'Elena', lastName: 'Vaki', email: 'elena@pacificskillshub.com', phone: '+677 24810',
          organization: 'Pacific Skills Hub', role: 'Managing Director', university: '', program: '',
          inquiryType: 'Business', pillars: ['Job Creation'], supportTypes: ['Mentoring', 'Expertise'],
          givingRange: 'N/A', country: 'Solomon Islands', state: 'Honiara', sourcePage: 'Businesses â†’ Get Involved',
          submittedAt: '2026-11-25 03:40 UTC', newsletterOptIn: true, consentToBeContacted: true,
          message: 'We can provide pro-bono bookkeeping workshops for SRCA small business managers in Honiara.',
          status: 'Partner/Donor', overdue: false, staffOwner: 'David Kera', lastResponseAt: '2026-11-29 22:15 UTC',
          staffNotes: 'Repeat submitter (matched SUB-203). Workshop dates confirmed for Dec 10â€“12.',
          aiTriageValue: 'Active Strategic Partner', aiSpamFlag: 'Clean (0.01)', aiSuggestedOwner: 'David Kera', aiOverrideType: 'None',
          aiOverrideLog: ['2026-11-25 03:40 â€” Matched existing SubmitterID SUB-203'],
          additionalContacts: [],
        },
        {
          id: 'INQ-1004', submitterId: 'SUB-204', repeatSubmitter: false,
          title: 'Mr.', firstName: 'David', lastName: 'Talo', email: 'david.talo@example.com', phone: '+1 (801) 555-0177',
          organization: 'Individual Donor', role: '', university: '', program: '',
          inquiryType: 'Donor', pillars: ['Basic Human Needs'], supportTypes: ['Funding'],
          givingRange: '$5,000â€“$25,000', country: 'United States', state: 'Utah', sourcePage: 'Impact Map â†’ Get Involved',
          submittedAt: '2026-11-29 19:05 UTC', newsletterOptIn: false, consentToBeContacted: true,
          message: 'Would like to sponsor a complete gravity-fed clean water filtration station in East Guadalcanal.',
          status: 'Contacted', overdue: false, staffOwner: 'Sarah Jenkins', lastResponseAt: '2026-11-30 11:30 UTC',
          staffNotes: 'Sent water station cost breakdown ($4,200 per unit).',
          aiTriageValue: 'Major Individual Donor ($5kâ€“$25k)', aiSpamFlag: 'Clean (0.03)', aiSuggestedOwner: 'Sarah Jenkins', aiOverrideType: 'None',
          aiOverrideLog: ['2026-11-29 19:05 â€” Auto-triaged as Major Donor'],
          additionalContacts: [],
        },
      ],
      aiDonorDraft: '',
      aiDonorSignedOff: false,
    };

    // Helper to get or initialize a page's editable draft
    function getDraft(pageKey) {
      if (!state.drafts[pageKey]) state.drafts[pageKey] = deepClone(state.live[pageKey]);
      return state.drafts[pageKey];
    }
    function markDraft(pageKey) {
      state.hasDraft[pageKey] = true;
    }
    function saveDraftAction(pageKey) {
      getDraft(pageKey);
      state.hasDraft[pageKey] = true;
      showToast('Saved as Draft (not yet visible on the public site).', 'info');
      render();
    }
    function publishPageAction(pageKey, label) {
      const draft = getDraft(pageKey);
      if (!state.versionHistory[pageKey]) state.versionHistory[pageKey] = [];
      state.versionHistory[pageKey].unshift({
        ts: nowStamp(),
        by: state.auth.name,
        note: 'Published update to ' + label,
        data: deepClone(state.live[pageKey]),
      });
      state.live[pageKey] = deepClone(draft);
      state.hasDraft[pageKey] = false;
      showToast(label + ' published live!', 'success');
      render();
    }
    function openVersionHistory(pageKey, label) {
      const hist = state.versionHistory[pageKey] || [];
      const canEdit = state.auth.role !== 'Viewer';
      openModal(`
        <div class="modal-header">
          <h3 class="font-display font-bold">Version History â€” ${esc(label)}</h3>
          <button onclick="closeModal()" style="background:none;border:none;color:#fff;font-size:20px;">&times;</button>
        </div>
        <div class="modal-body">
          ${hist.length === 0 ? `<p class="text-muted text-sm">No previous published snapshots yet. Publish an edit to create a restore point.</p>` : `
            <div class="flex flex-col gap-3">
              ${hist.map((h, i) => `
                <div class="card-cream flex items-center justify-between gap-3">
                  <div>
                    <div class="font-bold text-forest text-sm">${esc(h.ts)}</div>
                    <div class="text-xs text-muted">${esc(h.note)} &middot; by ${esc(h.by)}</div>
                  </div>
                  ${canEdit ? `<button onclick="restoreSnapshot('${pageKey}', ${i}, '${esc(label)}')" class="btn btn-outline btn-sm">Restore</button>` : ''}
                </div>
              `).join('')}
            </div>
          `}
        </div>
      `);
    }
    function restoreSnapshot(pageKey, idx, label) {
      const snap = (state.versionHistory[pageKey] || [])[idx];
      if (!snap) return;
      state.live[pageKey] = deepClone(snap.data);
      state.drafts[pageKey] = deepClone(snap.data);
      state.hasDraft[pageKey] = false;
      closeModal();
      showToast(`Restored ${label} to snapshot from ${snap.ts}.`, 'success');
      render();
    }

    function getLiveMetrics() {
      const approved = state.fieldEntries.filter((f) => f.status === 'Approved');
      return {
        childrenEducated: approved.reduce((s, f) => s + (f.peopleServed || 0), 0),
        waterStations: approved.reduce((s, f) => s + (f.waterStations || 0), 0),
        smallStartups: approved.reduce((s, f) => s + (f.startups || 0), 0),
        approvedCount: approved.length,
        pendingCount: state.fieldEntries.filter((f) => f.status === 'Pending').length,
      };
    }

    // =========================================================================
    // 3. NAVIGATION, MODAL & TOAST HELPERS
    // =========================================================================
    const PUBLIC_PAGES = [
      ['home', 'Home'], ['about', 'About'], ['work', 'Our Work'], ['map', 'Impact Map'],
      ['businesses', 'Businesses'], ['accountability', 'Accountability'],
      ['involved', 'Get Involved'], ['university', 'University Board'], ['contact', 'Contact'],
    ];

    const PUBLIC_PATHS = {
      home: '/',
      about: '/about',
      work: '/work',
      map: '/impact-map',
      businesses: '/businesses',
      accountability: '/accountability',
      involved: '/get-involved',
      university: '/university',
      contact: '/contact',
    };
    const ADMIN_PATHS = {
      crm: '/admin/crm',
      'edit-home': '/admin/site/home',
      'edit-about': '/admin/site/about',
      'edit-work': '/admin/site/work',
      'edit-map': '/admin/site/impact-map',
      'edit-businesses': '/admin/site/businesses',
      'edit-accountability': '/admin/site/accountability',
      'edit-involved': '/admin/site/get-involved',
      'edit-university': '/admin/site/university',
      'edit-contact': '/admin/site/contact',
      field: '/admin/field-review',
      'ai-updates': '/admin/ai-donor-updates',
      staff: '/admin/staff',
    };
    const ROUTE_TITLES = {
      home: 'Home',
      about: 'About',
      work: 'Our Work',
      map: 'Impact Map',
      businesses: 'Businesses',
      accountability: 'Accountability',
      involved: 'Get Involved',
      university: 'University Project Board',
      contact: 'Contact',
      login: 'Staff Login',
      crm: 'CRM',
      'edit-home': 'Edit Home',
      'edit-about': 'Edit About',
      'edit-work': 'Edit Our Work',
      'edit-map': 'Edit Impact Map',
      'edit-businesses': 'Edit Businesses',
      'edit-accountability': 'Edit Accountability',
      'edit-involved': 'Edit Get Involved',
      'edit-university': 'Edit University Board',
      'edit-contact': 'Edit Contact',
      field: 'Field Review',
      'ai-updates': 'AI Donor Updates',
      staff: 'Staff Accounts',
    };
    const ROUTES_BY_PATH = Object.fromEntries([
      ...Object.entries(PUBLIC_PATHS).map(([page, path]) => [path, { mode: 'public', page }]),
      ...Object.entries(ADMIN_PATHS).map(([page, path]) => [path, { mode: 'admin', page }]),
      ['/login', { mode: 'login', page: 'login' }],
    ]);

    function updateUrl(path, replace = false) {
      if (window.location.pathname === path) return;
      const method = replace ? 'replaceState' : 'pushState';
      window.history[method]({}, '', path);
    }
    function updatePageTitle(page) {
      document.title = `${ROUTE_TITLES[page] || 'SRCA'} | SRCA`;
    }

    function goPublic(page = 'home', opts = {}) {
      if (state.mode === 'public' && state.publicPage !== page) {
        const found = PUBLIC_PAGES.find(([id]) => id === state.publicPage);
        if (found) state.lastPublicPage = found[1];
      }
      state.mode = 'public';
      state.publicPage = page;
      updateUrl(PUBLIC_PATHS[page] || PUBLIC_PATHS.home);
      updatePageTitle(page);
      state.mobilePublicMenuOpen = false;
      if (opts.pillar) state.activePillarTab = opts.pillar;
      if (opts.inquiryType) state.preselectedInquiryType = opts.inquiryType;
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    function openLogin() {
      state.mode = 'login';
      state.loginStep = 1;
      state.loginError = '';
      updateUrl('/login');
      updatePageTitle('login');
      render();
      window.scrollTo(0, 0);
    }
    function goAdmin(page = 'crm') {
      if (!state.auth.isLoggedIn) { openLogin(); return; }
      if (page === 'staff' && state.auth.role !== 'Boss') {
        showToast('Only the boss account can manage staff.', 'error');
        return;
      }
      state.mode = 'admin';
      state.adminPage = page;
      updateUrl(ADMIN_PATHS[page] || ADMIN_PATHS.crm);
      updatePageTitle(page);
      state.mobileSidebarOpen = false;
      render();
      if (page === 'staff') loadStaffUsers();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    async function signOut() {
      await fetch('/auth/logout', { method: 'POST' });
      state.auth.isLoggedIn = false;
      state.auth.email = '';
      state.auth.name = '';
      state.auth.role = '';
      showToast('Signed out of SRCA Staff Portal.', 'info');
      goPublic('home');
    }
    function restoreRouteFromUrl() {
      const route = ROUTES_BY_PATH[window.location.pathname];
      if (!route) return;
      if (route.mode === 'admin' && !state.auth.isLoggedIn) {
        state.mode = 'login';
        state.loginStep = 1;
        updateUrl('/login', true);
        updatePageTitle('login');
      } else {
        if (route.page === 'staff' && state.auth.role !== 'Boss') {
          state.mode = 'admin';
          state.adminPage = 'crm';
          updateUrl(ADMIN_PATHS.crm, true);
          updatePageTitle('crm');
          render();
          return;
        }
        state.mode = route.mode;
        if (route.mode === 'public') state.publicPage = route.page;
        if (route.mode === 'admin') state.adminPage = route.page;
        if (route.mode === 'login') state.loginStep = 1;
        if (route.page === 'staff') loadStaffUsers();
        updatePageTitle(route.page);
      }
      render();
    }
    function openModal(html) {
      document.getElementById('modal-panel').innerHTML = html;
      document.getElementById('modal-backdrop').classList.add('open');
    }
    function closeModal() { document.getElementById('modal-backdrop').classList.remove('open'); }
    function showToast(msg, type = 'success') {
      const bg = type === 'error' ? '#DC2626' : type === 'info' ? '#1F2937' : '#0E4532';
      const el = document.createElement('div');
      el.className = 'toast';
      el.style.background = bg;
      el.textContent = msg;
      document.getElementById('toast-wrap').appendChild(el);
      setTimeout(() => el.remove(), 3400);
    }

    // =========================================================================
    // 4. PUBLIC SITE RENDERER (ALL 9 PAGES)
    // =========================================================================
    function renderPublicShell() {
      const p = state.publicPage;
      let body = '';
      if (p === 'home') body = renderPubHome();
      else if (p === 'about') body = renderPubAbout();
      else if (p === 'work') body = renderPubWork();
      else if (p === 'map') body = renderPubMap();
      else if (p === 'businesses') body = renderPubBusinesses();
      else if (p === 'accountability') body = renderPubAccountability();
      else if (p === 'university') body = renderPubUniversity();
      else if (p === 'involved') body = renderPubInvolved();
      else if (p === 'contact') body = renderPubContact();

      return `
        <header class="pub-header">
          <div class="pub-header-inner">
            <button onclick="goPublic('home')" style="background:none;border:none;">${logoSVG(false, true)}</button>
            <nav class="pub-nav" aria-label="Primary">
              ${PUBLIC_PAGES.map(([id, label]) => `<button onclick="goPublic('${id}')" class="pub-nav-btn ${p===id?'active':''}">${label}</button>`).join('')}
            </nav>
            <div class="flex items-center gap-2">
              <button onclick="${state.auth.isLoggedIn ? "goAdmin('crm')" : "openLogin()"}" class="btn btn-primary btn-sm">
                ${state.auth.isLoggedIn ? 'Admin Portal' : 'Staff Login'}
              </button>
              <button onclick="state.mobilePublicMenuOpen=!state.mobilePublicMenuOpen; render()" class="btn btn-outline btn-sm mobile-toggle">&#9776;</button>
            </div>
          </div>
          ${state.mobilePublicMenuOpen ? `
            <div style="background:#fff;border-top:1px solid var(--sage);padding:12px 18px;" class="grid grid-2">
              ${PUBLIC_PAGES.map(([id, label]) => `<button onclick="goPublic('${id}')" class="pub-nav-btn ${p===id?'active':''}" style="text-align:left;">${label}</button>`).join('')}
            </div>
          ` : ''}
        </header>
        <main>${body}</main>
        <footer style="background:#0A3325;color:rgba(255,255,255,0.85);margin-top:48px;">
          <div class="container" style="padding:44px 20px;">
            <div class="grid grid-3">
              <div>${logoSVG(true, false)}<p class="text-xs mt-3" style="color:#D5E4DD;max-width:300px;">${esc(state.live.contact.footerTagline)}</p></div>
              <div class="flex flex-col gap-2 text-sm">
                <div class="font-display font-bold text-xs uppercase" style="color:#fff;">Explore</div>
                <button onclick="goPublic('about')" style="background:none;border:none;color:#D5E4DD;text-align:left;">About SRCA</button>
                <button onclick="goPublic('work')" style="background:none;border:none;color:#D5E4DD;text-align:left;">Our Work</button>
                <button onclick="goPublic('map')" style="background:none;border:none;color:#D5E4DD;text-align:left;">Impact Map</button>
                <button onclick="goPublic('university')" style="background:none;border:none;color:#D5E4DD;text-align:left;">University Board</button>
              </div>
              <div class="flex flex-col gap-2 text-sm">
                <div class="font-display font-bold text-xs uppercase" style="color:#fff;">Connect</div>
                <div class="text-xs" style="color:#D5E4DD;">${esc(state.live.contact.officeLocation)}</div>
                <button onclick="goPublic('involved')" style="background:none;border:none;color:#D5E4DD;text-align:left;">Get Involved / Contact</button>
                <button onclick="openLogin()" style="background:none;border:none;color:#F59E0B;font-weight:700;text-align:left;">Staff Portal Login &rarr;</button>
              </div>
            </div>
          </div>
          <div style="border-top:1px solid rgba(255,255,255,0.1);padding:14px;text-align:center;font-size:12px;color:rgba(213,228,221,0.7);">&copy; 2026 Solomon Rise &amp; Care Association (SRCA) &middot; Low-Bandwidth &amp; WCAG 2.2 AA Ready</div>
        </footer>
      `;
    }

    function renderPubBanner(eyebrow, title, subtitle) {
      return `
        <section class="hero-band hero-band-sm">
          ${waveSVG('position:absolute;right:0;top:0;width:360px;opacity:0.15;pointer-events:none;')}
          <div class="container" style="position:relative;z-index:2;">
            <div class="text-xs font-bold uppercase" style="color:#FBBF24;">${esc(eyebrow)}</div>
            <h1 class="font-display mt-2" style="font-size:clamp(26px,4vw,40px);font-weight:800;max-width:740px;">${esc(title)}</h1>
            <p class="mt-2" style="color:#EBF4F0;max-width:660px;font-size:15px;">${esc(subtitle)}</p>
          </div>
        </section>
      `;
    }

    function renderPubHome() {
      const h = state.live.home;
      const m = getLiveMetrics();
      const cards = [
        { title: 'Education', val: m.childrenEducated, label: 'Children Educated', desc: h.pillarSummaries.Education, theme: 'education', act: "goPublic('work',{pillar:'Education'})" },
        { title: 'Basic Human Needs', val: m.waterStations, label: 'Water Stations', desc: h.pillarSummaries['Basic Human Needs'], theme: 'water', act: "goPublic('work',{pillar:'Basic Human Needs'})" },
        { title: 'Job Creation', val: m.smallStartups, label: 'Small Startups', desc: h.pillarSummaries['Job Creation'], theme: 'jobs', act: "goPublic('businesses')" },
      ];
      return `
        <section class="hero-band">
          ${waveSVG('position:absolute;right:0;top:10px;width:440px;opacity:0.16;pointer-events:none;')}
          <div class="container" style="position:relative;z-index:2;">
            <span class="badge" style="background:rgba(255,255,255,0.12);color:#FBBF24;border:1px solid rgba(255,255,255,0.2);margin-bottom:14px;">Solomon Islands &middot; Established 2025 &middot; ~115 Local Staff</span>
            <h1 class="font-display" style="font-size:clamp(30px,5vw,50px);font-weight:800;line-height:1.1;max-width:780px;">${esc(h.heroTitle)}</h1>
            <p class="mt-4" style="font-size:16px;color:#EBF4F0;max-width:640px;">${esc(h.heroSubtitle)}</p>
            <div class="flex flex-wrap gap-3 mt-6">
              <button onclick="goPublic('involved')" class="btn btn-gold" style="padding:12px 24px;font-size:14px;">${esc(h.ctaText)} &rarr;</button>
              <button onclick="goPublic('map')" class="btn" style="background:rgba(255,255,255,0.14);color:#fff;border:1px solid rgba(255,255,255,0.28);padding:12px 22px;font-size:14px;">Explore Impact Map</button>
            </div>
          </div>
        </section>

        <section class="container" style="padding-top:44px;">
          <div class="card-mint mb-6">
            <div class="text-xs font-bold uppercase text-teal">Our Mission</div>
            <p class="font-display font-bold text-forest text-base mt-1">${esc(h.missionStatement)}</p>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div><div class="text-xs font-bold uppercase text-teal">Three Pillars of Focus</div><h2 class="font-display text-2xl font-bold text-forest">Verified Field Results</h2></div>
            <span class="badge badge-mint">As of ${esc(h.asOfDate)} &middot; Calculated from ${m.approvedCount} approved field entries</span>
          </div>
          <div class="grid grid-3">
            ${cards.map((c) => `
              <div class="card flex flex-col" style="padding:0;overflow:hidden;">
                <div style="height:135px;">${thumbSVG(c.theme)}</div>
                <div style="padding:20px;display:flex;flex-direction:column;flex:1;">
                  <div class="text-xs font-bold uppercase text-teal">${c.title}</div>
                  <p class="text-sm text-muted mt-2 flex-1">${esc(c.desc)}</p>
                  <div class="flex items-center justify-between mt-4" style="padding-top:14px;border-top:1px solid #F1F5F9;">
                    <div>
                      <div class="font-display font-bold text-forest" style="font-size:32px;line-height:1;">${c.val.toLocaleString()}</div>
                      <div class="text-xs font-semibold text-muted uppercase mt-1">${c.label}</div>
                    </div>
                    <button onclick="${c.act}" class="btn btn-mint btn-sm">Explore &rarr;</button>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        </section>

        <section class="container" style="padding-top:48px;">
          <h2 class="font-display text-2xl font-bold text-forest text-center mb-4">Frequently Asked Questions</h2>
          <div class="flex flex-col gap-3" style="max-width:760px;margin:0 auto;">
            ${h.faqs.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p class="text-sm text-muted mt-2">${esc(f.a)}</p></details>`).join('')}
          </div>
        </section>
      `;
    }

    function renderPubAbout() {
      const a = state.live.about;
      return `
        ${renderPubBanner('Who We Are', 'About Solomon Rise & Care', 'Founded in 2025, now employing ~115 local staff across the Solomon Islands.')}
        <div class="container flex flex-col gap-6" style="padding-top:36px;">
          <div class="grid grid-2">
            <div class="card"><h2 class="font-display text-xl font-bold text-forest mb-2">Our History</h2><p class="text-sm text-muted">${esc(a.history)}</p></div>
            <div class="card" style="background:var(--forest);color:#fff;border-color:var(--forest);">
              <div class="text-xs font-bold uppercase" style="color:#FBBF24;">Legal Status</div>
              <h3 class="font-display text-xl font-bold mt-1 mb-2">Registered Charitable Association</h3>
              <p class="text-sm" style="color:#EBF4F0;">${esc(a.legalStatus)}</p>
            </div>
          </div>
          <div>
            <h2 class="font-display text-xl font-bold text-forest mb-3">Board &amp; Leadership</h2>
            <div class="grid grid-4">
              ${a.board.map((m) => `
                <div class="card">
                  <div style="width:40px;height:40px;border-radius:50%;background:var(--mint);color:var(--forest);font-weight:800;display:flex;align-items:center;justify-content:center;margin-bottom:10px;">${esc((m.name || '?')[0])}</div>
                  <div class="font-display font-bold text-forest">${esc(m.name)}</div>
                  <div class="text-xs font-semibold text-teal mt-1">${esc(m.role)}</div>
                  ${m.bio ? `<p class="text-xs text-muted mt-2">${esc(m.bio)}</p>` : ''}
                </div>
              `).join('')}
            </div>
          </div>
          <div class="card">
            <h3 class="font-display font-bold text-forest mb-3">Current Partners</h3>
            <div class="flex flex-wrap gap-2">${a.partners.map((p) => `<span class="badge badge-mint" style="padding:6px 14px;font-size:12px;">${esc(p)}</span>`).join('')}</div>
          </div>
        </div>
      `;
    }

    function renderPubWork() {
      const p = state.activePillarTab;
      const pData = state.live.work.pillars[p] || state.live.work.pillars.Education;
      const visibleStories = state.live.work.stories.filter((s) => s.pillar === p && s.status === 'Published' && s.consent === 'Recorded');
      return `
        ${renderPubBanner('Our Pillars', 'Our Work in the Solomon Islands', 'Explore each pillarâ€™s goals, active projects, and verified success stories with active consent.')}
        <div class="container flex flex-col gap-6" style="padding-top:32px;">
          <div class="flex flex-wrap gap-2">
            ${['Education', 'Basic Human Needs', 'Job Creation'].map((tab) => `<button onclick="goPublic('work',{pillar:'${tab}'})" class="btn ${p===tab?'btn-primary':'btn-outline'}">${tab}</button>`).join('')}
          </div>
          <div class="card">
            <div class="text-xs font-bold uppercase text-teal">${esc(p)}</div>
            <p class="text-base font-semibold text-forest mt-1">${esc(pData.intro)}</p>
            <div class="grid grid-2 mt-4">
              <div class="card-cream">
                <div class="text-xs font-bold uppercase text-forest mb-2">Pillar Goals</div>
                <ul style="padding-left:18px;" class="text-sm text-muted">${pData.goals.map((g) => `<li class="mb-1">${esc(g)}</li>`).join('')}</ul>
              </div>
              <div class="card-cream">
                <div class="text-xs font-bold uppercase text-forest mb-2">Active Projects</div>
                <ul style="padding-left:18px;" class="text-sm text-muted">${pData.projects.map((pr) => `<li class="mb-1">${esc(pr)}</li>`).join('')}</ul>
              </div>
            </div>
          </div>
          <div>
            <h2 class="font-display text-xl font-bold text-forest mb-3">Published Success Stories (${visibleStories.length})</h2>
            <div class="grid grid-2">
              ${visibleStories.length === 0 ? `<div class="card text-center text-muted" style="grid-column:1/-1;">No published stories with active consent for <strong>${esc(p)}</strong>.</div>` : visibleStories.map((s) => `
                <article class="card flex flex-col" style="padding:0;overflow:hidden;">
                  <div style="height:150px;">${thumbSVG(s.theme)}</div>
                  <div style="padding:18px;flex:1;display:flex;flex-direction:column;">
                    <span class="text-xs font-bold uppercase text-teal">${esc(s.pillar)}</span>
                    <h3 class="font-display font-bold text-forest text-lg mt-1">${esc(s.title)}</h3>
                    <p class="text-sm text-muted mt-2 flex-1">${esc(s.description)}</p>
                    <div class="text-xs font-bold text-forest mt-3" style="padding-top:10px;border-top:1px solid #F1F5F9;">Consent recorded (${esc(s.consentDate)}) &#10003;</div>
                  </div>
                </article>
              `).join('')}
            </div>
          </div>
        </div>
      `;
    }

    function renderPubMap() {
      const approved = state.fieldEntries.filter((f) => f.status === 'Approved');
      const sel = approved.find((x) => x.id === state.activeMapPinId) || approved[0];
      const pinCol = (pillar) => pillar === 'Education' ? '#D97706' : pillar === 'Job Creation' ? '#34A853' : '#38BDF8';
      return `
        ${renderPubBanner('Where We Work', state.live.map.headline, state.live.map.intro)}
        <div class="container grid grid-map" style="padding-top:32px;align-items:start;">
          <div class="card" style="background:var(--forest);border-color:var(--forest);padding:16px;">
            <svg viewBox="0 0 540 360" style="width:100%;height:auto;border-radius:10px;background:#0A3325;display:block;">
              <path d="M80 88 Q115 76 145 102 Q132 118 100 112 Z" fill="#1D6F52" stroke="#34A853" stroke-width="1.5"/>
              <path d="M115 152 Q158 136 196 168 Q180 188 132 178 Z" fill="#1D6F52" stroke="#34A853" stroke-width="1.5"/>
              <path d="M210 118 Q260 128 295 164 Q275 178 230 152 Z" fill="#1D6F52" stroke="#34A853" stroke-width="1.5"/>
              <path d="M248 218 Q305 206 346 244 Q326 270 268 256 Z" fill="#1D6F52" stroke="#34A853" stroke-width="1.5"/>
              <path d="M344 162 Q386 184 406 234 Q386 244 354 204 Z" fill="#1D6F52" stroke="#34A853" stroke-width="1.5"/>
              <path d="M398 276 Q442 278 468 308 Q448 320 412 302 Z" fill="#1D6F52" stroke="#34A853" stroke-width="1.5"/>
              <text x="86" y="78" fill="#D5E4DD" font-size="10">Choiseul</text>
              <text x="122" y="198" fill="#D5E4DD" font-size="10">Western</text>
              <text x="236" y="114" fill="#D5E4DD" font-size="10">Isabel</text>
              <text x="262" y="274" fill="#D5E4DD" font-size="11" font-weight="700">Guadalcanal</text>
              <text x="398" y="196" fill="#D5E4DD" font-size="10">Malaita</text>
              <text x="424" y="328" fill="#D5E4DD" font-size="10">Makira</text>
              ${approved.map((pin) => `
                <g style="cursor:pointer;" onclick="state.activeMapPinId='${pin.id}'; render()">
                  <circle cx="${pin.mapX}" cy="${pin.mapY}" r="${pin.id===sel.id?14:10}" fill="${pinCol(pin.pillar)}" class="pin-pulse"/>
                  <circle cx="${pin.mapX}" cy="${pin.mapY}" r="${pin.id===sel.id?8:6}" fill="${pinCol(pin.pillar)}" stroke="#fff" stroke-width="2.5"/>
                </g>
              `).join('')}
            </svg>
            <div class="flex flex-wrap gap-4 mt-3 text-xs" style="color:#EBF4F0;">
              <span>&#9679; <span style="color:#FBBF24;">Education</span></span>
              <span>&#9679; <span style="color:#38BDF8;">Basic Human Needs</span></span>
              <span>&#9679; <span style="color:#4ADE80;">Job Creation</span></span>
            </div>
          </div>
          <div class="card" style="padding:0;overflow:hidden;">
            <div style="height:150px;">${thumbSVG(sel.theme)}</div>
            <div style="padding:20px;">
              <div class="flex justify-between text-xs text-muted"><span>${esc(sel.province)} &middot; ${esc(sel.pillar)}</span><span class="font-bold text-forest">${esc(sel.date)}</span></div>
              <h2 class="font-display text-xl font-bold text-forest mt-1">${esc(sel.project)}</h2>
              <div class="flex flex-wrap gap-2 mt-3">
                ${sel.peopleServed ? `<span class="badge badge-mint">${sel.peopleServed} People Served</span>` : ''}
                ${sel.waterStations ? `<span class="badge badge-mint">${sel.waterStations} Water Stations</span>` : ''}
                ${sel.startups ? `<span class="badge badge-mint">${sel.startups} Startups</span>` : ''}
                ${sel.employees ? `<span class="badge badge-gray">${sel.employees} Local Staff</span>` : ''}
              </div>
              <p class="text-sm text-muted mt-3">${esc(sel.note)}</p>
              <div class="text-xs font-mono text-muted mt-3">Entry ${esc(sel.id)} &middot; GPS ${esc(sel.gps)}</div>
            </div>
          </div>
        </div>
      `;
    }

    function renderPubBusinesses() {
      const bz = state.live.businesses;
      return `
        ${renderPubBanner('Job Creation', 'Our Businesses', bz.intro)}
        <div class="container grid grid-3" style="padding-top:32px;">
          ${bz.items.map((b) => `
            <div class="card flex flex-col" style="padding:0;overflow:hidden;">
              <div style="height:130px;">${thumbSVG(b.theme || 'jobs')}</div>
              <div style="padding:20px;flex:1;display:flex;flex-direction:column;">
                <div class="text-xs text-muted">Started ${esc(b.startDate)}</div>
                <h3 class="font-display text-lg font-bold text-forest mt-1">${esc(b.name)}</h3>
                <p class="text-sm text-muted mt-2 flex-1">${esc(b.description)}</p>
                <div class="mt-4" style="padding-top:12px;border-top:1px solid #F1F5F9;">
                  <div class="flex justify-between text-xs font-bold mb-2"><span class="text-muted">People Employed</span><span class="text-forest">${b.employees}</span></div>
                  <div class="flex justify-between text-xs font-semibold mb-1"><span class="text-muted">Self-Sustaining Progress</span><span class="text-forest">${b.sustainabilityPct}%</span></div>
                  <div class="progress-track"><div class="progress-fill" style="width:${Math.min(100, Math.max(0, b.sustainabilityPct))}%;"></div></div>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    }

    function renderPubAccountability() {
      const ac = state.live.accountability;
      const total = ac.allocations.reduce((s, a) => s + (Number(a.amount) || 0), 0) || 1;
      return `
        ${renderPubBanner('Transparency', 'Accountability & Governance', ac.intro)}
        <div class="container flex flex-col gap-6" style="padding-top:32px;max-width:920px;">
          <div class="card">
            <h2 class="font-display text-xl font-bold text-forest mb-4">2026 Fund Allocation (${esc(ac.totalHeadline)} Donations)</h2>
            <div class="flex flex-col gap-4">
              ${ac.allocations.map((a) => {
                const pct = Math.round(((Number(a.amount) || 0) / total) * 100);
                return `
                  <div>
                    <div class="flex justify-between text-sm font-semibold mb-1"><span>${esc(a.label)}</span><span class="text-muted">$${Number(a.amount || 0).toLocaleString()} (${pct}%)</span></div>
                    <div class="progress-track" style="height:12px;"><div class="progress-fill" style="width:${pct}%;"></div></div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
          <div class="grid grid-3">
            ${ac.docs.map((d) => `
              <button onclick="showToast('Downloading ${esc(d.title)} (Demo)', 'info')" class="card flex items-center justify-between" style="text-align:left;">
                <div><div class="font-display font-bold text-forest text-sm">${esc(d.title)}</div><div class="text-xs text-muted mt-1">Updated ${esc(d.updated)}</div></div>
                <span class="font-bold text-forest text-lg">&darr;</span>
              </button>
            `).join('')}
          </div>
        </div>
      `;
    }

    function renderPubUniversity() {
      const u = state.live.university;
      return `
        ${renderPubBanner('Student Innovation', 'University Project Board', u.intro)}
        <div class="container grid grid-3" style="padding-top:32px;">
          ${u.projects.map((pr) => `
            <div class="card flex flex-col">
              <div class="flex justify-between items-center mb-2"><span class="text-xs font-bold text-teal">${esc(pr.pillar)}</span><span class="badge badge-mint">${esc(pr.funding)}</span></div>
              <h3 class="font-display font-bold text-forest text-lg">${esc(pr.title)}</h3>
              <p class="text-xs text-muted mt-3 flex-1"><strong>Milestones:</strong> ${esc(pr.milestones)}</p>
              <button onclick="goPublic('involved',{inquiryType:'University'})" class="btn btn-primary w-full mt-4">Apply as a Team</button>
            </div>
          `).join('')}
        </div>
      `;
    }

    function renderPubInvolved() {
      const inv = state.live.involved;
      const sel = state.preselectedInquiryType;
      return `
        ${renderPubBanner('Partner With Us', 'Get Involved', inv.intro)}
        <div class="container flex flex-col gap-6" style="padding-top:32px;max-width:920px;">
          <div class="grid grid-3">
            ${inv.pathways.map((pw) => `
              <div class="card flex flex-col" style="${sel===pw.type?'background:var(--forest);color:#fff;border-color:var(--forest);':''}">
                <h3 class="font-display font-bold text-lg">${esc(pw.title)}</h3>
                <p class="text-xs mt-2 flex-1" style="color:${sel===pw.type?'#EBF4F0':'var(--muted)'};">${esc(pw.description)}</p>
                <button onclick="state.preselectedInquiryType='${esc(pw.type)}'; render(); document.getElementById('erd-form')?.scrollIntoView({behavior:'smooth'})" class="btn ${sel===pw.type?'btn-gold':'btn-outline'} btn-sm mt-4">${esc(pw.buttonLabel)}</button>
              </div>
            `).join('')}
          </div>
          ${renderErdInquiryForm('Get Involved')}
        </div>
      `;
    }

    function renderPubContact() {
      const ct = state.live.contact;
      return `
        ${renderPubBanner('Reach Out', 'Contact SRCA', ct.officeLocation)}
        <div class="container flex flex-col gap-6" style="padding-top:32px;max-width:920px;">
          <div class="grid grid-2">
            ${ct.contacts.map((c) => `
              <div class="card flex items-start gap-3">
                <div style="width:44px;height:44px;border-radius:50%;background:var(--forest);color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${esc((c.name||'?').split(' ').map((x)=>x[0]).join('').slice(0,2))}</div>
                <div>
                  <div class="text-xs font-bold uppercase text-teal">${esc(c.role)}</div>
                  <div class="font-display font-bold text-forest text-base">${esc(c.name)}</div>
                  <div class="text-xs text-muted mt-1">${esc(c.email)} &middot; ${esc(c.phone)}</div>
                </div>
              </div>
            `).join('')}
          </div>
          ${renderErdInquiryForm('Contact')}
        </div>
      `;
    }

    function renderErdInquiryForm(currentLabel) {
      const sel = state.preselectedInquiryType;
      const orgReq = ['Funder', 'University', 'Business'].includes(sel);
      const isUni = sel === 'University';
      const isGiving = ['Donor', 'Funder'].includes(sel);
      const sourcePath = `${state.lastPublicPage} â†’ ${currentLabel}`;
      return `
        <form id="erd-form" onsubmit="submitPublicInquiry(event)" class="card flex flex-col gap-4">
          <div class="flex flex-wrap items-center justify-between gap-2" style="padding-bottom:12px;border-bottom:1px solid #F1F5F9;">
            <h2 class="font-display text-xl font-bold text-forest">Inquiry Form</h2>
            <span class="badge badge-mint font-mono">SourcePage: ${esc(sourcePath)}</span>
          </div>
          <input type="hidden" id="f-source" value="${esc(sourcePath)}" />
          <div class="grid grid-3">
            <div>
              <label class="field-label">Inquiry Type *</label>
              <select id="f-type" class="select" onchange="state.preselectedInquiryType=this.value; render()">
                ${['Donor','Funder','University','Business','Volunteer/Mentor','Other'].map((t) => `<option value="${t}" ${sel===t?'selected':''}>${t}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="field-label">Title (Optional)</label>
              <select id="f-title" class="select"><option value="None">None</option><option>Dr.</option><option>Mr.</option><option>Ms.</option><option>Mrs.</option><option>Prof.</option></select>
            </div>
            <div><label class="field-label">First Name *</label><input id="f-first" class="input" required placeholder="Jane" /></div>
            <div><label class="field-label">Last Name *</label><input id="f-last" class="input" required placeholder="Doe" /></div>
            <div><label class="field-label">Email *</label><input id="f-email" type="email" class="input" required placeholder="jane@example.org" /></div>
            <div><label class="field-label">Phone (Optional)</label><input id="f-phone" class="input" placeholder="+1 (801) 555-0100" /></div>
          </div>
          <div class="grid grid-2">
            <div><label class="field-label">Organization ${orgReq?'*':'(Optional)'}</label><input id="f-org" class="input" ${orgReq?'required':''} placeholder="Organization or Company" /></div>
            <div><label class="field-label">Role ${orgReq?'*':'(Optional)'}</label><input id="f-role" class="input" ${orgReq?'required':''} placeholder="Director, Faculty, etc." /></div>
            ${isUni ? `
              <div><label class="field-label" style="color:var(--teal);">University *</label><input id="f-uni" class="input" required placeholder="Brigham Young University" /></div>
              <div><label class="field-label" style="color:var(--teal);">Program *</label><input id="f-prog" class="input" required placeholder="Information Systems Capstone" /></div>
            ` : ''}
            <div>
              <label class="field-label">Country *</label>
              <select id="f-country" class="select"><option>United States</option><option>Australia</option><option>New Zealand</option><option>Solomon Islands</option><option>United Kingdom</option><option>Canada</option><option>Other</option></select>
            </div>
            <div><label class="field-label">State / Province</label><input id="f-state" class="input" placeholder="Utah / Guadalcanal / NSW" /></div>
          </div>
          ${isGiving ? `
            <div>
              <label class="field-label">Giving Range</label>
              <select id="f-giving" class="select"><option>Under $1,000</option><option>$1,000â€“$5,000</option><option>$5,000â€“$25,000</option><option>$25,000â€“$50,000</option><option>$50,000+</option></select>
            </div>
          ` : ''}
          <div>
            <label class="field-label">Pillars of Interest * (Multi-select)</label>
            <div class="flex flex-wrap gap-2">
              ${['Education','Basic Human Needs','Job Creation'].map((p, i) => `<label class="check-pill"><input type="checkbox" name="f-pillars" value="${p}" ${i===0?'checked':''} /> ${p}</label>`).join('')}
            </div>
          </div>
          <div>
            <label class="field-label">Type of Support * (Multi-select)</label>
            <div class="flex flex-wrap gap-2">
              ${['Funding','Student Projects','Mentoring','Expertise','In-Kind'].map((st, i) => `<label class="check-pill"><input type="checkbox" name="f-support" value="${st}" ${i===0?'checked':''} /> ${st}</label>`).join('')}
            </div>
          </div>
          <div>
            <label class="field-label">Inquiry Message *</label>
            <textarea id="f-msg" rows="3" class="textarea" required placeholder="Tell us how you'd like to partner or help..."></textarea>
          </div>
          <div class="flex flex-col gap-2 text-xs">
            <label class="flex items-center gap-2 text-muted"><input id="f-news" type="checkbox" /> Subscribe to SRCA quarterly impact updates (NewsletterOptIn).</label>
            <label class="flex items-center gap-2 font-bold text-forest"><input id="f-consent" type="checkbox" required /> I consent to be contacted by SRCA regarding this inquiry. *</label>
          </div>
          <div><button type="submit" class="btn btn-primary">Submit Inquiry</button></div>
        </form>
      `;
    }

    function submitPublicInquiry(e) {
      e.preventDefault();
      const pillars = Array.from(document.querySelectorAll('input[name="f-pillars"]:checked')).map((c) => c.value);
      const supportTypes = Array.from(document.querySelectorAll('input[name="f-support"]:checked')).map((c) => c.value);
      if (!pillars.length || !supportTypes.length) { showToast('Select at least one Pillar and one Support Type.', 'error'); return; }
      const email = document.getElementById('f-email').value.trim();
      const existing = state.crmRecords.find((r) => r.email.toLowerCase() === email.toLowerCase());
      const id = 'INQ-' + (1001 + state.crmRecords.length);
      const type = document.getElementById('f-type').value;
      state.crmRecords.unshift({
        id,
        submitterId: existing ? existing.submitterId : 'SUB-' + (201 + state.crmRecords.length),
        repeatSubmitter: !!existing,
        title: document.getElementById('f-title').value,
        firstName: document.getElementById('f-first').value.trim(),
        lastName: document.getElementById('f-last').value.trim(),
        email,
        phone: document.getElementById('f-phone').value.trim() || 'â€”',
        organization: document.getElementById('f-org').value.trim() || 'Individual',
        role: document.getElementById('f-role').value.trim(),
        university: document.getElementById('f-uni') ? document.getElementById('f-uni').value.trim() : '',
        program: document.getElementById('f-prog') ? document.getElementById('f-prog').value.trim() : '',
        inquiryType: type, pillars, supportTypes,
        givingRange: document.getElementById('f-giving') ? document.getElementById('f-giving').value : 'N/A',
        country: document.getElementById('f-country').value,
        state: document.getElementById('f-state').value.trim(),
        sourcePage: document.getElementById('f-source').value,
        submittedAt: nowStamp(),
        newsletterOptIn: document.getElementById('f-news').checked,
        consentToBeContacted: true,
        message: document.getElementById('f-msg').value.trim(),
        status: 'New', overdue: false, staffOwner: 'Sarah Jenkins', lastResponseAt: 'Awaiting first reply',
        staffNotes: existing ? `Matched repeat submitter (${existing.submitterId}).` : 'New public web inquiry.',
        aiTriageValue: `AI Triaged (${type})`, aiSpamFlag: 'Clean (0.01)', aiSuggestedOwner: 'Sarah Jenkins', aiOverrideType: 'None',
        aiOverrideLog: [`${nowStamp()} â€” Auto-triaged (${type})`],
        additionalContacts: [],
      });
      state.expandedCrmIds = [id];
      e.target.reset();
      showToast(`Inquiry ${id} submitted and routed to CRM!`, 'success');
    }

    // =========================================================================
    // 5. 2-STEP MFA STAFF LOGIN
    // =========================================================================
    function renderLogin() {
      return `
        <div style="min-height:100vh;background:var(--cream);position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:20px;">
          ${waveSVG('position:absolute;top:-10px;left:-20px;width:320px;opacity:0.5;pointer-events:none;')}
          ${waveSVG('position:absolute;bottom:-10px;right:-20px;width:320px;opacity:0.5;transform:rotate(180deg);pointer-events:none;')}
          <div style="position:relative;z-index:2;width:100%;max-width:420px;">
            <div class="flex justify-center mb-6">${logoSVG(false, false)}</div>
            <div class="card" style="padding:28px;box-shadow:var(--shadow-lg);">
              ${state.loginStep === 1 ? `
                <div class="text-center mb-4">
                  <h1 class="font-display text-2xl font-bold text-forest">Staff sign in</h1>
                  <p class="text-xs text-muted mt-1">Sign in to manage SRCA's website, field entries, and CRM.</p>
                </div>
                <form onsubmit="handleLogin1(event)" class="flex flex-col gap-3">
                  <div><label class="field-label">Email address</label><input id="l-email" type="email" required value="${esc(state.loginEmail)}" placeholder="name@srca.org" class="input" /></div>
                  <div><label class="field-label">Password</label><input id="l-pass" type="password" required placeholder="Enter password" class="input" /></div>
                  <div>
                    <p class="text-xs text-muted">Your access level is managed by your staff account.</p>
                  </div>
                  ${state.loginError ? `<p class="text-xs" role="alert" style="color:#b42318;">${esc(state.loginError)}</p>` : ''}
                  <div class="flex justify-between items-center text-xs mt-1">
                    <button type="button" onclick="goPublic('home')" style="background:none;border:none;color:var(--muted);">&larr; Public Site</button>
                  </div>
                  <button type="submit" class="btn btn-primary w-full mt-2" style="padding:11px;">Continue to MFA &rarr;</button>
                </form>
              ` : state.loginChallenge === 'NEW_PASSWORD_REQUIRED' ? `
                <div class="text-center mb-4">
                  <span class="badge badge-mint mb-2">Set your staff password</span>
                  <h1 class="font-display text-xl font-bold text-forest">Create a new password</h1>
                  <p class="text-xs text-muted mt-1">Your temporary password must be replaced before you can continue.</p>
                </div>
                <form onsubmit="handleLogin2(event)" class="flex flex-col gap-4">
                  <div><label class="field-label" for="new-password">New password</label><input id="new-password" type="password" minlength="8" autocomplete="new-password" required class="input" /></div>
                  ${state.loginError ? `<p class="text-xs" role="alert" style="color:#b42318;">${esc(state.loginError)}</p>` : ''}
                  <button type="submit" class="btn btn-primary w-full">Set password</button>
                </form>
              ` : `
                <div class="text-center mb-4">
                  <span class="badge badge-mint mb-2">Step 2 of 2 &middot; Multi-Factor Auth</span>
                  <h1 class="font-display text-xl font-bold text-forest">Enter 6-digit code</h1>
                  <p class="text-xs text-muted mt-1">Enter the six-digit code sent to <strong>${esc(state.loginEmail)}</strong>.</p>
                </div>
                <form onsubmit="handleLogin2(event)" class="flex flex-col gap-4">
                  <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:8px;">
                    ${[0,1,2,3,4,5].map((i) => `<input id="mfa-${i}" maxlength="1" inputmode="numeric" required oninput="if(this.value&&document.getElementById('mfa-${i+1}'))document.getElementById('mfa-${i+1}').focus()" class="input text-center font-display font-bold text-lg" style="height:46px;padding:0;" />`).join('')}
                  </div>
                  ${state.loginError ? `<p class="text-xs" role="alert" style="color:#b42318;">${esc(state.loginError)}</p>` : ''}
                  <div class="flex justify-between text-xs">
                    <button type="button" onclick="state.loginStep=1; render()" style="background:none;border:none;color:var(--muted);">&larr; Back</button>
                  </div>
                  <button type="submit" class="btn btn-primary w-full" style="padding:11px;">Verify &amp; Enter Portal</button>
                </form>
              `}
            </div>
          </div>
        </div>
      `;
    }
    async function handleLogin1(e) {
      e.preventDefault();
      if (state.loginSubmitting) return;
      state.loginSubmitting = true;
      const submitButton = e.target.querySelector('button[type="submit"]');
      if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = 'Signing in…';
      }
      state.loginEmail = document.getElementById('l-email').value.trim();
      state.loginError = '';
      try {
        const response = await fetch('/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: state.loginEmail, password: document.getElementById('l-pass').value }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Sign-in failed.');
        if (result.staff) return completeStaffSignIn(result.staff);
        if (!['EMAIL_OTP', 'EMAIL_MFA', 'NEW_PASSWORD_REQUIRED'].includes(result.challenge)) {
          throw new Error('This account needs a different Cognito challenge. Configure email MFA for the user pool.');
        }
        state.loginChallenge = result.challenge;
        state.loginStep = 2;
      } catch (error) {
        state.loginError = error.message;
      } finally {
        state.loginSubmitting = false;
      }
      render();
    }
    async function handleLogin2(e) {
      e.preventDefault();
      if (state.loginSubmitting) return;
      state.loginSubmitting = true;
      const submitButton = e.target.querySelector('button[type="submit"]');
      if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = 'Verifying…';
      }
      state.loginError = '';
      const code = state.loginChallenge === 'NEW_PASSWORD_REQUIRED'
        ? ''
        : [0, 1, 2, 3, 4, 5].map((i) => document.getElementById(`mfa-${i}`).value).join('');
      try {
        const response = await fetch('/auth/challenge', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code,
            newPassword: state.loginChallenge === 'NEW_PASSWORD_REQUIRED' ? document.getElementById('new-password').value : '',
          }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'The code was not accepted.');
        if (result.challenge) {
          state.loginChallenge = result.challenge;
          state.loginError = '';
          return render();
        }
        if (!result.staff) throw new Error('Cognito did not complete sign-in.');
        completeStaffSignIn(result.staff);
      } catch (error) {
        state.loginError = error.message;
      } finally {
        state.loginSubmitting = false;
      }
      render();
    }
    function completeStaffSignIn(user) {
      state.auth = {
        isLoggedIn: true,
        name: user.name || user.email,
        initials: (user.name || user.email || 'S').split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase(),
        email: user.email,
        role: (user.role || 'viewer').toLowerCase().replace(/^./, (letter) => letter.toUpperCase()),
      };
      state.loginStep = 1;
      showToast(`Signed in as ${state.auth.name}.`, 'success');
      goAdmin('crm');
    }

    async function loadStaffUsers() {
      state.staffLoading = true;
      state.staffError = '';
      render();
      try {
        const response = await fetch('/api/admin/staff');
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Unable to load staff.');
        state.staffUsers = result.staff || [];
      } catch (error) {
        state.staffError = error.message;
      } finally {
        state.staffLoading = false;
        if (state.mode === 'admin' && state.adminPage === 'staff') render();
      }
    }

    async function createStaff() {
      if (state.staffSubmitting) return;
      const email = document.getElementById('staff-new-email')?.value || '';
      const name = document.getElementById('staff-new-name')?.value || '';
      const role = document.getElementById('staff-new-role')?.value || 'viewer';
      state.staffSubmitting = true;
      render();
      try {
        const response = await fetch('/api/admin/staff', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, name, role }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Unable to create staff account.');
        showToast(result.message || 'Staff invitation sent.', 'success');
        state.staffUsers = [];
        await loadStaffUsers();
      } catch (error) {
        state.staffError = error.message;
        showToast(error.message, 'error');
      } finally {
        state.staffSubmitting = false;
        if (state.mode === 'admin' && state.adminPage === 'staff') render();
      }
    }

    async function updateStaff(encodedUsername, action) {
      if (state.staffSubmitting) return;
      const username = decodeURIComponent(encodedUsername);
      const user = state.staffUsers.find((item) => item.username === username);
      if (!user) return;
      const payload = action === 'status'
        ? { enabled: !user.enabled }
        : {
            name: document.getElementById(`staff-name-${encodeURIComponent(username)}`)?.value || user.name,
            ...(user.role === 'boss' ? {} : { role: document.getElementById(`staff-role-${encodeURIComponent(username)}`)?.value || user.role }),
          };
      state.staffSubmitting = true;
      try {
        const response = await fetch(`/api/admin/staff/${encodeURIComponent(username)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Unable to update staff account.');
        showToast(result.message || 'Staff account updated.', 'success');
        await loadStaffUsers();
      } catch (error) {
        state.staffError = error.message;
        showToast(error.message, 'error');
      } finally {
        state.staffSubmitting = false;
        if (state.mode === 'admin' && state.adminPage === 'staff') render();
      }
    }

    async function resendStaffInvite(encodedUsername) {
      if (state.staffSubmitting) return;
      const username = decodeURIComponent(encodedUsername);
      state.staffSubmitting = true;
      try {
        const response = await fetch(`/api/admin/staff/${encodeURIComponent(username)}/resend-invitation`, { method: 'POST' });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Unable to resend invitation.');
        showToast(result.message || 'Invitation resent.', 'success');
      } catch (error) {
        state.staffError = error.message;
        showToast(error.message, 'error');
      } finally {
        state.staffSubmitting = false;
        if (state.mode === 'admin' && state.adminPage === 'staff') render();
      }
    }

    // =========================================================================
    // 6. ADMIN SHELL (SINGLE TOP HEADER + FOREST LEFT SIDEBAR)
    // =========================================================================
    const EDIT_PAGES = [
      ['edit-home', 'home', '1. Home Page'],
      ['edit-about', 'about', '2. About & Team'],
      ['edit-work', 'work', '3. Our Work & Stories'],
      ['edit-map', 'map', '4. Impact Map'],
      ['edit-businesses', 'businesses', '5. Our Businesses'],
      ['edit-accountability', 'accountability', '6. Accountability'],
      ['edit-involved', 'involved', '7. Get Involved'],
      ['edit-university', 'university', '8. University Board'],
      ['edit-contact', 'contact', '9. Contact & Footer'],
    ];

    function renderAdminShell() {
      const role = state.auth.role;
      const m = getLiveMetrics();
      const sidebarHTML = `
        <div style="padding:18px;border-bottom:1px solid rgba(255,255,255,0.12);" class="flex items-center justify-between">
          ${logoSVG(true, true)}
          <button onclick="state.mobileSidebarOpen=false; render()" class="mobile-toggle" style="background:none;border:none;color:#fff;font-size:20px;">&times;</button>
        </div>
        <div class="admin-sidebar-scroll">
          <button onclick="goAdmin('crm')" class="side-btn ${state.adminPage==='crm'?'active':''}">
            <span>CRM</span>
            <span class="badge" style="background:rgba(255,255,255,0.16);color:#fff;">${state.crmRecords.length}</span>
          </button>

          <button onclick="state.editSiteExpanded=!state.editSiteExpanded; render()" class="side-btn">
            <span>Edit Public Site (9 Pages)</span>
            <span>${state.editSiteExpanded ? '&#9662;' : '&#9656;'}</span>
          </button>
          ${state.editSiteExpanded ? `
            <div class="side-sub-wrap">
              ${EDIT_PAGES.map(([id, key, label]) => `
                <button onclick="goAdmin('${id}')" class="side-sub-btn ${state.adminPage===id?'active':''}">
                  <span>${label}</span>
                  ${state.hasDraft[key] ? `<span class="draft-dot" title="Unpublished Draft"></span>` : ''}
                </button>
              `).join('')}
            </div>
          ` : ''}

          <button onclick="goAdmin('field')" class="side-btn ${state.adminPage==='field'?'active':''}">
            <span>Field Review</span>
            ${m.pendingCount ? `<span class="badge" style="background:#D97706;color:#fff;">${m.pendingCount}</span>` : ''}
          </button>

          <button onclick="goAdmin('ai-updates')" class="side-btn ${state.adminPage==='ai-updates'?'active':''}">
            <span>&#10024; AI Donor Updates</span>
          </button>
          ${role === 'Boss' ? `
            <button onclick="goAdmin('staff')" class="side-btn ${state.adminPage==='staff'?'active':''}">
              <span>Staff Accounts</span>
            </button>
          ` : ''}
        </div>
        <div style="padding:14px;border-top:1px solid rgba(255,255,255,0.12);">
          <button onclick="goPublic('home')" class="side-btn" style="color:#A7F3D0;">&larr; View Public Site</button>
          <button onclick="signOut()" class="side-btn" style="color:rgba(213,228,221,0.75);">Sign Out</button>
        </div>
      `;

      let content = '';
      if (state.adminPage === 'crm') content = renderAdminCRM();
      else if (state.adminPage === 'field') content = renderFieldReview();
      else if (state.adminPage === 'ai-updates') content = renderAiDonorUpdates();
      else if (state.adminPage === 'staff' && role === 'Boss') content = renderStaffManagement();
      else if (state.adminPage === 'edit-home') content = renderEditHome();
      else if (state.adminPage === 'edit-about') content = renderEditAbout();
      else if (state.adminPage === 'edit-work') content = renderEditWork();
      else if (state.adminPage === 'edit-map') content = renderEditMap();
      else if (state.adminPage === 'edit-businesses') content = renderEditBusinesses();
      else if (state.adminPage === 'edit-accountability') content = renderEditAccountability();
      else if (state.adminPage === 'edit-involved') content = renderEditInvolved();
      else if (state.adminPage === 'edit-university') content = renderEditUniversity();
      else if (state.adminPage === 'edit-contact') content = renderEditContact();

      return `
        <div class="admin-shell">
          <aside class="admin-sidebar desktop-only">${sidebarHTML}</aside>
          ${state.mobileSidebarOpen ? `<div class="mobile-drawer-bg" onclick="if(event.target===this){state.mobileSidebarOpen=false; render()}"><aside class="admin-sidebar">${sidebarHTML}</aside></div>` : ''}
          <div class="admin-main-col">
            <header class="admin-topbar">
              ${waveSVG('position:absolute;right:150px;top:0;width:280px;opacity:0.4;pointer-events:none;')}
              <div class="flex items-center gap-3" style="position:relative;z-index:2;">
                <button onclick="state.mobileSidebarOpen=true; render()" class="btn btn-outline btn-sm mobile-toggle">&#9776;</button>
                <span class="font-display font-bold text-forest text-base">SRCA | Solomon Rise &amp; Care Association</span>
              </div>
              <div class="flex items-center gap-3" style="position:relative;z-index:2;">
                <span class="badge ${role==='Viewer'?'badge-gold':'badge-mint'}">${role==='Viewer'?'VIEWER &middot; READ ONLY':role.toUpperCase()}</span>
                <div class="flex items-center gap-2">
                  <div class="text-right" style="line-height:1.15;">
                    <div class="text-xs font-bold">${esc(state.auth.name)}</div>
                    <div style="font-size:10px;color:var(--muted);">${esc(role)}</div>
                  </div>
                  <div style="width:34px;height:34px;border-radius:50%;background:var(--forest);color:#fff;font-weight:700;font-size:12px;display:flex;align-items:center;justify-content:center;">${esc(state.auth.initials)}</div>
                </div>
              </div>
            </header>
            <div class="admin-content">
              ${role === 'Viewer' ? `<div class="card-mint mb-4 text-xs text-forest"><strong>Viewing access only:</strong> You can inspect all pages and CRM records, but editing, publishing, approving, and CSV export are disabled.</div>` : ''}
              ${content}
            </div>
          </div>
        </div>
      `;
    }

    // =========================================================================
    // 7. SHARED NO-CODE PAGE EDITOR TOOLBAR (DRAFT / PUBLISH / HISTORY / LIVE)
    // =========================================================================
    function renderPageEditorBar(pageKey, title, subtitle, liveRoute) {
      const canEdit = state.auth.role !== 'Viewer';
      const hasDraft = !!state.hasDraft[pageKey];
      const histCount = (state.versionHistory[pageKey] || []).length;
      return `
        <div class="editor-bar">
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <h1 class="font-display text-xl font-bold text-forest">${esc(title)}</h1>
              ${hasDraft ? `<span class="badge badge-gold">Unpublished Draft</span>` : `<span class="badge badge-mint">Published Live</span>`}
            </div>
            <p class="text-xs text-muted mt-1">${esc(subtitle)}</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button onclick="openVersionHistory('${pageKey}', '${esc(title)}')" class="btn btn-outline btn-sm">Version History (${histCount})</button>
            <button onclick="goPublic('${liveRoute}')" class="btn btn-outline btn-sm">View Live Page &#8599;</button>
            ${canEdit ? `
              <button onclick="saveDraftAction('${pageKey}')" class="btn btn-mint btn-sm">Save as Draft</button>
              <button onclick="publishPageAction('${pageKey}', '${esc(title)}')" class="btn btn-primary btn-sm">Publish Changes</button>
            ` : ''}
          </div>
        </div>
      `;
    }

    // =========================================================================
    // 8. ALL 9 COMPREHENSIVE NO-CODE PUBLIC PAGE EDITORS
    // =========================================================================

    // 1. HOME PAGE EDITOR
    function renderEditHome() {
      const d = getDraft('home');
      const dis = state.auth.role === 'Viewer' ? 'disabled' : '';
      return `
        ${renderPageEditorBar('home', 'Edit Home Page', 'Edit hero text, mission statement, pillar card summaries, and FAQ items â€” no coding required.', 'home')}
        <div class="flex flex-col gap-5">
          <div class="card flex flex-col gap-3">
            <h2 class="font-display font-bold text-forest text-base">Hero Banner &amp; Mission</h2>
            <div><label class="field-label">Hero Headline</label><input ${dis} class="input" value="${esc(d.heroTitle)}" oninput="getDraft('home').heroTitle=this.value; markDraft('home')" /></div>
            <div><label class="field-label">Hero Subtitle</label><textarea ${dis} rows="2" class="textarea" oninput="getDraft('home').heroSubtitle=this.value; markDraft('home')">${esc(d.heroSubtitle)}</textarea></div>
            <div class="grid grid-2">
              <div><label class="field-label">Primary CTA Button Text</label><input ${dis} class="input" value="${esc(d.ctaText)}" oninput="getDraft('home').ctaText=this.value; markDraft('home')" /></div>
              <div><label class="field-label">Metrics "As Of" Date</label><input ${dis} class="input" value="${esc(d.asOfDate)}" oninput="getDraft('home').asOfDate=this.value; markDraft('home')" /></div>
            </div>
            <div><label class="field-label">Mission Statement</label><textarea ${dis} rows="2" class="textarea" oninput="getDraft('home').missionStatement=this.value; markDraft('home')">${esc(d.missionStatement)}</textarea></div>
          </div>

          <div class="card flex flex-col gap-3">
            <h2 class="font-display font-bold text-forest text-base">Pillar Card Summaries</h2>
            <div class="grid grid-3">
              ${['Education', 'Basic Human Needs', 'Job Creation'].map((p) => `
                <div>
                  <label class="field-label">${p}</label>
                  <textarea ${dis} rows="3" class="textarea" oninput="getDraft('home').pillarSummaries['${p}']=this.value; markDraft('home')">${esc(d.pillarSummaries[p])}</textarea>
                </div>
              `).join('')}
            </div>
          </div>

          <div class="card flex flex-col gap-3">
            <div class="flex items-center justify-between">
              <h2 class="font-display font-bold text-forest text-base">FAQ Items (${d.faqs.length})</h2>
              ${!dis ? `<button onclick="getDraft('home').faqs.push({q:'New Question',a:'Answer here...'}); markDraft('home'); render()" class="btn btn-mint btn-sm">+ Add FAQ</button>` : ''}
            </div>
            ${d.faqs.map((f, i) => `
              <div class="card-cream flex flex-col gap-2">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-bold text-forest">FAQ #${i + 1}</span>
                  ${!dis ? `<button onclick="getDraft('home').faqs.splice(${i},1); markDraft('home'); render()" class="btn btn-danger btn-sm">Delete</button>` : ''}
                </div>
                <input ${dis} class="input" value="${esc(f.q)}" placeholder="Question" oninput="getDraft('home').faqs[${i}].q=this.value; markDraft('home')" />
                <textarea ${dis} rows="2" class="textarea" placeholder="Answer" oninput="getDraft('home').faqs[${i}].a=this.value; markDraft('home')">${esc(f.a)}</textarea>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    // 2. ABOUT & TEAM EDITOR
    function renderEditAbout() {
      const d = getDraft('about');
      const dis = state.auth.role === 'Viewer' ? 'disabled' : '';
      return `
        ${renderPageEditorBar('about', 'Edit About & Team', 'Edit organization history, legal status, board & leadership cards, and current partners.', 'about')}
        <div class="flex flex-col gap-5">
          <div class="card grid grid-2">
            <div><label class="field-label">Organization History</label><textarea ${dis} rows="4" class="textarea" oninput="getDraft('about').history=this.value; markDraft('about')">${esc(d.history)}</textarea></div>
            <div><label class="field-label">Legal Status</label><textarea ${dis} rows="4" class="textarea" oninput="getDraft('about').legalStatus=this.value; markDraft('about')">${esc(d.legalStatus)}</textarea></div>
          </div>

          <div class="card flex flex-col gap-3">
            <div class="flex items-center justify-between">
              <h2 class="font-display font-bold text-forest text-base">Board &amp; Leadership (${d.board.length})</h2>
              ${!dis ? `<button onclick="getDraft('about').board.push({name:'New Member',role:'Board Member',bio:''}); markDraft('about'); render()" class="btn btn-mint btn-sm">+ Add Member</button>` : ''}
            </div>
            <div class="grid grid-2">
              ${d.board.map((m, i) => `
                <div class="card-cream flex flex-col gap-2">
                  <div class="flex justify-between items-center"><span class="text-xs font-bold text-forest">Member #${i + 1}</span>${!dis ? `<button onclick="getDraft('about').board.splice(${i},1); markDraft('about'); render()" class="btn btn-danger btn-sm">Delete</button>` : ''}</div>
                  <input ${dis} class="input" value="${esc(m.name)}" placeholder="Name" oninput="getDraft('about').board[${i}].name=this.value; markDraft('about')" />
                  <input ${dis} class="input" value="${esc(m.role)}" placeholder="Role" oninput="getDraft('about').board[${i}].role=this.value; markDraft('about')" />
                  <textarea ${dis} rows="2" class="textarea" placeholder="Short Bio" oninput="getDraft('about').board[${i}].bio=this.value; markDraft('about')">${esc(m.bio || '')}</textarea>
                </div>
              `).join('')}
            </div>
          </div>

          <div class="card flex flex-col gap-3">
            <div class="flex items-center justify-between">
              <h2 class="font-display font-bold text-forest text-base">Current Partners (${d.partners.length})</h2>
              ${!dis ? `<button onclick="getDraft('about').partners.push('New Partner Organization'); markDraft('about'); render()" class="btn btn-mint btn-sm">+ Add Partner</button>` : ''}
            </div>
            <div class="grid grid-2">
              ${d.partners.map((p, i) => `
                <div class="flex gap-2 items-center">
                  <input ${dis} class="input" value="${esc(p)}" oninput="getDraft('about').partners[${i}]=this.value; markDraft('about')" />
                  ${!dis ? `<button onclick="getDraft('about').partners.splice(${i},1); markDraft('about'); render()" class="btn btn-danger btn-sm">&times;</button>` : ''}
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      `;
    }

    // 3. OUR WORK & STORIES EDITOR
    function renderEditWork() {
      const d = getDraft('work');
      const p = state.editWorkPillar;
      const pData = d.pillars[p];
      const dis = state.auth.role === 'Viewer' ? 'disabled' : '';
      return `
        ${renderPageEditorBar('work', 'Edit Our Work & Stories', 'Edit each pillarâ€™s intro, goals, and projects, plus manage Success Stories and 1-click Consent Withdrawal.', 'work')}
        <div class="flex flex-col gap-5">
          <div class="card flex flex-col gap-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 class="font-display font-bold text-forest text-base">Pillar Content</h2>
              <div class="flex gap-2">
                ${['Education', 'Basic Human Needs', 'Job Creation'].map((tab) => `<button onclick="state.editWorkPillar='${tab}'; render()" class="btn btn-sm ${p===tab?'btn-primary':'btn-outline'}">${tab}</button>`).join('')}
              </div>
            </div>
            <div><label class="field-label">${p} Intro</label><textarea ${dis} rows="2" class="textarea" oninput="getDraft('work').pillars['${p}'].intro=this.value; markDraft('work')">${esc(pData.intro)}</textarea></div>
            <div class="grid grid-2">
              <div class="card-cream flex flex-col gap-2">
                <div class="flex justify-between items-center"><span class="field-label" style="margin:0;">Goals</span>${!dis ? `<button onclick="getDraft('work').pillars['${p}'].goals.push('New goal'); markDraft('work'); render()" class="btn btn-outline btn-sm">+ Goal</button>` : ''}</div>
                ${pData.goals.map((g, i) => `<div class="flex gap-2"><input ${dis} class="input" value="${esc(g)}" oninput="getDraft('work').pillars['${p}'].goals[${i}]=this.value; markDraft('work')" />${!dis ? `<button onclick="getDraft('work').pillars['${p}'].goals.splice(${i},1); markDraft('work'); render()" class="btn btn-danger btn-sm">&times;</button>` : ''}</div>`).join('')}
              </div>
              <div class="card-cream flex flex-col gap-2">
                <div class="flex justify-between items-center"><span class="field-label" style="margin:0;">Projects</span>${!dis ? `<button onclick="getDraft('work').pillars['${p}'].projects.push('New project'); markDraft('work'); render()" class="btn btn-outline btn-sm">+ Project</button>` : ''}</div>
                ${pData.projects.map((pr, i) => `<div class="flex gap-2"><input ${dis} class="input" value="${esc(pr)}" oninput="getDraft('work').pillars['${p}'].projects[${i}]=this.value; markDraft('work')" />${!dis ? `<button onclick="getDraft('work').pillars['${p}'].projects.splice(${i},1); markDraft('work'); render()" class="btn btn-danger btn-sm">&times;</button>` : ''}</div>`).join('')}
              </div>
            </div>
          </div>

          <div class="card flex flex-col gap-3">
            <div class="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 class="font-display font-bold text-forest text-base">Success Stories &amp; Consent (${d.stories.length})</h2>
                <p class="text-xs text-muted">Withdrawing consent immediately hides a story from the live public site.</p>
              </div>
              ${!dis ? `<button onclick="addNewStory()" class="btn btn-primary btn-sm">+ Add Story</button>` : ''}
            </div>
            <div class="flex flex-col gap-3">
              ${d.stories.map((s, i) => `
                <div class="card-cream flex flex-col gap-2">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex items-center gap-2">
                      <span class="badge ${s.status==='Published'?'badge-mint':'badge-gray'}">${esc(s.status)}</span>
                      <span class="badge ${s.consent==='Recorded'?'badge-mint':s.consent==='Withdrawn'?'badge-coral':'badge-gold'}">Consent: ${esc(s.consent)}</span>
                    </div>
                    <div class="flex gap-2">
                      ${!dis ? `<button onclick="toggleStoryConsentImmediate(${i})" class="btn btn-sm ${s.consent==='Recorded'?'btn-danger':'btn-mint'}">${s.consent==='Recorded'?'Withdraw Consent':'Record Consent'}</button>` : ''}
                      ${!dis ? `<button onclick="getDraft('work').stories.splice(${i},1); markDraft('work'); render()" class="btn btn-danger btn-sm">Delete</button>` : ''}
                    </div>
                  </div>
                  <div class="grid grid-3">
                    <input ${dis} class="input" value="${esc(s.title)}" placeholder="Story Title" oninput="getDraft('work').stories[${i}].title=this.value; markDraft('work')" />
                    <select ${dis} class="select" onchange="getDraft('work').stories[${i}].pillar=this.value; markDraft('work')">
                      ${['Education','Basic Human Needs','Job Creation'].map((pl) => `<option ${s.pillar===pl?'selected':''}>${pl}</option>`).join('')}
                    </select>
                    <select ${dis} class="select" onchange="getDraft('work').stories[${i}].status=this.value; markDraft('work')">
                      ${['Published','Draft','In review'].map((st) => `<option ${s.status===st?'selected':''}>${st}</option>`).join('')}
                    </select>
                  </div>
                  <textarea ${dis} rows="2" class="textarea" oninput="getDraft('work').stories[${i}].description=this.value; markDraft('work')">${esc(s.description)}</textarea>
                  <div class="flex flex-wrap items-center gap-4 text-xs text-muted">
                    <label class="flex items-center gap-1.5"><input ${dis} type="checkbox" ${s.childGuardian?'checked':''} onchange="getDraft('work').stories[${i}].childGuardian=this.checked; markDraft('work'); render()" /> Includes children (Guardian consent required)</label>
                    ${s.childGuardian ? `<input ${dis} class="input" style="max-width:260px;padding:4px 8px;" value="${esc(s.guardianName)}" placeholder="Guardian Name / Record" oninput="getDraft('work').stories[${i}].guardianName=this.value; markDraft('work')" />` : ''}
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      `;
    }
    function addNewStory() {
      const d = getDraft('work');
      d.stories.unshift({ id: 'ST-' + (d.stories.length + 1), title: 'New Community Story', pillar: state.editWorkPillar, description: 'Describe the community impact...', theme: 'education', status: 'Published', consent: 'Recorded', consentDate: new Date().toISOString().slice(0, 10), childGuardian: false, guardianName: 'N/A' });
      markDraft('work');
      render();
    }
    function toggleStoryConsentImmediate(idx) {
      const d = getDraft('work');
      const s = d.stories[idx];
      if (!s) return;
      const newConsent = s.consent === 'Recorded' ? 'Withdrawn' : 'Recorded';
      s.consent = newConsent;
      if (newConsent === 'Recorded') s.consentDate = new Date().toISOString().slice(0, 10);
      // Immediately sync consent status to live public site for compliance
      const liveMatch = state.live.work.stories.find((x) => x.id === s.id);
      if (liveMatch) { liveMatch.consent = newConsent; liveMatch.consentDate = s.consentDate; }
      showToast(newConsent === 'Withdrawn' ? `Consent withdrawn â€” "${s.title}" is now hidden from the public site.` : `Consent recorded for "${s.title}".`, newConsent === 'Withdrawn' ? 'info' : 'success');
      render();
    }

    // 4. IMPACT MAP EDITOR
    function renderEditMap() {
      const d = getDraft('map');
      const dis = state.auth.role === 'Viewer' ? 'disabled' : '';
      const approved = state.fieldEntries.filter((f) => f.status === 'Approved');
      return `
        ${renderPageEditorBar('map', 'Edit Impact Map', 'Customize the Impact Map headline, intro text, and public descriptions for approved map pins.', 'map')}
        <div class="flex flex-col gap-5">
          <div class="card flex flex-col gap-3">
            <div><label class="field-label">Map Page Headline</label><input ${dis} class="input" value="${esc(d.headline)}" oninput="getDraft('map').headline=this.value; markDraft('map')" /></div>
            <div><label class="field-label">Map Page Intro</label><textarea ${dis} rows="2" class="textarea" oninput="getDraft('map').intro=this.value; markDraft('map')">${esc(d.intro)}</textarea></div>
          </div>
          <div class="card flex flex-col gap-3">
            <h2 class="font-display font-bold text-forest text-base">Approved Map Pin Descriptions (${approved.length})</h2>
            ${approved.map((fe) => `
              <div class="card-cream flex flex-col gap-2">
                <div class="flex justify-between text-xs"><strong class="text-forest">${esc(fe.project)} (${esc(fe.province)})</strong><span class="font-mono text-muted">GPS: ${esc(fe.gps)}</span></div>
                <textarea ${dis} rows="2" class="textarea" oninput="updatePinNote('${fe.id}', this.value)">${esc(fe.note)}</textarea>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }
    function updatePinNote(id, val) {
      const fe = state.fieldEntries.find((x) => x.id === id);
      if (fe) fe.note = val;
    }

    // 5. OUR BUSINESSES EDITOR
    function renderEditBusinesses() {
      const d = getDraft('businesses');
      const dis = state.auth.role === 'Viewer' ? 'disabled' : '';
      return `
        ${renderPageEditorBar('businesses', 'Edit Our Businesses', 'Edit the page intro and add, edit, or delete SRCA social-enterprise business profiles.', 'businesses')}
        <div class="flex flex-col gap-5">
          <div class="card">
            <label class="field-label">Page Intro</label>
            <textarea ${dis} rows="2" class="textarea" oninput="getDraft('businesses').intro=this.value; markDraft('businesses')">${esc(d.intro)}</textarea>
          </div>
          <div class="card flex flex-col gap-3">
            <div class="flex justify-between items-center">
              <h2 class="font-display font-bold text-forest text-base">Business Profiles (${d.items.length})</h2>
              ${!dis ? `<button onclick="getDraft('businesses').items.push({id:'BIZ-'+Date.now(),name:'New SRCA Business',description:'Business summary...',employees:5,startDate:'Dec 2026',sustainabilityPct:25,theme:'jobs'}); markDraft('businesses'); render()" class="btn btn-mint btn-sm">+ Add Business</button>` : ''}
            </div>
            <div class="grid grid-2">
              ${d.items.map((b, i) => `
                <div class="card-cream flex flex-col gap-2">
                  <div class="flex justify-between items-center"><span class="text-xs font-bold text-forest">Business #${i + 1}</span>${!dis ? `<button onclick="getDraft('businesses').items.splice(${i},1); markDraft('businesses'); render()" class="btn btn-danger btn-sm">Delete</button>` : ''}</div>
                  <input ${dis} class="input" value="${esc(b.name)}" placeholder="Business Name" oninput="getDraft('businesses').items[${i}].name=this.value; markDraft('businesses')" />
                  <textarea ${dis} rows="2" class="textarea" placeholder="What it does" oninput="getDraft('businesses').items[${i}].description=this.value; markDraft('businesses')">${esc(b.description)}</textarea>
                  <div class="grid grid-3">
                    <div><label class="field-label">Employees</label><input ${dis} type="number" class="input" value="${b.employees}" oninput="getDraft('businesses').items[${i}].employees=Number(this.value); markDraft('businesses')" /></div>
                    <div><label class="field-label">Start Date</label><input ${dis} class="input" value="${esc(b.startDate)}" oninput="getDraft('businesses').items[${i}].startDate=this.value; markDraft('businesses')" /></div>
                    <div><label class="field-label">Progress %</label><input ${dis} type="number" min="0" max="100" class="input" value="${b.sustainabilityPct}" oninput="getDraft('businesses').items[${i}].sustainabilityPct=Number(this.value); markDraft('businesses')" /></div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      `;
    }

    // 6. ACCOUNTABILITY EDITOR
    function renderEditAccountability() {
      const d = getDraft('accountability');
      const dis = state.auth.role === 'Viewer' ? 'disabled' : '';
      return `
        ${renderPageEditorBar('accountability', 'Edit Accountability', 'Update total donations, fund allocation categories (live chart), and downloadable governance documents.', 'accountability')}
        <div class="flex flex-col gap-5">
          <div class="card grid grid-2">
            <div><label class="field-label">Page Intro</label><textarea ${dis} rows="2" class="textarea" oninput="getDraft('accountability').intro=this.value; markDraft('accountability')">${esc(d.intro)}</textarea></div>
            <div><label class="field-label">Total Donations Headline</label><input ${dis} class="input" value="${esc(d.totalHeadline)}" oninput="getDraft('accountability').totalHeadline=this.value; markDraft('accountability')" /></div>
          </div>

          <div class="card flex flex-col gap-3">
            <div class="flex justify-between items-center">
              <h2 class="font-display font-bold text-forest text-base">Fund Allocation Categories (${d.allocations.length})</h2>
              ${!dis ? `<button onclick="getDraft('accountability').allocations.push({label:'New Program Category',amount:5000}); markDraft('accountability'); render()" class="btn btn-mint btn-sm">+ Add Category</button>` : ''}
            </div>
            ${d.allocations.map((a, i) => `
              <div class="flex flex-wrap gap-2 items-center">
                <input ${dis} class="input flex-1" value="${esc(a.label)}" placeholder="Category Name" oninput="getDraft('accountability').allocations[${i}].label=this.value; markDraft('accountability')" />
                <input ${dis} type="number" class="input" style="max-width:150px;" value="${a.amount}" placeholder="Amount ($)" oninput="getDraft('accountability').allocations[${i}].amount=Number(this.value); markDraft('accountability')" />
                ${!dis ? `<button onclick="getDraft('accountability').allocations.splice(${i},1); markDraft('accountability'); render()" class="btn btn-danger btn-sm">Delete</button>` : ''}
              </div>
            `).join('')}
          </div>

          <div class="card flex flex-col gap-3">
            <div class="flex justify-between items-center">
              <h2 class="font-display font-bold text-forest text-base">Governance Docs &amp; Annual Reports (${d.docs.length})</h2>
              ${!dis ? `<button onclick="getDraft('accountability').docs.push({title:'New Governance Document (PDF)',updated:'Dec 2026'}); markDraft('accountability'); render()" class="btn btn-mint btn-sm">+ Add Document</button>` : ''}
            </div>
            ${d.docs.map((doc, i) => `
              <div class="flex flex-wrap gap-2 items-center">
                <input ${dis} class="input flex-1" value="${esc(doc.title)}" placeholder="Document Title" oninput="getDraft('accountability').docs[${i}].title=this.value; markDraft('accountability')" />
                <input ${dis} class="input" style="max-width:140px;" value="${esc(doc.updated)}" placeholder="Date" oninput="getDraft('accountability').docs[${i}].updated=this.value; markDraft('accountability')" />
                ${!dis ? `<button onclick="getDraft('accountability').docs.splice(${i},1); markDraft('accountability'); render()" class="btn btn-danger btn-sm">Delete</button>` : ''}
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    // 7. GET INVOLVED EDITOR
    function renderEditInvolved() {
      const d = getDraft('involved');
      const dis = state.auth.role === 'Viewer' ? 'disabled' : '';
      return `
        ${renderPageEditorBar('involved', 'Edit Get Involved', 'Customize the page intro and the 3 partnership pathway cards (Donors, Universities, Businesses).', 'involved')}
        <div class="flex flex-col gap-5">
          <div class="card">
            <label class="field-label">Page Intro</label>
            <textarea ${dis} rows="2" class="textarea" oninput="getDraft('involved').intro=this.value; markDraft('involved')">${esc(d.intro)}</textarea>
          </div>
          <div class="grid grid-3">
            ${d.pathways.map((pw, i) => `
              <div class="card flex flex-col gap-2">
                <span class="badge badge-mint" style="align-self:flex-start;">Pathway: ${esc(pw.type)}</span>
                <div><label class="field-label">Card Title</label><input ${dis} class="input" value="${esc(pw.title)}" oninput="getDraft('involved').pathways[${i}].title=this.value; markDraft('involved')" /></div>
                <div><label class="field-label">Description</label><textarea ${dis} rows="3" class="textarea" oninput="getDraft('involved').pathways[${i}].description=this.value; markDraft('involved')">${esc(pw.description)}</textarea></div>
                <div><label class="field-label">Button Label</label><input ${dis} class="input" value="${esc(pw.buttonLabel)}" oninput="getDraft('involved').pathways[${i}].buttonLabel=this.value; markDraft('involved')" /></div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    // 8. UNIVERSITY BOARD EDITOR
    function renderEditUniversity() {
      const d = getDraft('university');
      const dis = state.auth.role === 'Viewer' ? 'disabled' : '';
      return `
        ${renderPageEditorBar('university', 'Edit University Board', 'Edit the page intro and add, edit, or remove open student capstone challenges.', 'university')}
        <div class="flex flex-col gap-5">
          <div class="card">
            <label class="field-label">Page Intro</label>
            <textarea ${dis} rows="2" class="textarea" oninput="getDraft('university').intro=this.value; markDraft('university')">${esc(d.intro)}</textarea>
          </div>
          <div class="card flex flex-col gap-3">
            <div class="flex justify-between items-center">
              <h2 class="font-display font-bold text-forest text-base">Open University Projects (${d.projects.length})</h2>
              ${!dis ? `<button onclick="getDraft('university').projects.push({id:'UC-'+Date.now(),title:'New Student Challenge',pillar:'Education',funding:'$2,500',milestones:'2 milestones (Prototype, Handoff)'}); markDraft('university'); render()" class="btn btn-mint btn-sm">+ Add Project</button>` : ''}
            </div>
            ${d.projects.map((pr, i) => `
              <div class="card-cream flex flex-col gap-2">
                <div class="flex justify-between items-center"><span class="text-xs font-bold text-forest">Project #${i + 1}</span>${!dis ? `<button onclick="getDraft('university').projects.splice(${i},1); markDraft('university'); render()" class="btn btn-danger btn-sm">Delete</button>` : ''}</div>
                <div class="grid grid-3">
                  <input ${dis} class="input" value="${esc(pr.title)}" placeholder="Project Title" oninput="getDraft('university').projects[${i}].title=this.value; markDraft('university')" />
                  <select ${dis} class="select" onchange="getDraft('university').projects[${i}].pillar=this.value; markDraft('university')">
                    ${['Education','Basic Human Needs','Job Creation'].map((pl) => `<option ${pr.pillar===pl?'selected':''}>${pl}</option>`).join('')}
                  </select>
                  <input ${dis} class="input" value="${esc(pr.funding)}" placeholder="Funding" oninput="getDraft('university').projects[${i}].funding=this.value; markDraft('university')" />
                </div>
                <input ${dis} class="input" value="${esc(pr.milestones)}" placeholder="Milestones" oninput="getDraft('university').projects[${i}].milestones=this.value; markDraft('university')" />
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    // 9. CONTACT & FOOTER EDITOR
    function renderEditContact() {
      const d = getDraft('contact');
      const dis = state.auth.role === 'Viewer' ? 'disabled' : '';
      return `
        ${renderPageEditorBar('contact', 'Edit Contact & Footer', 'Manage named contact persons, office location, and the site-wide footer tagline.', 'contact')}
        <div class="flex flex-col gap-5">
          <div class="card flex flex-col gap-3">
            <div><label class="field-label">Office Location</label><input ${dis} class="input" value="${esc(d.officeLocation)}" oninput="getDraft('contact').officeLocation=this.value; markDraft('contact')" /></div>
            <div><label class="field-label">Footer Tagline</label><textarea ${dis} rows="2" class="textarea" oninput="getDraft('contact').footerTagline=this.value; markDraft('contact')">${esc(d.footerTagline)}</textarea></div>
          </div>
          <div class="card flex flex-col gap-3">
            <div class="flex justify-between items-center">
              <h2 class="font-display font-bold text-forest text-base">Named Contact Persons (${d.contacts.length})</h2>
              ${!dis ? `<button onclick="getDraft('contact').contacts.push({name:'New Contact',role:'Staff Role',email:'contact@srca.org',phone:'+1 (801) 555-0199'}); markDraft('contact'); render()" class="btn btn-mint btn-sm">+ Add Contact</button>` : ''}
            </div>
            <div class="grid grid-2">
              ${d.contacts.map((c, i) => `
                <div class="card-cream flex flex-col gap-2">
                  <div class="flex justify-between items-center"><span class="text-xs font-bold text-forest">Contact #${i + 1}</span>${!dis ? `<button onclick="getDraft('contact').contacts.splice(${i},1); markDraft('contact'); render()" class="btn btn-danger btn-sm">Delete</button>` : ''}</div>
                  <input ${dis} class="input" value="${esc(c.name)}" placeholder="Name" oninput="getDraft('contact').contacts[${i}].name=this.value; markDraft('contact')" />
                  <input ${dis} class="input" value="${esc(c.role)}" placeholder="Role" oninput="getDraft('contact').contacts[${i}].role=this.value; markDraft('contact')" />
                  <input ${dis} class="input" value="${esc(c.email)}" placeholder="Email" oninput="getDraft('contact').contacts[${i}].email=this.value; markDraft('contact')" />
                  <input ${dis} class="input" value="${esc(c.phone)}" placeholder="Phone" oninput="getDraft('contact').contacts[${i}].phone=this.value; markDraft('contact')" />
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      `;
    }

    // =========================================================================
    // 9. ADMIN CRM (4 KPIs + INLINE AI REPLY + 2x2 ERD ACCORDION)
    // =========================================================================
    function renderAdminCRM() {
      const f = state.crmFilters;
      const filtered = state.crmRecords.filter((r) => {
        const q = f.search.toLowerCase();
        const hay = `${r.id} ${r.firstName} ${r.lastName} ${r.organization} ${r.email} ${r.message} ${r.staffNotes}`.toLowerCase();
        return (!q || hay.includes(q))
          && (f.type === 'All' || r.inquiryType === f.type)
          && (f.status === 'All' || r.status === f.status)
          && (f.pillar === 'All' || r.pillars.includes(f.pillar))
          && (f.owner === 'All' || r.staffOwner === f.owner);
      });
      const overdueCount = state.crmRecords.filter((r) => r.overdue).length;
      const activePartners = state.crmRecords.filter((r) => r.status === 'Partner/Donor').length;
      const accPct = ((state.crmAccuracy.correct / state.crmAccuracy.total) * 100).toFixed(1);
      const canEdit = state.auth.role !== 'Viewer';
      const isAdmin = ['Admin', 'Boss'].includes(state.auth.role);

      return `
        <div class="flex flex-col gap-5">
          <div>
            <h1 class="font-display text-2xl font-bold text-forest">CRM</h1>
            <p class="text-xs text-muted">Partners, donors &amp; inquiries &middot; Click any row to expand the full 2&times;2 PostgreSQL ERD record.</p>
          </div>

          <div class="grid grid-4">
            <div class="card"><div class="text-xs font-bold uppercase text-muted">Total Inquiries</div><div class="font-display text-2xl font-bold text-forest mt-1">${state.crmRecords.length}</div></div>
            <div class="card" style="border-color:#FECACA;"><div class="text-xs font-bold uppercase text-coral">Overdue (&gt;5 Days)</div><div class="font-display text-2xl font-bold text-coral mt-1">${overdueCount}</div></div>
            <div class="card"><div class="text-xs font-bold uppercase text-muted">Active Partners/Donors</div><div class="font-display text-2xl font-bold text-teal mt-1">${activePartners}</div></div>
            <div class="card"><div class="text-xs font-bold uppercase text-muted">AI Triage Accuracy</div><div class="font-display text-2xl font-bold text-forest mt-1">${accPct}% <span class="text-xs text-muted">(${state.crmAccuracy.total})</span></div></div>
          </div>

          <div class="card flex flex-wrap items-center justify-between gap-2" style="padding:14px;">
            <div class="flex flex-wrap gap-2 flex-1">
              <input class="input" style="max-width:220px;" value="${esc(f.search)}" oninput="state.crmFilters.search=this.value; render()" placeholder="Search name, org, notes..." />
              <select class="select" style="width:auto;" onchange="state.crmFilters.type=this.value; render()">
                <option value="All" ${f.type==='All'?'selected':''}>All Types</option>
                ${['Donor','Funder','University','Business','Volunteer/Mentor','Other'].map((t) => `<option ${f.type===t?'selected':''}>${t}</option>`).join('')}
              </select>
              <select class="select" style="width:auto;" onchange="state.crmFilters.status=this.value; render()">
                <option value="All" ${f.status==='All'?'selected':''}>All Statuses</option>
                ${['New','Contacted','In conversation','Partner/Donor','Closed'].map((s) => `<option ${f.status===s?'selected':''}>${s}</option>`).join('')}
              </select>
              <select class="select" style="width:auto;" onchange="state.crmFilters.pillar=this.value; render()">
                <option value="All" ${f.pillar==='All'?'selected':''}>All Pillars</option>
                ${['Education','Basic Human Needs','Job Creation'].map((p) => `<option ${f.pillar===p?'selected':''}>${p}</option>`).join('')}
              </select>
              <select class="select" style="width:auto;" onchange="state.crmFilters.owner=this.value; render()">
                <option value="All" ${f.owner==='All'?'selected':''}>All Owners</option>
                ${state.staffList.map((o) => `<option ${f.owner===o?'selected':''}>${o}</option>`).join('')}
              </select>
            </div>
            <button ${isAdmin ? 'onclick="exportCsv()"' : 'disabled title="Admin only"'} class="btn btn-outline btn-sm">Export CSV</button>
          </div>

          <div class="card" style="padding:0;overflow:hidden;">
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th style="width:32px;"></th>
                    <th>Name / Org</th>
                    <th>Contact</th>
                    <th>Pillar &amp; Type</th>
                    <th>Status</th>
                    <th>Notes &amp; AI Triage</th>
                    <th class="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${filtered.length === 0 ? `<tr><td colspan="7" class="text-center text-muted" style="padding:32px;">No matching CRM records.</td></tr>` : filtered.map((r) => {
                    const isExp = state.expandedCrmIds.includes(r.id);
                    const fullName = `${r.title && r.title !== 'None' ? r.title + ' ' : ''}${r.firstName} ${r.lastName}`;
                    return `
                      <tr class="crm-row ${isExp?'expanded':''}">
                        <td><button onclick="toggleCrm('${r.id}')" class="btn btn-ghost btn-sm" style="padding:2px 6px;">${isExp?'&#9662;':'&#9656;'}</button></td>
                        <td style="cursor:pointer;" onclick="toggleCrm('${r.id}')">
                          <div class="flex items-center gap-2 flex-wrap">
                            <strong class="text-forest">${esc(fullName)}</strong>
                            ${r.overdue ? `<span class="badge badge-coral">Overdue</span>` : ''}
                            ${r.repeatSubmitter ? `<span class="badge badge-mint">Repeat</span>` : ''}
                          </div>
                          <div class="text-xs text-muted">${esc(r.organization)}</div>
                        </td>
                        <td class="text-xs"><div class="font-semibold text-forest">${esc(r.email)}</div><div class="text-muted">${esc(r.phone)}</div></td>
                        <td><span class="badge badge-blue">${esc(r.inquiryType)}</span><div class="text-xs text-muted mt-1">${esc(r.pillars.join(', '))}</div></td>
                        <td>
                          ${canEdit ? `<select class="select" style="width:auto;padding:5px 8px;font-size:12px;" onchange="setCrmStatus('${r.id}', this.value)">${['New','Contacted','In conversation','Partner/Donor','Closed'].map((s)=>`<option ${r.status===s?'selected':''}>${s}</option>`).join('')}</select>` : `<span class="badge badge-mint">${esc(r.status)}</span>`}
                        </td>
                        <td style="max-width:260px;">
                          <div class="text-xs">${esc(r.message)}</div>
                          <div class="text-xs font-semibold text-teal mt-1">&#10024; ${esc(r.aiTriageValue)} &middot; ${esc(r.aiSuggestedOwner)}</div>
                        </td>
                        <td class="text-right" style="white-space:nowrap;">
                          <button onclick="openAiReply('${r.id}')" class="btn btn-mint btn-sm">&#10024; AI Reply</button>
                        </td>
                      </tr>
                      ${isExp ? renderExpandedCrm(r, fullName, canEdit) : ''}
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    }

    function renderExpandedCrm(r, fullName, canEdit) {
      return `
        <tr style="background:var(--cream);">
          <td colspan="7" style="padding:18px;">
            <div class="grid grid-2">
              <div class="card flex flex-col gap-2 text-xs" style="padding:16px;">
                <div class="flex justify-between"><strong class="text-forest uppercase">1. Submitter &amp; Organization</strong><span class="font-mono text-muted">${esc(r.submitterId)}</span></div>
                <div><strong>Name:</strong> ${esc(fullName)} &middot; <strong>Email:</strong> ${esc(r.email)} &middot; <strong>Phone:</strong> ${esc(r.phone)}</div>
                <div><strong>Org:</strong> ${esc(r.organization)} ${r.role ? `(${esc(r.role)})` : ''}</div>
                ${r.university ? `<div><strong>University:</strong> ${esc(r.university)} â€” ${esc(r.program)}</div>` : ''}
              </div>

              <div class="card flex flex-col gap-2 text-xs" style="padding:16px;">
                <div class="flex justify-between"><strong class="text-forest uppercase">2. Inquiry Details</strong><span class="font-mono text-muted">${esc(r.id)}</span></div>
                <div class="flex flex-wrap gap-1">${r.pillars.map((p)=>`<span class="badge badge-mint">${esc(p)}</span>`).join('')}${r.supportTypes.map((st)=>`<span class="badge badge-blue">${esc(st)}</span>`).join('')}</div>
                <div><strong>Location:</strong> ${esc(r.state ? r.state + ', ' : '')}${esc(r.country)} &middot; <strong>Giving:</strong> ${esc(r.givingRange)}</div>
                <div><strong>SourcePage:</strong> <code>${esc(r.sourcePage)}</code> &middot; <strong>Newsletter:</strong> ${r.newsletterOptIn?'Yes':'No'}</div>
                <div class="card-cream">${esc(r.message)}</div>
              </div>

              <div class="card flex flex-col gap-2 text-xs" style="padding:16px;">
                <strong class="text-forest uppercase">3. Additional Contacts (${r.additionalContacts.length})</strong>
                ${r.additionalContacts.length === 0 ? `<div class="text-muted">No additional contacts yet.</div>` : r.additionalContacts.map((c) => `<div><strong>${esc(c.firstName)} ${esc(c.lastName)}</strong> &middot; ${esc(c.email)} (${esc(c.relation)})</div>`).join('')}
                ${canEdit ? `
                  <form onsubmit="addExtraContact(event,'${r.id}')" class="flex flex-wrap gap-1 mt-2">
                    <input id="ec-fn-${r.id}" required placeholder="First" class="input" style="flex:1;min-width:70px;padding:5px 8px;" />
                    <input id="ec-ln-${r.id}" required placeholder="Last" class="input" style="flex:1;min-width:70px;padding:5px 8px;" />
                    <input id="ec-em-${r.id}" type="email" required placeholder="Email" class="input" style="flex:1;min-width:110px;padding:5px 8px;" />
                    <input id="ec-rl-${r.id}" required placeholder="Relation" class="input" style="flex:1;min-width:80px;padding:5px 8px;" />
                    <button type="submit" class="btn btn-primary btn-sm">+ Add Contact</button>
                  </form>
                ` : ''}
              </div>

              <div class="card flex flex-col gap-2 text-xs" style="padding:16px;">
                <div class="flex justify-between items-center">
                  <strong class="text-forest uppercase">4. Staff Notes &amp; AI Triage Audit</strong>
                  ${canEdit ? `<button onclick="openOverrideModal('${r.id}')" class="btn btn-outline btn-sm">Override AI Triage</button>` : ''}
                </div>
                <div><strong>Owner:</strong> ${esc(r.staffOwner)} &middot; <strong>Spam:</strong> ${esc(r.aiSpamFlag)} &middot; <strong>Override:</strong> ${esc(r.aiOverrideType)}</div>
                <div class="flex gap-2">
                  <textarea id="sn-${r.id}" rows="2" ${canEdit?'':'disabled'} class="textarea">${esc(r.staffNotes)}</textarea>
                  ${canEdit ? `<button onclick="saveNotes('${r.id}')" class="btn btn-primary btn-sm" style="align-self:flex-end;">Save</button>` : ''}
                </div>
                <div class="card-cream font-mono" style="font-size:11px;">${r.aiOverrideLog.map((l) => `<div>&bull; ${esc(l)}</div>`).join('')}</div>
              </div>
            </div>
          </td>
        </tr>
      `;
    }

    function toggleCrm(id) {
      if (state.expandedCrmIds.includes(id)) state.expandedCrmIds = state.expandedCrmIds.filter((x) => x !== id);
      else state.expandedCrmIds.push(id);
      render();
    }
    function setCrmStatus(id, val) {
      const r = state.crmRecords.find((x) => x.id === id);
      if (r) { r.status = val; if (val !== 'New') r.overdue = false; showToast('Status updated.', 'success'); render(); }
    }
    function saveNotes(id) {
      const r = state.crmRecords.find((x) => x.id === id);
      if (r) { r.staffNotes = document.getElementById('sn-' + id).value.trim(); showToast('Staff notes saved.', 'success'); }
    }
    function addExtraContact(e, id) {
      e.preventDefault();
      const r = state.crmRecords.find((x) => x.id === id);
      if (!r) return;
      r.additionalContacts.push({
        firstName: document.getElementById('ec-fn-' + id).value.trim(),
        lastName: document.getElementById('ec-ln-' + id).value.trim(),
        email: document.getElementById('ec-em-' + id).value.trim(),
        relation: document.getElementById('ec-rl-' + id).value.trim(),
      });
      showToast('Additional contact added.', 'success');
      render();
    }
    function openOverrideModal(id) {
      const r = state.crmRecords.find((x) => x.id === id);
      if (!r) return;
      openModal(`
        <div class="modal-header"><h3 class="font-display font-bold">Override AI Triage â€” ${esc(r.id)}</h3><button onclick="closeModal()" style="background:none;border:none;color:#fff;font-size:20px;">&times;</button></div>
        <form onsubmit="saveOverride(event,'${r.id}')" class="modal-body flex flex-col gap-3">
          <div><label class="field-label">Override Type</label><select id="ov-t" class="select"><option>Value Adjusted</option><option>Owner Reassigned</option><option>Spam Flag Changed</option></select></div>
          <div><label class="field-label">AI Triage Value</label><input id="ov-v" class="input" value="${esc(r.aiTriageValue)}" /></div>
          <div class="flex justify-end gap-2 mt-2"><button type="button" onclick="closeModal()" class="btn btn-outline btn-sm">Cancel</button><button type="submit" class="btn btn-primary btn-sm">Log Override</button></div>
        </form>
      `);
    }
    function saveOverride(e, id) {
      e.preventDefault();
      const r = state.crmRecords.find((x) => x.id === id);
      if (r) {
        r.aiOverrideType = document.getElementById('ov-t').value;
        r.aiTriageValue = document.getElementById('ov-v').value.trim();
        r.aiOverrideLog.push(`${nowStamp()} â€” ${state.auth.name} overrode (${r.aiOverrideType})`);
        state.crmAccuracy.total += 1;
      }
      closeModal();
      showToast('AI triage override logged.', 'info');
      render();
    }
    function openAiReply(id) {
      const r = state.crmRecords.find((x) => x.id === id);
      if (!r) return;
      const canEdit = state.auth.role !== 'Viewer';
      const draft = `Dear ${r.firstName} ${r.lastName},\n\nThank you for reaching out to Solomon Rise & Care Association regarding ${r.pillars.join(' & ')}. We would love to connect this week to share our verified field results and next steps.\n\nWarm regards,\n${state.auth.name}\nSolomon Rise & Care Association`;
      openModal(`
        <div class="modal-header"><h3 class="font-display font-bold">&#10024; AI Draft Reply â€” ${esc(r.firstName)} ${esc(r.lastName)}</h3><button onclick="closeModal()" style="background:none;border:none;color:#fff;font-size:20px;">&times;</button></div>
        <div class="modal-body flex flex-col gap-3">
          <div class="badge badge-gold" style="align-self:flex-start;">Human review required â€” nothing is sent automatically</div>
          <textarea rows="7" ${canEdit?'':'disabled'} class="textarea">${esc(draft)}</textarea>
          ${canEdit ? `<label class="flex items-center gap-2 text-xs font-bold text-forest"><input id="rep-ok" type="checkbox" /> I have reviewed and approve sending this reply to ${esc(r.email)}.</label>` : ''}
          <div class="flex justify-end gap-2"><button onclick="closeModal()" class="btn btn-outline btn-sm">Cancel</button>${canEdit ? `<button onclick="sendAiReply('${r.id}')" class="btn btn-primary btn-sm">Send &amp; Mark Contacted</button>` : ''}</div>
        </div>
      `);
    }
    function sendAiReply(id) {
      if (!document.getElementById('rep-ok')?.checked) { showToast('Check the human-review box first.', 'error'); return; }
      const r = state.crmRecords.find((x) => x.id === id);
      if (r) { r.status = r.status === 'New' ? 'Contacted' : r.status; r.overdue = false; r.lastResponseAt = nowStamp(); }
      closeModal();
      showToast('Reply sent & logged!', 'success');
      render();
    }
    function exportCsv() {
      const rows = [['InquiryID','SubmitterID','Name','Org','Email','Type','Pillars','Status','Owner'], ...state.crmRecords.map((r) => [r.id, r.submitterId, `${r.firstName} ${r.lastName}`, r.organization, r.email, r.inquiryType, r.pillars.join('; '), r.status, r.staffOwner])];
      const blob = new Blob([rows.map((row) => row.map((v) => `"${String(v||'').replace(/"/g,'""')}"`).join(',')).join('\n')], { type: 'text/csv' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'srca-crm.csv'; a.click();
      showToast('CRM exported to srca-crm.csv', 'success');
    }

    // =========================================================================
    // 10. FIELD REVIEW & AI DONOR UPDATES
    // =========================================================================
    function renderFieldReview() {
      const canEdit = state.auth.role !== 'Viewer';
      return `
        <div class="flex flex-col gap-5">
          <div class="flex flex-wrap justify-between items-center gap-2">
            <div><h1 class="font-display text-2xl font-bold text-forest">Field Review</h1><p class="text-xs text-muted">Approving an entry immediately increments Public Home counters and adds a pin to the Impact Map.</p></div>
            <button onclick="goPublic('map')" class="btn btn-outline btn-sm">View Impact Map &#8599;</button>
          </div>
          ${state.fieldEntries.map((fe) => `
            <div class="card flex flex-wrap justify-between items-center gap-4" style="${fe.status==='Pending'?'border-color:#D97706;':''}">
              <div class="flex-1">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="font-mono text-xs text-muted">${esc(fe.id)}</span>
                  <strong class="font-display text-forest">${esc(fe.project)}</strong>
                  <span class="badge ${fe.status==='Approved'?'badge-mint':fe.status==='Rejected'?'badge-coral':'badge-gold'}">${esc(fe.status)}</span>
                </div>
                <div class="text-xs text-muted mt-1">${esc(fe.province)} &middot; ${esc(fe.pillar)} &middot; GPS: ${esc(fe.gps)}</div>
                <p class="text-sm mt-2">${esc(fe.note)}</p>
              </div>
              <div class="flex gap-2">
                ${fe.status === 'Pending' && canEdit ? `
                  <button onclick="setFieldStatus('${fe.id}','Approved')" class="btn btn-primary btn-sm">Approve &amp; Publish</button>
                  <button onclick="setFieldStatus('${fe.id}','Rejected')" class="btn btn-danger btn-sm">Reject</button>
                ` : `<span class="text-xs font-bold text-forest">${fe.status === 'Approved' ? 'Live on Public Site &#10003;' : esc(fe.status)}</span>`}
              </div>
            </div>
          `).join('')}
        </div>
      `;
    }
    function setFieldStatus(id, st) {
      const fe = state.fieldEntries.find((x) => x.id === id);
      if (fe) { fe.status = st; showToast(`${fe.id} marked ${st}!`, st === 'Approved' ? 'success' : 'info'); render(); }
    }

    function renderAiDonorUpdates() {
      const canEdit = state.auth.role !== 'Viewer';
      const approved = state.fieldEntries.filter((f) => f.status === 'Approved');
      const m = getLiveMetrics();
      if (!state.aiDonorDraft) {
        state.aiDonorDraft = `Dear SRCA Supporters,\n\nThanks to your generosity, our 115 local staff reached ${m.childrenEducated.toLocaleString()} children with education [Source: FE-101], verified ${m.waterStations} clean water stations [Source: FE-102, FE-103], and sustained ${m.smallStartups} community-run startups [Source: FE-104].\n\nEvery figure links directly to verified field data approved by our team.\n\nWith gratitude,\nSolomon Rise & Care Association`;
      }
      return `
        <div class="flex flex-col gap-5" style="max-width:780px;">
          <div><h1 class="font-display text-2xl font-bold text-forest">&#10024; AI Donor Updates</h1><p class="text-xs text-muted">Generates a source-linked donor newsletter draft from approved field entries (no beneficiary PII sent to AI).</p></div>
          <div class="card flex flex-col gap-4">
            <div class="flex flex-wrap gap-2">${approved.map((f) => `<button onclick="showToast('${esc(f.id)}: ${esc(f.project)} (${esc(f.date)})','info')" class="btn btn-mint btn-sm">[Source: ${esc(f.id)}]</button>`).join('')}</div>
            <textarea rows="8" ${canEdit?'':'disabled'} class="textarea" oninput="state.aiDonorDraft=this.value">${esc(state.aiDonorDraft)}</textarea>
            <label class="flex items-center gap-2 text-xs font-bold text-forest"><input type="checkbox" ${state.aiDonorSignedOff?'checked':''} ${canEdit?'':'disabled'} onchange="state.aiDonorSignedOff=this.checked; render()" /> Human review complete â€” I verify all cited figures and approve this update.</label>
            <div><button ${canEdit && state.aiDonorSignedOff ? '' : 'disabled'} onclick="showToast('Donor update approved & ready to send!','success')" class="btn btn-primary btn-sm">Approve &amp; Export Newsletter</button></div>
          </div>
        </div>
      `;
    }

    function renderStaffManagement() {
      const rows = state.staffUsers.map((user) => {
        const usernameKey = encodeURIComponent(user.username).replace(/'/g, '%27');
        const isBoss = user.role === 'boss';
        return `
          <tr>
            <td style="min-width:190px;"><input id="staff-name-${usernameKey}" class="input" value="${esc(user.name)}" maxlength="100" aria-label="Name for ${esc(user.email)}" /></td>
            <td style="min-width:210px;">${esc(user.email)}</td>
            <td style="min-width:130px;">
              <select id="staff-role-${usernameKey}" class="input" ${isBoss ? 'disabled' : ''}>
                ${['viewer', 'editor', 'admin'].map((role) => `<option value="${role}" ${user.role === role ? 'selected' : ''}>${role[0].toUpperCase() + role.slice(1)}</option>`).join('')}
                ${isBoss ? '<option value="boss" selected>Boss</option>' : ''}
              </select>
            </td>
            <td><span class="badge ${user.enabled ? 'badge-mint' : 'badge-gold'}">${user.enabled ? 'Enabled' : 'Disabled'}</span></td>
            <td style="white-space:nowrap;">
              <button class="btn btn-outline btn-sm" ${state.staffSubmitting ? 'disabled' : ''} onclick="updateStaff('${usernameKey}','save')">Save</button>
              ${user.enabled && user.status === 'FORCE_CHANGE_PASSWORD' ? `<button class="btn btn-outline btn-sm" ${state.staffSubmitting ? 'disabled' : ''} onclick="resendStaffInvite('${usernameKey}')">Resend Invitation</button>` : ''}
              ${isBoss ? '' : `<button class="btn btn-outline btn-sm" ${state.staffSubmitting ? 'disabled' : ''} onclick="updateStaff('${usernameKey}','status')">${user.enabled ? 'Disable' : 'Enable'}</button>`}
            </td>
          </tr>
        `;
      }).join('');
      return `
        <div class="flex flex-col gap-5">
          <div>
            <h1 class="font-display text-2xl font-bold text-forest">Staff Accounts</h1>
            <p class="text-xs text-muted">Invite staff, update their names and roles, or disable access. Cognito sends new staff an email invitation.</p>
          </div>
          <div class="card flex flex-col gap-4" style="max-width:850px;">
            <h2 class="font-display text-lg font-bold text-forest">Invite a staff member</h2>
            <div class="grid grid-3 gap-3">
              <input id="staff-new-name" class="input" placeholder="Full name" maxlength="100" aria-label="Staff member name" />
              <input id="staff-new-email" class="input" type="email" placeholder="Email address" maxlength="254" aria-label="Staff member email" />
              <select id="staff-new-role" class="input" aria-label="Staff role">
                <option value="viewer">Viewer</option><option value="editor">Editor</option><option value="admin">Admin</option>
              </select>
            </div>
            <div><button class="btn btn-primary btn-sm" ${state.staffSubmitting ? 'disabled' : ''} onclick="createStaff()">Send Invitation</button></div>
          </div>
          <div class="card flex flex-col gap-4">
            <div class="flex items-center justify-between">
              <h2 class="font-display text-lg font-bold text-forest">Current staff</h2>
              <button class="btn btn-outline btn-sm" onclick="loadStaffUsers()" ${state.staffLoading ? 'disabled' : ''}>Refresh</button>
            </div>
            ${state.staffError ? `<div class="card-gold text-xs" role="alert">${esc(state.staffError)}</div>` : ''}
            ${state.staffLoading ? '<p class="text-xs text-muted">Loading staff from Cognito…</p>' : state.staffUsers.length ? `
              <div style="overflow-x:auto;">
                <table class="table" style="width:100%;border-collapse:collapse;">
                  <thead><tr><th align="left">Name</th><th align="left">Email</th><th align="left">Role</th><th align="left">Status</th><th align="left">Actions</th></tr></thead>
                  <tbody>${rows}</tbody>
                </table>
              </div>
            ` : '<p class="text-xs text-muted">No staff accounts found.</p>'}
            <p class="text-xs text-muted">The Boss role is set in Cognito and cannot be assigned from this screen.</p>
          </div>
        </div>
      `;
    }

    // =========================================================================
    // 11. MAIN RENDER LOOP
    // =========================================================================
    function render() {
      const root = document.getElementById('app');
      if (state.mode === 'login') root.innerHTML = renderLogin();
      else if (state.mode === 'admin') root.innerHTML = renderAdminShell();
      else root.innerHTML = renderPublicShell();
    }
    function initializeApp() {
      const root = document.getElementById('app');
      const mode = root.dataset.mode;
      const page = root.dataset.page;
      state.mode = mode || 'public';
      if (state.mode === 'public') state.publicPage = page || 'home';
      if (state.mode === 'admin') state.adminPage = page || 'crm';
      updatePageTitle(page || 'home');
      render();
      if (state.mode === 'admin' && state.adminPage === 'staff' && state.auth.role === 'Boss') loadStaffUsers();
    }
    window.addEventListener('popstate', restoreRouteFromUrl);
    document.addEventListener('DOMContentLoaded', initializeApp);
