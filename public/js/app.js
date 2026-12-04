// =========================================================================
// 1. UTILITIES & INLINE SVG BRAND ASSETS (ZERO EXTERNAL JS)
// The helpers below keep dynamic text safe and replace external icon dependencies.
// =========================================================================
    function esc(v) {
      // Escape every dynamic value inserted into HTML strings to prevent template injection.
      return String(v == null ? '' : v)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    function renderParagraphs(value, className = '', style = '') {
      // Update field-officer placeholders while preserving author formatting and escaping text.
      const liveCopy = String(value == null ? '' : value)
        .replace(/~?\b[\d,]+(?:\+)?(?=\s+(?:local\s+)?(?:staff|workers|employees)\b)/gi, String(state.fieldOfficerCount));
      const paragraphs = liveCopy
        .split(/\r?\n\s*\r?\n/)
        .filter((paragraph) => paragraph.trim())
        .map((paragraph) => `<p class="rendered-paragraph">${paragraph.split(/\r?\n/).map(esc).join('<br>')}</p>`)
        .join('');
      return `<div class="rendered-paragraph-group ${esc(className)}" style="${esc(style)}">${paragraphs}</div>`;
    }
    function deepClone(obj) { return JSON.parse(JSON.stringify(obj)); }
    // JSON cloning creates independent draft/live objects without sharing nested references.
    function nowStamp() {
      const d = new Date();
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + ' ' +
             d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    }

    function renderLogo(dark = false, compact = false) {
      const height = compact ? 56 : 54;
      const darkSurface = dark ? 'background:#fff;padding:4px 8px;border-radius:4px;' : '';
      return `
        <img src="/images/SRCA-Leaf-Sun-%26-Wave-Logo.png"
          alt="SRCA - Solomon Rise &amp; Care"
          style="display:block;height:${height}px;width:auto;max-width:100%;object-fit:contain;${darkSurface}">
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
    // Live content is displayed publicly; drafts and history remain staff-only.
    // =========================================================================
    let impactMap = null;
    const initialSiteContent = JSON.parse(document.getElementById('site-content-data').textContent);
    const initialProjects = JSON.parse(document.getElementById('site-projects-data').textContent);
    const initialAccountabilityData = JSON.parse(document.getElementById('accountability-data').textContent);
    const initialLive = initialSiteContent.live;
    const BUSINESS_PILLAR_ID = 3;
    const STAFF_LOGIN_CHALLENGES = ['EMAIL_OTP', 'EMAIL_MFA', 'SMS_MFA', 'SOFTWARE_TOKEN_MFA', 'NEW_PASSWORD_REQUIRED'];

    const state = {
      mode: 'public', // 'public' | 'login' | 'admin'
      fieldOfficerCount: null,
      publicPage: 'home',
      lastPublicPage: 'Home',
      activePillarTab: 'Education',
      activeMapPinId: null,
      preselectedInquiryType: 'Donor',
      mobilePublicMenuOpen: false,
      projects: initialProjects,
      projectPhotoIndexes: {},
      projectCatalog: [],
      projectCatalogStatus: 'unloaded',
      projectCatalogError: '',
      availableProjectIds: Array.isArray(initialSiteContent.availableProjectIds)
        ? initialSiteContent.availableProjectIds.map(Number)
        : [...(initialLive.work.featuredProjectIds || [])],
      projectWorkspace: [],
      projectPillars: [],
      projectPeople: [],
      projectWorkspaceStatus: 'unloaded',
      projectWorkspaceError: '',
      projectPhotoPreviews: {},
      projectFormValues: {},
      accountabilityData: initialAccountabilityData,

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
      cmsTextSize: 'small',
      mobileSidebarOpen: false,
      expandedCrmIds: [],
      crmLoading: false,
      crmReplyGenerating: false,
      crmLoaded: false,
      crmError: '',
      crmStaffOptions: [],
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

      // CMS Live, Drafts & Version History
      live: deepClone(initialLive),
      drafts: deepClone(initialSiteContent.drafts),
      hasDraft: deepClone(initialSiteContent.hasDraft),
      dirtyPages: {},
      versionHistory: deepClone(initialSiteContent.versionHistory),

      // Demo field entries remain in staff-only prototype tools.
      fieldEntries: [
        { id: 'FE-101', project: 'Malaita Village Learning Hub', province: 'Malaita', pillar: 'Education', date: '2026-11-18', gps: '-8.9833, 160.9000', peopleServed: 642, waterStations: 0, startups: 0, employees: 14, note: 'Completed term 3 literacy assessments across 4 coastal villages.', recordedBy: 'David Kera', status: 'Approved', theme: 'education' },
        { id: 'FE-102', project: 'East Guadalcanal Clean Water', province: 'Guadalcanal', pillar: 'Basic Human Needs', date: '2026-11-22', gps: '-9.4456, 159.9729', peopleServed: 355, waterStations: 34, startups: 0, employees: 9, note: 'All 34 gravity-fed filtration stations passing turbidity tests.', recordedBy: 'Mary Kolo', status: 'Approved', theme: 'water' },
        { id: 'FE-103', project: 'Western Province Water & Shelter', province: 'Western Province', pillar: 'Basic Human Needs', date: '2026-11-25', gps: '-8.1000, 156.8500', peopleServed: 0, waterStations: 19, startups: 0, employees: 12, note: '19 rainwater catchment & filtration stations verified operational.', recordedBy: 'Mary Kolo', status: 'Approved', theme: 'shelter' },
        { id: 'FE-104', project: 'Honiara Social Startups Cluster', province: 'Guadalcanal (Honiara)', pillar: 'Job Creation', date: '2026-11-28', gps: '-9.4333, 159.9500', peopleServed: 0, waterStations: 0, startups: 3, employees: 61, note: '3 active SRCA startups employing 61 local community members.', recordedBy: 'David Kera', status: 'Approved', theme: 'jobs' },
        { id: 'FE-105', project: 'Isabel Coastal Classroom Expansion', province: 'Isabel', pillar: 'Education', date: '2026-11-30', gps: '-8.0500, 159.1500', peopleServed: 85, waterStations: 0, startups: 0, employees: 4, note: 'New solar classroom opened in Buala; 85 children enrolled with signed guardian consent.', recordedBy: 'David Kera', status: 'Pending', theme: 'education' },
        { id: 'FE-106', project: 'Makira Clean Water Catchment', province: 'Makira', pillar: 'Basic Human Needs', date: '2026-12-01', gps: '-10.4500, 161.9000', peopleServed: 0, waterStations: 4, startups: 0, employees: 6, note: 'Installed 4 new village water stations near Kirakira.', recordedBy: 'Mary Kolo', status: 'Pending', theme: 'water' },
      ],

      // CRM
      crmFilters: { search: '', type: 'All', status: 'All', pillar: 'All', owner: 'All' },
      crmRecords: [],
      aiDonorDraft: '',
      aiDonorSignedOff: false,
    };

    // Centralized role check prevents UI controls and requests from diverging.
    function isAdminRole(role = state.auth.role) {
      return role === 'Admin' || role === 'Boss';
    }

    // Helper to get or initialize a page's editable draft
    // Lazily initialize an editable draft from the published page.
    function getDraft(pageKey) {
      if (!state.drafts[pageKey]) state.drafts[pageKey] = deepClone(state.live[pageKey]);
      if (pageKey === 'work' && !Array.isArray(state.drafts.work.featuredProjectIds)) {
        state.drafts.work.featuredProjectIds = [...(state.live.work.featuredProjectIds || [])];
      }
      return state.drafts[pageKey];
    }
    function getPublishedProjects() {
      const featuredProjectIds = state.live.work.featuredProjectIds;
      const publishedIds = new Set((Array.isArray(featuredProjectIds) ? featuredProjectIds : [])
        .map(Number)
        .filter(Number.isSafeInteger));
      return state.projects.filter((project) => publishedIds.has(Number(project.projectId)));
    }
    // Load project choices once and refresh on explicit CMS changes.
    async function loadProjectCatalog(forceRefresh = false) {
      if (state.projectCatalogStatus === 'loading' || (state.projectCatalogStatus === 'loaded' && !forceRefresh)) return;
      state.projectCatalogStatus = 'loading';
      state.projectCatalogError = '';
      try {
        const response = await fetch('/api/site-projects');
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
        if (!Array.isArray(result.projects)) throw new Error('The project list response was invalid.');
        state.projectCatalog = result.projects;
        state.projectCatalogStatus = 'loaded';
        if (state.mode === 'admin' && state.adminPage === 'edit-work') render();
      } catch (error) {
        state.projectCatalogStatus = 'error';
        state.projectCatalogError = error.message;
        showToast(`Could not load projects: ${error.message}`, 'error');
        if (state.mode === 'admin' && state.adminPage === 'edit-work') render();
      }
    }
    // Revoke object URLs before clearing previews to release browser memory.
    function clearProjectPhotoPreviews() {
      Object.values(state.projectPhotoPreviews).forEach((preview) => {
        if (preview.url) URL.revokeObjectURL(preview.url);
      });
      state.projectPhotoPreviews = {};
    }
    function sumProjectEntryMetric(entries, field) {
      // Aggregate nullable entry values; a no-data result remains null instead of showing zero.
      const values = entries
        .map((entry) => entry[field])
        .filter((value) => value !== null && value !== undefined && value !== '');
      return values.length ? values.reduce((total, value) => total + Number(value), 0) : null;
    }
    function getPhotoFileName(photoName) {
      return String(photoName || '').trim().split(/[\\/]/).pop().toLowerCase();
    }

    function syncPublicProjectsFromWorkspace() {
      // Convert the admin workspace model into public project objects using only published IDs.
      const publishedIds = new Set((state.live.work.featuredProjectIds || []).map(Number));
      const availableIds = new Set(state.availableProjectIds);
      state.projects = state.projectWorkspace
        .filter((project) => availableIds.has(project.projectId) && publishedIds.has(project.projectId))
        .map((project) => {
          const latest = project.entries[0] || {};
          const coordinates = typeof latest.locationGps === 'string'
            ? latest.locationGps.split(',').map((coordinate) => Number(coordinate.trim()))
            : [];
          const hasCoordinates = coordinates.length === 2 && Number.isFinite(coordinates[0]) &&
            Number.isFinite(coordinates[1]) && coordinates[0] >= -90 && coordinates[0] <= 90 &&
            coordinates[1] >= -180 && coordinates[1] <= 180;
          const approvedPhotos = project.entries.flatMap((entry) => entry.photos)
            .filter((photo) => photo.allConsentRecorded && photo.reviewStatus.toLowerCase() === 'approved' && photo.hasPhotoObject);
          return {
            projectId: project.projectId,
            projectName: project.projectName,
            projectDescription: project.projectDescription,
            pillarId: project.pillarId,
            pillarName: project.pillarName,
            entryTimestamp: latest.entryTimestamp || null,
            entryType: latest.entryType || null,
            gps: hasCoordinates ? latest.locationGps.trim() : null,
            latitude: hasCoordinates ? coordinates[0] : null,
            longitude: hasCoordinates ? coordinates[1] : null,
            peopleServed: sumProjectEntryMetric(project.entries, 'peopleServed'),
            employees: sumProjectEntryMetric(project.entries, 'employees'),
            hours: sumProjectEntryMetric(project.entries, 'hours'),
            monthlyRevenue: latest.monthlyRevenue == null || latest.monthlyRevenue === ''
              ? null
              : Number(latest.monthlyRevenue),
            photos: approvedPhotos.map((photo) => `/project-photos/${project.projectId}/${photo.photoId}`),
            photoNames: approvedPhotos.map((photo) => getPhotoFileName(photo.photoName)),
          };
        });
      state.accountabilityData.allocations = state.accountabilityData.allocations.map((allocation) => {
        const project = state.projectWorkspace.find((candidate) => candidate.projectId === allocation.projectId);
        return project
          ? { ...allocation, projectName: project.projectName, projectDescription: project.projectDescription }
          : allocation;
      });
    }
    async function loadProjectWorkspace(forceRefresh = false) {
      if (!isAdminRole()) return;
      if (state.projectWorkspaceStatus === 'loading' ||
          (state.projectWorkspaceStatus === 'loaded' && !forceRefresh)) return;
      const hadLoadedWorkspace = state.projectWorkspaceStatus === 'loaded';
      state.projectWorkspaceStatus = 'loading';
      state.projectWorkspaceError = '';
      if (!hadLoadedWorkspace && state.mode === 'admin' && state.adminPage === 'field') render();

      try {
        const response = await fetch('/api/admin/project-workspace');
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
        if (!Array.isArray(result.projects) || !Array.isArray(result.pillars) ||
            !Array.isArray(result.people) || !Array.isArray(result.availableProjectIds)) {
          throw new Error('The project workspace response was invalid.');
        }

        state.projectWorkspace = result.projects;
        state.projectPillars = result.pillars;
        state.projectPeople = result.people;
        state.availableProjectIds = result.availableProjectIds;
        const photos = result.projects.flatMap((project) =>
          project.entries.flatMap((entry) => entry.photos));
        const previewEntries = await Promise.all(photos.filter((photo) => photo.hasPhotoObject).map(async (photo) => {
          try {
            const imageResponse = await fetch(`/api/admin/photos/${Number(photo.photoId)}/image`);
            if (!imageResponse.ok) return [photo.photoId, { error: 'No image preview is available.' }];
            return [photo.photoId, { url: URL.createObjectURL(await imageResponse.blob()), error: '' }];
          } catch (error) {
            return [photo.photoId, { error: 'Could not load the image preview.' }];
          }
        }));
        Object.values(state.projectPhotoPreviews).forEach((preview) => {
          if (preview.url) URL.revokeObjectURL(preview.url);
        });
        state.projectPhotoPreviews = Object.fromEntries(previewEntries);
        state.projectWorkspaceStatus = 'loaded';
        syncPublicProjectsFromWorkspace();
        if (state.mode === 'admin' && state.adminPage === 'field') render(hadLoadedWorkspace);
      } catch (error) {
        if (hadLoadedWorkspace) {
          state.projectWorkspaceStatus = 'loaded';
          showToast(`Could not refresh project records: ${error.message}`, 'error');
        } else {
          state.projectWorkspaceStatus = 'error';
          state.projectWorkspaceError = error.message;
          if (state.mode === 'admin' && state.adminPage === 'field') render();
        }
      }
    }
    async function requestProjectWorkspaceChange(url, method, body) {
      // Shared fetch wrapper standardizes JSON error handling across project-management controls.
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
      return result;
    }
    function getProjectEntryUpdate(entryId) {
      const timestamp = document.getElementById(`entry-timestamp-${entryId}`).value;
      return {
        entryTimestamp: timestamp ? new Date(timestamp).toISOString() : null,
        entryType: document.getElementById(`entry-type-${entryId}`).value,
        locationGps: document.getElementById(`entry-gps-${entryId}`).value,
        peopleServed: document.getElementById(`entry-people-${entryId}`).value,
        employees: document.getElementById(`entry-employees-${entryId}`).value,
        hours: document.getElementById(`entry-hours-${entryId}`).value,
        monthlyRevenue: document.getElementById(`entry-revenue-${entryId}`).value,
        note: document.getElementById(`entry-note-${entryId}`).value,
      };
    }
    function projectEntryFormIds(entryId) {
      return [
        `entry-timestamp-${entryId}`, `entry-type-${entryId}`, `entry-gps-${entryId}`,
        `entry-people-${entryId}`, `entry-employees-${entryId}`, `entry-hours-${entryId}`,
        `entry-revenue-${entryId}`, `entry-note-${entryId}`,
      ];
    }
    async function saveProjectRecord(projectId) {
      try {
        const project = state.projectWorkspace.find((candidate) => candidate.projectId === Number(projectId));
        if (!project) throw new Error('Project details are no longer available. Refresh the workspace and try again.');
        const entries = project.entries.map((entry) => ({
          entryId: entry.entryId,
          ...getProjectEntryUpdate(entry.entryId),
        }));
        await requestProjectWorkspaceChange(`/api/admin/projects/${Number(projectId)}/workspace`, 'PATCH', {
          projectName: document.getElementById(`project-name-${projectId}`).value,
          projectDescription: document.getElementById(`project-description-${projectId}`).value,
          pillarId: Number(document.getElementById(`project-pillar-${projectId}`).value),
          entries,
        });
        clearProjectFormValues([
          `project-name-${projectId}`,
          `project-description-${projectId}`,
          `project-pillar-${projectId}`,
          ...project.entries.flatMap((entry) => projectEntryFormIds(entry.entryId)),
        ]);
        showToast(`Project details and ${entries.length} entr${entries.length === 1 ? 'y' : 'ies'} saved.`, 'success');
        state.projectCatalogStatus = 'unloaded';
        await loadProjectWorkspace(true);
      } catch (error) {
        showToast(`Could not save project: ${error.message}`, 'error');
      }
    }
    async function setProjectAvailability(projectId, available) {
      try {
        const result = await requestProjectWorkspaceChange(`/api/admin/projects/${Number(projectId)}/availability`, 'PATCH', { available });
        state.availableProjectIds = result.availableProjectIds;
        const project = state.projectWorkspace.find((item) => item.projectId === Number(projectId));
        if (project) project.availableForPublish = available;
        const badge = document.getElementById(`project-availability-badge-${projectId}`);
        if (badge) {
          badge.className = `badge ${available ? 'badge-mint' : 'badge-gray'}`;
          badge.textContent = available ? 'Available to publish' : 'Not available to publish';
        }
        syncPublicProjectsFromWorkspace();
        state.projectCatalogStatus = 'unloaded';
        showToast(available ? 'Project is now available to publish.' : 'Project is no longer available to publish.', 'success');
      } catch (error) {
        showToast(`Could not update project availability: ${error.message}`, 'error');
        render();
      }
    }
    async function saveProjectEntry(entryId) {
      try {
        await requestProjectWorkspaceChange(`/api/admin/project-entries/${Number(entryId)}`, 'PATCH', {
          ...getProjectEntryUpdate(entryId),
        });
        clearProjectFormValues(projectEntryFormIds(entryId));
        showToast('Project entry saved.', 'success');
        await loadProjectWorkspace(true);
      } catch (error) {
        showToast(`Could not save project entry: ${error.message}`, 'error');
      }
    }
    async function setPhotoConsentSummary(photoId, allConsentRecorded) {
      try {
        await requestProjectWorkspaceChange(`/api/admin/photos/${Number(photoId)}/consent-summary`, 'PATCH', { allConsentRecorded });
        showToast(allConsentRecorded ? 'Photo consent marked recorded.' : 'Photo consent flag cleared; any approval was revoked.', 'success');
        await loadProjectWorkspace(true);
      } catch (error) {
        showToast(`Could not update photo consent: ${error.message}`, 'error');
        render();
      }
    }
    async function addPhotoConsent(event, photoId) {
      event.preventDefault();
      try {
        await requestProjectWorkspaceChange(`/api/admin/photos/${Number(photoId)}/consents`, 'POST', {
          personId: Number(document.getElementById(`consent-person-${photoId}`).value),
          consentGivenBy: document.getElementById(`consent-giver-${photoId}`).value,
          consentDate: document.getElementById(`consent-date-${photoId}`).value,
          guardianName: document.getElementById(`consent-guardian-${photoId}`).value,
        });
        clearProjectFormValues([
          `consent-person-${photoId}`, `consent-giver-${photoId}`,
          `consent-date-${photoId}`, `consent-guardian-${photoId}`,
        ]);
        showToast('Individual consent record added. Verify the complete consent set before marking the photo cleared.', 'success');
        await loadProjectWorkspace(true);
      } catch (error) {
        showToast(`Could not add consent record: ${error.message}`, 'error');
      }
    }
    async function savePhotoConsent(photoId, consentId) {
      try {
        await requestProjectWorkspaceChange(`/api/admin/photos/${Number(photoId)}/consents/${Number(consentId)}`, 'PATCH', {
          consentGivenBy: document.getElementById(`consent-giver-${consentId}`).value,
          consentDate: document.getElementById(`consent-date-${consentId}`).value,
          guardianName: document.getElementById(`consent-guardian-${consentId}`).value,
        });
        clearProjectFormValues([
          `consent-giver-${consentId}`, `consent-date-${consentId}`, `consent-guardian-${consentId}`,
        ]);
        showToast('Individual consent record saved; verify the photo consent flag before approval.', 'success');
        await loadProjectWorkspace(true);
      } catch (error) {
        showToast(`Could not save consent record: ${error.message}`, 'error');
      }
    }
    async function deletePhotoConsent(photoId, consentId) {
      const confirmed = await confirmAdminAction({
        title: 'Delete consent record',
        message: 'Delete this individual consent record? The photo will need a fresh consent review.',
        confirmLabel: 'Delete record',
        danger: true,
      });
      if (!confirmed) return;
      try {
        await requestProjectWorkspaceChange(`/api/admin/photos/${Number(photoId)}/consents/${Number(consentId)}`, 'DELETE', {});
        showToast('Consent record deleted; photo consent has been cleared.', 'success');
        await loadProjectWorkspace(true);
      } catch (error) {
        showToast(`Could not delete consent record: ${error.message}`, 'error');
      }
    }
    async function reviewProjectPhoto(photoId, status) {
      if (!isAdminRole()) {
        showToast('Only Admins can update photo review status.', 'error');
        return;
      }
      if (status === 'Approved') {
        const confirmed = await confirmAdminAction({
          title: 'Approve photo',
          message: 'Approve this photo for public use once the project is published?',
          confirmLabel: 'Approve photo',
        });
        if (!confirmed) return;
      }
      try {
        const result = await requestProjectWorkspaceChange(`/api/admin/photos/${Number(photoId)}/review`, 'POST', { status });
        showToast(`Photo ${result.photoId} marked ${result.reviewStatus}.`, 'success');
        await loadProjectWorkspace(true);
      } catch (error) {
        showToast(`Could not update photo review: ${error.message}`, 'error');
      }
    }
    // Page editors can save drafts; only Admin/Boss roles may publish or restore.
    function canEditSiteContent() {
      return isAdminRole() || state.auth.role === 'Editor';
    }
    function canApproveSiteDrafts() {
      return isAdminRole();
    }
    function markDraft(pageKey) {
      // Mark only the edited page dirty and preserve independent draft values for all pages.
      state.dirtyPages[pageKey] = true;
    }
    async function requestSiteContentChange(url, body) {
      // CMS mutations use JSON and convert server validation failures into visible errors.
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
      return result;
    }
    async function saveDraftAction(pageKey) {
      if (!canEditSiteContent()) {
        showToast('You do not have permission to edit site content.', 'error');
        return;
      }
      try {
        const result = await requestSiteContentChange(`/api/site-content/${encodeURIComponent(pageKey)}/draft`, {
          draft: getDraft(pageKey),
        });
        state.drafts[pageKey] = deepClone(result.draft);
        state.hasDraft[pageKey] = true;
        state.dirtyPages[pageKey] = false;
        showToast('Draft saved for Admin approval. It is not visible on the public site.', 'info');
        render();
      } catch (error) {
        showToast(`Could not save draft: ${error.message}`, 'error');
      }
    }
    async function publishPageAction(pageKey, label) {
      if (!canApproveSiteDrafts()) {
        showToast('Only an Admin can approve and publish site drafts.', 'error');
        return;
      }
      if (state.dirtyPages[pageKey]) {
        showToast('Save your latest edits as a draft before approving.', 'error');
        return;
      }
      if (!state.hasDraft[pageKey]) {
        showToast('There is no draft to approve. Save a draft first.', 'error');
        return;
      }
      try {
        const result = await requestSiteContentChange(`/api/site-content/${encodeURIComponent(pageKey)}/publish`, {
        });
        state.live[pageKey] = deepClone(result.live);
        delete state.drafts[pageKey];
        state.hasDraft[pageKey] = false;
        state.dirtyPages[pageKey] = false;
        state.versionHistory[pageKey] = deepClone(result.versionHistory);
        showToast(label + ' approved and published!', 'success');
        render();
      } catch (error) {
        showToast(`Could not publish draft: ${error.message}`, 'error');
      }
    }
    function openVersionHistory(pageKey, label) {
      const hist = state.versionHistory[pageKey] || [];
      const canRestore = canApproveSiteDrafts();
      openModal(`
        <div class="modal-header">
          <h3 class="font-display font-bold">Version History — ${esc(label)}</h3>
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
                  ${canRestore ? `<button onclick="restoreSnapshot('${pageKey}', ${i}, '${esc(label)}')" class="btn btn-outline btn-sm">Restore</button>` : ''}
                </div>
              `).join('')}
            </div>
          `}
        </div>
      `);
    }
    async function restoreSnapshot(pageKey, idx, label) {
      if (!canApproveSiteDrafts()) {
        showToast('Only an Admin can restore a published version.', 'error');
        return;
      }
      const snap = (state.versionHistory[pageKey] || [])[idx];
      if (!snap) return;
      try {
        const result = await requestSiteContentChange(`/api/site-content/${encodeURIComponent(pageKey)}/restore`, {
          index: idx,
        });
        state.live[pageKey] = deepClone(result.live);
        delete state.drafts[pageKey];
        state.hasDraft[pageKey] = false;
        state.dirtyPages[pageKey] = false;
        state.versionHistory[pageKey] = deepClone(result.versionHistory);
        closeModal();
        showToast(`Restored ${label} to snapshot from ${snap.ts}.`, 'success');
        render();
      } catch (error) {
        showToast(`Could not restore version: ${error.message}`, 'error');
      }
    }

    // Derive public impact totals from live projects rather than demo-only constants.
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
      ['involved', 'Get Involved'], ['contact', 'Contact'],
    ];

    const PUBLIC_PATHS = {
      home: '/',
      about: '/about',
      work: '/work',
      map: '/impact-map',
      businesses: '/businesses',
      accountability: '/accountability',
      involved: '/get-involved',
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

    // Keep browser history in sync so links and refreshes restore the selected view.
    function updateUrl(path, replace = false) {
      // Update the address bar without a page reload and optionally replace history state.
      if (window.location.pathname === path) return;
      const method = replace ? 'replaceState' : 'pushState';
      window.history[method]({}, '', path);
    }
    function updatePageTitle(page) {
      document.title = `${ROUTE_TITLES[page] || 'SRCA'} | SRCA`;
    }

    function goPublic(page = 'home', opts = {}) {
      // Public navigation changes state and history before rerendering the shared shell.
      if (state.mode === 'admin' && state.adminPage === 'field') clearProjectPhotoPreviews();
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
      // Admin navigation remains a client-side route only after server-session access exists.
      if (!state.auth.isLoggedIn) { openLogin(); return; }
      if (state.adminPage === 'field' && page !== 'field') clearProjectPhotoPreviews();
      if (page === 'staff' && !['Admin', 'Boss'].includes(state.auth.role)) {
        showToast('Staff Accounts are available to Admins and the Boss.', 'error');
        return;
      }
      state.mode = 'admin';
      state.adminPage = page;
      updateUrl(ADMIN_PATHS[page] || ADMIN_PATHS.crm);
      updatePageTitle(page);
      state.mobileSidebarOpen = false;
      render();
      if (page === 'crm') loadCrmRecords();
      if (page === 'staff') loadStaffUsers();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      if (page === 'edit-work') loadProjectCatalog();
      if (page === 'field') loadProjectWorkspace();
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
      if (state.mode === 'admin' && state.adminPage === 'field' &&
          !(route.mode === 'admin' && route.page === 'field')) {
        clearProjectPhotoPreviews();
      }
      if (route.mode === 'admin' && !state.auth.isLoggedIn) {
        state.mode = 'login';
        state.loginStep = 1;
        updateUrl('/login', true);
        updatePageTitle('login');
      } else {
        if (route.page === 'staff' && !['Admin', 'Boss'].includes(state.auth.role)) {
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
      if (state.mode === 'admin' && state.adminPage === 'crm') loadCrmRecords();
      if (state.mode === 'admin' && state.adminPage === 'edit-work') loadProjectCatalog();
      if (state.mode === 'admin' && state.adminPage === 'field') loadProjectWorkspace();
    }
    let pendingAdminConfirmation = null;
    function openModal(html) {
      // Modal content is generated from escaped values except for the app-owned markup itself.
      document.getElementById('modal-panel').innerHTML = html;
      document.getElementById('modal-backdrop').classList.add('open');
    }
    function closeModal() {
      const resolvePending = pendingAdminConfirmation;
      pendingAdminConfirmation = null;
      document.getElementById('modal-backdrop').classList.remove('open');
      if (resolvePending) resolvePending(false);
    }
    function confirmAdminAction({ title, message, confirmLabel = 'Continue', danger = false }) {
      return new Promise((resolve) => {
        pendingAdminConfirmation = resolve;
        openModal(`
          <div class="modal-header">
            <h3 class="font-display font-bold">${esc(title)}</h3>
            <button type="button" class="admin-confirm-cancel" aria-label="Close" style="background:none;border:none;color:#fff;font-size:20px;">&times;</button>
          </div>
          <div class="modal-body">
            <p style="margin:0;color:var(--slate);line-height:1.6;">${esc(message)}</p>
            <div class="flex justify-end gap-2 mt-4">
              <button type="button" class="btn btn-outline admin-confirm-cancel">Cancel</button>
              <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="admin-confirm-accept">${esc(confirmLabel)}</button>
            </div>
          </div>
        `);
        const finish = (accepted) => {
          if (!pendingAdminConfirmation) return;
          const resolvePending = pendingAdminConfirmation;
          pendingAdminConfirmation = null;
          closeModal();
          resolvePending(accepted);
        };
        document.querySelectorAll('.admin-confirm-cancel').forEach((button) => {
          button.addEventListener('click', () => finish(false));
        });
        document.getElementById('admin-confirm-accept').addEventListener('click', () => finish(true));
        document.getElementById('admin-confirm-accept').focus();
      });
    }
    function showToast(msg, type = 'success') {
      // Toasts provide brief feedback and automatically remove themselves after a timeout.
      const bg = type === 'error' ? '#DC2626' : type === 'info' ? '#1F2937' : '#0E4532';
      const el = document.createElement('div');
      el.className = 'toast';
      el.style.background = bg;
      el.textContent = msg;
      document.getElementById('toast-wrap').appendChild(el);
      setTimeout(() => el.remove(), 3400);
    }

    // =========================================================================
    // 4. PUBLIC SITE RENDERER
    // =========================================================================
    // Public shell renders the shared navigation and active page in the single-page app.
    function renderPublicShell() {
      const p = state.publicPage;
      let body = '';
      if (p === 'home') body = renderPubHome();
      else if (p === 'about') body = renderPubAbout();
      else if (p === 'work') body = renderPubWork();
      else if (p === 'map') body = renderPubMap();
      else if (p === 'businesses') body = renderPubBusinesses();
      else if (p === 'accountability') body = renderPubAccountability();
      else if (p === 'involved') body = renderPubInvolved();
      else if (p === 'contact') body = renderPubContact();

      return `
        <header class="pub-header">
          <div class="pub-header-inner">
            <button onclick="goPublic('home')" style="background:none;border:none;">${renderLogo(false, true)}</button>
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
              <div>${renderLogo(true, false)}${renderParagraphs(state.live.contact.footerTagline, 'text-xs mt-3', 'color:#D5E4DD;max-width:300px;')}</div>
              <div class="flex flex-col gap-2 text-sm">
                <div class="font-display font-bold text-xs uppercase" style="color:#fff;">Explore</div>
                <button onclick="goPublic('about')" style="background:none;border:none;color:#D5E4DD;text-align:left;">About SRCA</button>
                <button onclick="goPublic('work')" style="background:none;border:none;color:#D5E4DD;text-align:left;">Our Work</button>
                <button onclick="goPublic('map')" style="background:none;border:none;color:#D5E4DD;text-align:left;">Impact Map</button>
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
            ${renderParagraphs(subtitle, 'mt-2', 'color:#EBF4F0;max-width:660px;font-size:15px;')}
          </div>
        </section>
      `;
    }

    // Home page combines CMS copy with live project metrics and featured cards.
    function renderPubHome() {
      // Published CMS copy and live database metrics are combined into one public view.
      const h = state.live.home;
      const projects = getPublishedProjects();
      const pillarSummaries = h.pillarSummaries && typeof h.pillarSummaries === 'object'
        ? Object.entries(h.pillarSummaries)
        : [];
      const pillarPhotoNames = {
        Education: 'education - 1.jpg',
        'Basic Human Needs': 'wash station.jpg',
        'Job Creation': 'home repair - after.jpg',
      };
      const pillarPhotoAlt = {
        Education: 'Students learning together in a classroom.',
        'Basic Human Needs': 'A community wash station beside a water tank.',
        'Job Creation': 'A completed home repair project.',
      };
      const pillarDataNames = {
        Education: ['education'],
        'Basic Human Needs': ['basic human needs', 'basic needs', 'water, sanitation & hygiene'],
        'Job Creation': ['job creation', 'jobs'],
      };
      const getPillarPhoto = (pillar) => {
        const fileName = pillarPhotoNames[pillar];
        if (!fileName) return null;
        const matchingPillarNames = pillarDataNames[pillar] || [pillar.toLowerCase()];
        for (const project of projects) {
          if (!matchingPillarNames.includes(String(project.pillarName || '').trim().toLowerCase()) ||
              !Array.isArray(project.photoNames)) continue;
          const photoIndex = project.photoNames.findIndex((name) => getPhotoFileName(name) === fileName);
          if (photoIndex >= 0 && project.photos[photoIndex]) return project.photos[photoIndex];
        }
        return null;
      };
      const featuredPhotos = projects
        .filter((project) => Array.isArray(project.photos) && project.photos.length)
        .slice(0, 3)
        .map((project) => ({ projectName: project.projectName, url: project.photos[0] }));
      const sumProjectMetric = (field) => {
        const values = projects
          .map((project) => project[field])
          .filter((value) => value !== null && value !== undefined && Number.isFinite(Number(value)))
          .map(Number);
        return values.length ? values.reduce((total, value) => total + value, 0) : null;
      };
      const headlineResults = [
        { label: 'People served', value: sumProjectMetric('peopleServed') },
        { label: 'Local Field Officers', value: state.fieldOfficerCount },
        { label: 'Employees', value: sumProjectMetric('employees') },
        { label: 'Hours', value: sumProjectMetric('hours') },
      ].filter((metric) => metric.value !== null && metric.value !== undefined);
      return `
        <section class="hero-band">
          ${waveSVG('position:absolute;right:0;top:10px;width:440px;opacity:0.16;pointer-events:none;')}
          <div class="container" style="position:relative;z-index:2;">
            <span class="badge" style="background:rgba(255,255,255,0.12);color:#FBBF24;border:1px solid rgba(255,255,255,0.2);margin-bottom:14px;">Solomon Rise &amp; Care &middot; Established 2025</span>
            <h1 class="font-display" style="font-size:clamp(30px,5vw,50px);font-weight:800;line-height:1.1;max-width:780px;">${esc(h.heroTitle)}</h1>
            ${renderParagraphs(h.heroSubtitle, 'mt-4', 'font-size:16px;color:#EBF4F0;max-width:640px;')}
            <div class="flex flex-wrap gap-3 mt-6">
              <button onclick="goPublic('involved')" class="btn btn-gold" style="padding:12px 24px;font-size:14px;">${esc(h.ctaText)} &rarr;</button>
              <button onclick="goPublic('map')" class="btn" style="background:rgba(255,255,255,0.14);color:#fff;border:1px solid rgba(255,255,255,0.28);padding:12px 22px;font-size:14px;">Explore Impact Map</button>
            </div>
          </div>
        </section>

        <section class="container" style="padding-top:44px;">
          <div class="card-mint mb-6">
            <div class="text-xs font-bold uppercase text-teal">Our Mission</div>
            ${renderParagraphs(h.missionStatement, 'font-display font-bold text-forest text-base mt-1')}
          </div>
          <div class="mb-6">
            <div class="text-xs font-bold uppercase text-teal">What guides our work</div>
            <h2 class="font-display text-2xl font-bold text-forest mb-4">Pillars of Focus</h2>
            <div class="grid grid-3">
              ${pillarSummaries.length ? pillarSummaries.map(([pillar, summary]) => {
                const photoUrl = getPillarPhoto(pillar);
                return `
                  <article class="card pillar-card">
                    ${photoUrl ? `<img class="pillar-card-image" src="${esc(photoUrl)}" alt="${esc(pillarPhotoAlt[pillar] || pillar)}">` : ''}
                    <div class="pillar-card-content">
                      <div class="text-xs font-bold uppercase text-teal">${esc(pillar)}</div>
                      ${renderParagraphs(summary, 'text-sm text-muted mt-2')}
                    </div>
                  </article>
                `;
              }).join('') : `<div class="card text-sm text-muted">Our focus areas will be shared here soon.</div>`}
            </div>
          </div>
          <div class="mb-6">
            <div class="text-xs font-bold uppercase text-teal">Results from published project records</div>
            <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 class="font-display text-2xl font-bold text-forest">Impact at a Glance</h2>
            </div>
            ${headlineResults.length ? `
              <div class="grid grid-4">
                ${headlineResults.map((metric) => `
                  <article class="card text-center">
                    <div class="font-display font-bold text-forest" style="font-size:clamp(26px,4vw,36px);line-height:1.15;">${Number(metric.value).toLocaleString()}</div>
                    <div class="text-xs font-semibold text-muted mt-2">${esc(metric.label)}</div>
                  </article>
                `).join('')}
              </div>
            ` : `<div class="card text-center text-muted">Impact results will appear as published project data is recorded.</div>`}
            <p class="text-xs text-muted mt-2">Totals aggregate reports from published projects; people served, employee, and hours figures may include repeat reports.</p>
          </div>
          <div>
            <div class="text-xs font-bold uppercase text-teal">From the field</div>
            <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 class="font-display text-2xl font-bold text-forest">Leading Photos</h2>
              <button onclick="goPublic('work')" class="btn btn-outline btn-sm">Explore Our Work &rarr;</button>
            </div>
            ${featuredPhotos.length ? `
              <div class="grid grid-3">
                ${featuredPhotos.map((photo) => `
                  <figure class="card" style="padding:12px;">
                    <img class="project-photo-image" src="${esc(photo.url)}" alt="Approved field photo from ${esc(photo.projectName)}" loading="lazy" decoding="async" />
                    <figcaption class="text-xs font-semibold text-forest mt-2">${esc(photo.projectName)}</figcaption>
                  </figure>
                `).join('')}
              </div>
            ` : `<div class="card text-center text-muted">Approved field photos will appear here as they become available.</div>`}
          </div>
        </section>

        <section class="container" style="padding-top:48px;">
          <h2 class="font-display text-2xl font-bold text-forest text-center mb-4">Frequently Asked Questions</h2>
          <div class="flex flex-col gap-3" style="max-width:760px;margin:0 auto;">
            ${h.faqs.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary>${renderParagraphs(f.a, 'text-sm text-muted mt-2')}</details>`).join('')}
          </div>
        </section>
      `;
    }

    // Published About content is isolated from unpublished CMS drafts.
    function renderPubAbout() {
      const a = state.live.about;
      const founders = a.board.filter((member) => /founder/i.test(member.role || ''));
      const otherLeaders = a.board.filter((member) => !/founder/i.test(member.role || ''));
      return `
        ${renderPubBanner('Who We Are', 'About Solomon Rise & Care', 'Founded in 2025, now employing ~115 local staff across the Solomon Islands.')}
        <div class="container flex flex-col gap-6" style="padding-top:36px;">
          <div class="grid grid-2">
            <div class="card"><h2 class="font-display text-xl font-bold text-forest mb-2">Our History</h2>${renderParagraphs(a.history, 'text-sm text-muted')}</div>
            <div class="card" style="background:var(--forest);color:#fff;border-color:var(--forest);">
              <div class="text-xs font-bold uppercase" style="color:#FBBF24;">Legal Status</div>
              <h3 class="font-display text-xl font-bold mt-1 mb-2">Registered Charitable Association</h3>
              ${renderParagraphs(a.legalStatus, 'text-sm', 'color:#EBF4F0;')}
            </div>
          </div>
          <div>
            <h2 class="font-display text-xl font-bold text-forest mb-3">Board &amp; Leadership</h2>
            <div class="flex flex-col gap-4">
              ${founders.length ? `
                <section>
                  <h3 class="font-display font-bold text-forest mb-2">Founders</h3>
                  <div class="flex flex-col gap-3">
                    ${founders.map((m) => `
                      <article class="card grid grid-2" style="align-items:start;">
                        <div>
                          <div style="width:40px;height:40px;border-radius:50%;background:var(--mint);color:var(--forest);font-weight:800;display:flex;align-items:center;justify-content:center;margin-bottom:10px;">${esc((m.name || '?')[0])}</div>
                          <div class="font-display font-bold text-forest">${esc(m.name)}</div>
                          <div class="text-xs font-semibold text-teal mt-1">${esc(m.role)}</div>
                        </div>
                        ${m.bio ? `<div class="card-cream">${renderParagraphs(m.bio, 'text-sm text-muted')}</div>` : ''}
                      </article>
                    `).join('')}
                  </div>
                </section>
              ` : ''}
              ${otherLeaders.length ? `
                <div class="grid grid-3">
                  ${otherLeaders.map((m) => `
                    <article class="card">
                      <div style="width:40px;height:40px;border-radius:50%;background:var(--mint);color:var(--forest);font-weight:800;display:flex;align-items:center;justify-content:center;margin-bottom:10px;">${esc((m.name || '?')[0])}</div>
                      <div class="font-display font-bold text-forest">${esc(m.name)}</div>
                      <div class="text-xs font-semibold text-teal mt-1">${esc(m.role)}</div>
                      ${m.bio ? renderParagraphs(m.bio, 'text-xs text-muted mt-2') : ''}
                    </article>
                  `).join('')}
                </div>
              ` : ''}
            </div>
          </div>
          <div class="card">
            <h3 class="font-display font-bold text-forest mb-3">Current Partners</h3>
            <div class="flex flex-wrap gap-2">${a.partners.map((p) => `<span class="badge badge-mint" style="padding:6px 14px;font-size:12px;">${esc(p)}</span>`).join('')}</div>
          </div>
        </div>
      `;
    }

    function formatProjectDate(value) {
      if (!value) return 'No entry date';
      const date = new Date(value);
      return Number.isNaN(date.getTime()) ? 'No entry date' : date.toLocaleDateString();
    }

    function formatDateTimeLocal(value) {
      if (!value) return '';
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return '';
      return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    }

    function getProjectFormValue(key, fallback) {
      return Object.prototype.hasOwnProperty.call(state.projectFormValues, key)
        ? state.projectFormValues[key]
        : fallback == null ? '' : fallback;
    }

    function setProjectFormValue(key, value) {
      state.projectFormValues[key] = value;
    }

    function clearProjectFormValues(keys) {
      keys.forEach((key) => delete state.projectFormValues[key]);
    }

    function renderProjectMetrics(project) {
      const metrics = [
        ['People served', project.peopleServed],
        ['Employees', project.employees],
        ['Hours', project.hours],
        ['Monthly revenue', project.monthlyRevenue],
      ].filter(([, value]) => value !== null && value !== undefined);
      if (!metrics.length) return `<p class="text-xs text-muted mt-3">No metrics recorded across project entries.</p>`;
      return `<div class="flex flex-wrap gap-2 mt-3">${metrics.map(([label, value]) => `<span class="badge badge-gray">${esc(label)}: ${Number(value).toLocaleString()}</span>`).join('')}</div>`;
    }

    function renderProjectDescription(description, className = 'text-sm text-muted mt-1') {
      if (typeof description !== 'string' || !description.trim()) return '';
      return renderParagraphs(description, className);
    }

    function renderProjectPhotos(project) {
      if (!Array.isArray(project.photos) || project.photos.length === 0) {
        return `<p class="text-xs text-muted mt-3">No approved photos are available.</p>`;
      }
      const projectId = Number(project.projectId);
      const photoIndex = Math.min(
        Math.max(0, Number(state.projectPhotoIndexes[projectId]) || 0),
        project.photos.length - 1
      );
      state.projectPhotoIndexes[projectId] = photoIndex;
      return `
        <div class="project-photo-carousel mt-3">
          <img id="project-photo-image-${projectId}" class="project-photo-image"
            src="${esc(project.photos[photoIndex])}"
            alt="Photo ${photoIndex + 1} of ${project.photos.length} for ${esc(project.projectName)}"
            loading="lazy" decoding="async" />
          <div class="flex items-center justify-between gap-2 mt-2">
            <button id="project-photo-prev-${projectId}" type="button" class="btn btn-outline btn-sm"
              aria-label="Previous photo for ${esc(project.projectName)}"
              onclick="changeProjectPhoto(${projectId}, -1)" ${photoIndex === 0 ? 'disabled' : ''}>Previous</button>
            <span id="project-photo-count-${projectId}" class="text-xs text-muted" aria-live="polite">
              Photo ${photoIndex + 1} of ${project.photos.length}
            </span>
            <button id="project-photo-next-${projectId}" type="button" class="btn btn-outline btn-sm"
              aria-label="Next photo for ${esc(project.projectName)}"
              onclick="changeProjectPhoto(${projectId}, 1)" ${photoIndex === project.photos.length - 1 ? 'disabled' : ''}>Next</button>
          </div>
        </div>
      `;
    }

    function changeProjectPhoto(projectId, direction) {
      const project = state.projects.find((item) => Number(item.projectId) === Number(projectId));
      if (!project || !Array.isArray(project.photos) || !project.photos.length) return;
      const currentIndex = Number(state.projectPhotoIndexes[projectId]) || 0;
      const nextIndex = Math.max(0, Math.min(project.photos.length - 1, currentIndex + direction));
      state.projectPhotoIndexes[projectId] = nextIndex;

      const image = document.getElementById(`project-photo-image-${projectId}`);
      const count = document.getElementById(`project-photo-count-${projectId}`);
      const previousButton = document.getElementById(`project-photo-prev-${projectId}`);
      const nextButton = document.getElementById(`project-photo-next-${projectId}`);
      if (image) {
        image.src = project.photos[nextIndex];
        image.alt = `Photo ${nextIndex + 1} of ${project.photos.length} for ${project.projectName}`;
      }
      if (count) count.textContent = `Photo ${nextIndex + 1} of ${project.photos.length}`;
      if (previousButton) previousButton.disabled = nextIndex === 0;
      if (nextButton) nextButton.disabled = nextIndex === project.photos.length - 1;
    }

    function renderProjectCard(project) {
      return `
        <article class="card flex flex-col">
          <div class="text-xs font-bold uppercase text-teal">${esc(project.pillarName)}</div>
          <h3 class="font-display font-bold text-forest text-lg mt-1">${esc(project.projectName)}</h3>
          ${renderProjectDescription(project.projectDescription)}
          <div class="text-xs text-muted mt-2">Latest database entry: ${esc(formatProjectDate(project.entryTimestamp))}</div>
          ${renderProjectMetrics(project)}
          ${renderProjectPhotos(project)}
        </article>
      `;
    }

    // Work page displays only projects explicitly selected for public publication.
    function renderPubWork() {
      // Project cards include only featured, available project IDs selected in CMS/field review.
      const projects = getPublishedProjects();
      const pillars = [...new Set(projects.map((project) => project.pillarName))];
      const activePillar = pillars.includes(state.activePillarTab) ? state.activePillarTab : pillars[0];
      const pillarProjects = projects.filter((project) => project.pillarName === activePillar);
      return `
        ${renderPubBanner('Our Work', 'Our Work in the Solomon Islands', 'Projects shown here come from the project database and are published by site management.')}
        <div class="container flex flex-col gap-5" style="padding-top:32px;">
          ${pillars.length ? `
            <div class="flex flex-wrap gap-2">
              ${pillars.map((pillar) => `<button data-pillar="${esc(pillar)}" onclick="goPublic('work',{pillar:this.dataset.pillar})" class="btn ${activePillar===pillar?'btn-primary':'btn-outline'}">${esc(pillar)}</button>`).join('')}
            </div>
            <div class="grid grid-2">${pillarProjects.map(renderProjectCard).join('')}</div>
          ` : `<div class="card text-center text-muted">No projects have been published yet.</div>`}
        </div>
      `;
    }

    // Map page places approved, consented project photos and entries on Leaflet.
    function renderPubMap() {
      // Map rendering is limited to projects with valid GPS and public approved photo data.
      const projects = getPublishedProjects();
      const mapProjects = projects.filter((project) => project.latitude !== null && project.longitude !== null);
      const pillarColors = getImpactMapPillarColors(mapProjects);
      const sel = projects.find((project) => Number(project.projectId) === Number(state.activeMapPinId)) || projects[0] || null;
      return `
        ${renderPubBanner('Where We Work', state.live.map.headline, state.live.map.intro)}
        <div class="container grid grid-map" style="padding-top:32px;align-items:start;">
          <div class="card" style="padding:16px;">
            <div id="impact-map" class="impact-map" aria-label="Map of published SRCA projects in the Solomon Islands"></div>
            ${pillarColors.size ? `
              <div class="mt-3">
                <div class="text-xs font-bold uppercase text-forest mb-2">Map key</div>
                <div class="impact-map-key">
                  ${Array.from(pillarColors.entries()).map(([pillar, color]) => `
                    <div class="impact-map-key-item">
                      <span class="impact-map-key-dot" style="background:${esc(color)};" aria-hidden="true"></span>
                      <span>${esc(pillar)}</span>
                    </div>
                  `).join('')}
                </div>
              </div>
            ` : ''}
            <div class="text-xs text-muted mt-3">Projects with valid GPS coordinates are shown on the map.</div>
          </div>
          ${sel ? `
            <div class="card">
              <div class="text-xs font-bold uppercase text-teal">${esc(sel.pillarName)}</div>
              <h2 class="font-display text-xl font-bold text-forest mt-1">${esc(sel.projectName)}</h2>
              ${renderProjectDescription(sel.projectDescription)}
              <div class="text-xs text-muted mt-2">Latest database entry: ${esc(formatProjectDate(sel.entryTimestamp))}</div>
              ${renderProjectMetrics(sel)}
              ${renderProjectPhotos(sel)}
              ${sel.gps ? `<div class="text-xs font-mono text-muted mt-3">GPS ${esc(sel.gps)}</div>` : `<div class="text-xs text-muted mt-3">No valid GPS coordinates are recorded for this project's latest entry.</div>`}
              ${sel.entryType ? `<div class="text-xs text-muted mt-2">Entry type: ${esc(sel.entryType)}</div>` : ''}
            </div>
          ` : `<div class="card text-center text-muted">No projects have been published yet.</div>`}
        </div>
      `;
    }

    const IMPACT_MAP_COLORS = ['#D97706', '#38BDF8', '#34A853', '#8B5CF6', '#EF4444'];

    function getImpactMapPillarColors(projects) {
      const pillarColors = new Map();
      projects.forEach((project) => {
        if (!pillarColors.has(project.pillarName)) {
          pillarColors.set(project.pillarName, IMPACT_MAP_COLORS[pillarColors.size % IMPACT_MAP_COLORS.length]);
        }
      });
      return pillarColors;
    }

    function initializeImpactMap() {
      const mapElement = document.getElementById('impact-map');
      if (!mapElement) return;

      const projects = getPublishedProjects().filter((project) => project.latitude !== null && project.longitude !== null);
      const pillarColors = getImpactMapPillarColors(projects);
      impactMap = L.map(mapElement, { scrollWheelZoom: true }).setView([-9.6, 160], 6);
      const baseLayers = {
        OpenTopoMap: L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
          maxZoom: 17,
          attribution: 'Map data: &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, <a href="https://viewfinderpanoramas.org/">SRTM</a> | Map style: &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (<a href="https://creativecommons.org/licenses/by-sa/3.0/">CC-BY-SA</a>)',
        }),
        OpenStreetMap: L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        }),
      };
      baseLayers.OpenStreetMap.addTo(impactMap);
      L.control.layers(baseLayers).addTo(impactMap);

      const markers = projects.map((project) => {
        return L.circleMarker([project.latitude, project.longitude], {
          radius: Number(project.projectId) === Number(state.activeMapPinId) ? 10 : 7,
          color: '#FFFFFF',
          weight: 2,
          fillColor: pillarColors.get(project.pillarName) || IMPACT_MAP_COLORS[0],
          fillOpacity: 0.95,
        }).bindTooltip(esc(project.projectName)).on('click', () => {
          state.activeMapPinId = project.projectId;
          render();
        });
      });

      if (markers.length) {
        const markerGroup = L.featureGroup(markers).addTo(impactMap);
        impactMap.fitBounds(markerGroup.getBounds().pad(0.15));
      }
    }

    // Static/public-business content is CMS-controlled but stored separately from project records.
    function renderPubBusinesses() {
      const projects = getPublishedProjects().filter((project) => Number(project.pillarId) === BUSINESS_PILLAR_ID);
      return `
        ${renderPubBanner('Job Creation', 'Our Businesses', 'Projects connected to the Job Creation pillar are shown here from the project database.')}
        <div class="container flex flex-col gap-5" style="padding-top:32px;">
          ${projects.length
            ? `<div class="grid grid-2">${projects.map(renderProjectCard).join('')}</div>`
            : `<div class="card text-center text-muted">No published Job Creation projects are available yet.</div>`}
        </div>
      `;
    }

    function renderPubAccountability() {
      const data = state.accountabilityData;
      const formatUsd = (value) => new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
      }).format(Number(value));
      const allocationsByPillar = new Map();
      data.allocations.forEach((allocation) => {
        const pillarName = allocation.pillarName || 'Other';
        if (!allocationsByPillar.has(pillarName)) allocationsByPillar.set(pillarName, []);
        allocationsByPillar.get(pillarName).push(allocation);
      });
      const allocationGroups = [...allocationsByPillar.entries()].map(([pillarName, allocations]) => ({
        pillarName,
        allocations,
        total: allocations.reduce((sum, allocation) => sum + Number(allocation.amountAllocated), 0),
      }));
      const largestProjectAllocation = Math.max(
        0,
        ...data.allocations.map((allocation) => Number(allocation.amountAllocated))
      );
      return `
        ${renderPubBanner('Transparency', 'Accountability & Governance', 'This page displays funding, project-allocation, and document records currently available in the connected database.')}
        <div class="container flex flex-col gap-6" style="padding-top:32px;max-width:920px;">
          <div class="card text-center">
            <div class="text-xs font-bold uppercase text-teal">Funding awards</div>
            <div class="font-display font-bold text-forest mt-2" style="font-size:clamp(30px,5vw,44px);line-height:1.15;">${formatUsd(data.totalAwarded)}</div>
            <div class="text-xs font-semibold text-muted mt-2">Total funding awarded · ${Number(data.fundingCount).toLocaleString()} records</div>
          </div>
          <div>
            <div class="text-xs font-bold uppercase text-teal">Where funding goes</div>
            <h2 class="font-display text-2xl font-bold text-forest mb-4">Project allocations by pillar</h2>
            ${allocationGroups.length ? `<div class="grid grid-2">${allocationGroups.map((group) => `
              <section class="card">
                <div class="flex justify-between items-center gap-3 mb-4">
                  <h3 class="font-display font-bold text-forest">${esc(group.pillarName)}</h3>
                  <span class="text-sm font-bold text-teal">${formatUsd(group.total)}</span>
                </div>
                <div class="flex flex-col gap-4">
                  ${group.allocations.map((allocation) => {
                    const amount = Number(allocation.amountAllocated);
                    const percent = largestProjectAllocation > 0 ? (amount / largestProjectAllocation) * 100 : 0;
                    return `
                      <div>
                        <div class="flex justify-between items-center gap-3 text-sm mb-2">
                          <span class="font-semibold text-forest">${esc(allocation.projectName)}</span>
                          <span class="text-muted shrink-0">${formatUsd(amount)}</span>
                        </div>
                        <div class="funding-bar-track" aria-hidden="true">
                          <div class="funding-bar-fill" style="width:${percent}%;"></div>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              </section>
            `).join('')}</div>` : `<div class="card text-center text-muted">No project funding allocations are available.</div>`}
            <p class="text-xs text-muted mt-2">Bar lengths compare each project with the largest allocation shown.</p>
          </div>
          <div>
            <h2 class="font-display text-xl font-bold text-forest mb-3">Published accountability documents</h2>
            <div class="grid grid-3">
              ${data.documents.length ? data.documents.map((document) => {
                let url = '';
                if (typeof document.publicUrl === 'string' && document.publicUrl.trim()) {
                  try {
                    const parsedUrl = new URL(document.publicUrl, window.location.origin);
                    if (parsedUrl.protocol === 'http:' || parsedUrl.protocol === 'https:') url = parsedUrl.href;
                  } catch (error) {
                    url = '';
                  }
                }
                return `<article class="card">
                  <div class="font-display font-bold text-forest text-sm">${esc(document.title)}</div>
                  <div class="text-xs text-muted mt-1">${esc(document.type)}${document.fiscalYear ? ` · FY ${esc(document.fiscalYear)}` : ''}</div>
                  ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm mt-3">View document</a>` : `<div class="text-xs text-muted mt-3">No public link is available.</div>`}
                </article>`;
              }).join('') : `<div class="card text-center text-muted" style="grid-column:1/-1;">No published accountability documents are available.</div>`}
            </div>
          </div>
        </div>
      `;
    }

    // Get-involved page chooses the inquiry form and available participation options.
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
                ${renderParagraphs(pw.description, 'text-xs mt-2 flex-1', `color:${sel===pw.type?'#EBF4F0':'var(--muted)'};`)}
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
          <section class="contact-form card">
            <h2 class="font-display text-xl font-bold text-forest mb-4">Contact Form</h2>
            <form onsubmit="submitContactMessage(event)" class="contact-form-grid">
              <div class="contact-form-field contact-form-name">
                <label for="contact-first-name" class="field-label">Name <span class="text-coral">*</span></label>
                <div class="contact-form-name-grid">
                  <div>
                    <label for="contact-first-name" class="text-xs text-muted">First</label>
                    <input id="contact-first-name" name="firstName" class="input" autocomplete="given-name" maxlength="100" required />
                  </div>
                  <div>
                    <label for="contact-last-name" class="text-xs text-muted">Last</label>
                    <input id="contact-last-name" name="lastName" class="input" autocomplete="family-name" maxlength="100" required />
                  </div>
                </div>
              </div>
              <div class="contact-form-field">
                <label for="contact-email" class="field-label">Email <span class="text-coral">*</span></label>
                <input id="contact-email" name="email" type="email" class="input" autocomplete="email" maxlength="254" required />
              </div>
              <div class="contact-form-field">
                <label for="contact-topic" class="field-label">Message Topic <span class="text-coral">*</span></label>
                <select id="contact-topic" name="topic" class="select" required>
                  <option value="" selected disabled>Select Option</option>
                  ${['General question', 'Partnership', 'Donation', 'Volunteering', 'Other'].map((topic) => `<option value="${esc(topic)}">${esc(topic)}</option>`).join('')}
                </select>
              </div>
              <div class="contact-form-field contact-form-message">
                <label for="contact-message" class="field-label">Message</label>
                <textarea id="contact-message" name="message" class="textarea" maxlength="600" oninput="document.getElementById('contact-message-count').textContent=this.value.length"></textarea>
                <div id="contact-message-count" class="text-xs text-muted">0 of 600 max characters</div>
              </div>
              <p class="contact-form-notice text-xs text-muted">Messages go to the recipient address configured by SRCA staff.</p>
              <div class="contact-form-submit">
                <button type="submit" class="btn btn-primary">Submit</button>
              </div>
            </form>
          </section>
        </div>
      `;
    }

    // Submit contact forms with browser validation and surface server-side email errors.
    async function submitContactMessage(e) {
      // Browser-side submit is also backed by server validation and SES delivery checks.
      e.preventDefault();
      const form = e.currentTarget;
      const submitButton = form.querySelector('button[type="submit"]');
      if (submitButton.disabled) return;
      submitButton.disabled = true;
      try {
        const response = await fetch('/api/public/contact-messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            firstName: form.elements.firstName.value.trim(),
            lastName: form.elements.lastName.value.trim(),
            email: form.elements.email.value.trim(),
            topic: form.elements.topic.value,
            message: form.elements.message.value.trim(),
          }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
        form.reset();
        document.getElementById('contact-message-count').textContent = '0 of 600 max characters';
        showToast(result.message || 'Your message has been sent.', 'success');
      } catch (error) {
        showToast(`Could not send your message: ${error.message}`, 'error');
      } finally {
        submitButton.disabled = false;
      }
    }

    function renderErdInquiryForm(currentLabel) {
      const sel = state.preselectedInquiryType;
      const orgReq = ['Funder', 'University', 'Business'].includes(sel);
      const isUni = sel === 'University';
      const isGiving = ['Donor', 'Funder'].includes(sel);
      const sourcePath = `${state.lastPublicPage} → ${currentLabel}`;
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
              <select id="f-giving" class="select"><option>Under $1,000</option><option>$1,000-$5,000</option><option>$5,000-$25,000</option><option>$25,000-$50,000</option><option>$50,000+</option></select>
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

    // Submit structured donor/partner inquiry data to the public CRM endpoint.
    async function submitPublicInquiry(e) {
      e.preventDefault();
      const pillars = Array.from(document.querySelectorAll('input[name="f-pillars"]:checked')).map((c) => c.value);
      const supportTypes = Array.from(document.querySelectorAll('input[name="f-support"]:checked')).map((c) => c.value);
      if (!pillars.length || !supportTypes.length) { showToast('Select at least one Pillar and one Support Type.', 'error'); return; }
      const form = e.currentTarget;
      const submitButton = form.querySelector('button[type="submit"]');
      if (submitButton.disabled) return;
      submitButton.disabled = true;
      try {
        const response = await fetch('/api/public/inquiries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            inquiryType: document.getElementById('f-type').value,
            title: document.getElementById('f-title').value,
            firstName: document.getElementById('f-first').value.trim(),
            lastName: document.getElementById('f-last').value.trim(),
            email: document.getElementById('f-email').value.trim(),
            phone: document.getElementById('f-phone').value.trim(),
            organization: document.getElementById('f-org').value.trim(),
            role: document.getElementById('f-role').value.trim(),
            university: document.getElementById('f-uni') ? document.getElementById('f-uni').value.trim() : '',
            program: document.getElementById('f-prog') ? document.getElementById('f-prog').value.trim() : '',
            country: document.getElementById('f-country').value,
            state: document.getElementById('f-state').value.trim(),
            givingRange: document.getElementById('f-giving') ? document.getElementById('f-giving').value : '',
            pillars,
            supportTypes,
            sourcePage: document.getElementById('f-source').value,
            message: document.getElementById('f-msg').value.trim(),
            newsletterOptIn: document.getElementById('f-news').checked,
            consentToBeContacted: document.getElementById('f-consent').checked,
          }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
        form.reset();
        showToast(`Inquiry submitted. Our team will review your request. Reference #${result.inquiryId}.`, 'success');
      } catch (error) {
        showToast(`Could not submit inquiry: ${error.message}`, 'error');
      } finally {
        submitButton.disabled = false;
      }
    }

    // =========================================================================
    // 5. 2-STEP MFA STAFF LOGIN
    // =========================================================================
    const STAFF_PASSWORD_SPECIAL_CHARACTERS = new Set([
      '^', '$', '*', '.', '[', ']', '{', '}', '(', ')', '?', '"', '!', '@', '#', '%', '&', '/', '\\',
      ',', '>', '<', "'", ':', ';', '|', '_', '~', '`', '=', '+', '-',
    ]);

    function getStaffPasswordRequirements(password) {
      const characters = Array.from(password);
      return [
        { key: 'length', label: 'At least 8 characters', met: characters.length >= 8 },
        { key: 'uppercase', label: 'At least one uppercase letter (A–Z)', met: /[A-Z]/.test(password) },
        { key: 'lowercase', label: 'At least one lowercase letter (a–z)', met: /[a-z]/.test(password) },
        { key: 'number', label: 'At least one number (0–9)', met: /[0-9]/.test(password) },
        {
          key: 'symbol',
          label: 'At least one special character (for example !, #, or @)',
          met: characters.some((character, index) => (
            STAFF_PASSWORD_SPECIAL_CHARACTERS.has(character) ||
            (character === ' ' && index > 0 && index < characters.length - 1)
          )),
        },
        { key: 'maximum', label: 'No more than 256 characters', met: characters.length <= 256 },
      ];
    }

    function updateStaffPasswordRequirements() {
      // Update checklist UI as the user types but rely on server validation for the actual account.
      const input = document.getElementById('new-password');
      if (!input) return;
      const requirements = getStaffPasswordRequirements(input.value);
      requirements.forEach((requirement) => {
        const status = document.getElementById(`new-password-rule-${requirement.key}`);
        if (!status) return;
        status.textContent = requirement.met ? '✓' : '○';
        status.style.color = requirement.met ? '#176B45' : 'var(--muted)';
        status.setAttribute('aria-label', requirement.met ? 'Met' : 'Not met');
      });
      const submitButton = document.getElementById('new-password-submit');
      if (submitButton) submitButton.disabled = state.loginSubmitting || requirements.some((requirement) => !requirement.met);
    }

    // Login UI mirrors the server's Cognito challenge policy and MFA states.
    function renderLogin() {
      const mfaInstructions = state.loginChallenge === 'SOFTWARE_TOKEN_MFA'
        ? 'Enter the six-digit code from your authenticator app.'
        : state.loginChallenge === 'SMS_MFA'
          ? `Enter the six-digit text message code sent to ${state.loginEmail}.`
          : `Enter the six-digit code sent to ${state.loginEmail}.`;
      return `
        <div style="min-height:100vh;background:var(--cream);position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;padding:20px;">
          ${waveSVG('position:absolute;top:-10px;left:-20px;width:320px;opacity:0.5;pointer-events:none;')}
          ${waveSVG('position:absolute;bottom:-10px;right:-20px;width:320px;opacity:0.5;transform:rotate(180deg);pointer-events:none;')}
          <div style="position:relative;z-index:2;width:100%;max-width:420px;">
            <div class="flex justify-center mb-6">${renderLogo(false, false)}</div>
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
                  <div>
                    <label class="field-label" for="new-password">New password</label>
                    <input id="new-password" type="password" minlength="8" maxlength="256" autocomplete="new-password" aria-describedby="new-password-requirements" required class="input" oninput="updateStaffPasswordRequirements()" />
                  </div>
                  <div id="new-password-requirements" class="card-mint text-xs" aria-live="polite">
                    <p class="font-bold mb-2">Your password must meet every requirement:</p>
                    <ul class="flex flex-col gap-1" style="list-style:none;padding:0;margin:0;">
                      ${getStaffPasswordRequirements('').map((requirement) => `<li><span id="new-password-rule-${requirement.key}" aria-label="Not met" style="display:inline-block;width:1.2em;color:var(--muted);">○</span> ${requirement.label}</li>`).join('')}
                    </ul>
                  </div>
                  ${state.loginError ? `<p class="text-xs" role="alert" style="color:#b42318;">${esc(state.loginError)}</p>` : ''}
                  <button id="new-password-submit" type="submit" class="btn btn-primary w-full" disabled>Set password</button>
                </form>
              ` : `
                <div class="text-center mb-4">
                  <span class="badge badge-mint mb-2">Step 2 of 2 &middot; Multi-Factor Auth</span>
                  <h1 class="font-display text-xl font-bold text-forest">Enter 6-digit code</h1>
                  <p class="text-xs text-muted mt-1">${esc(mfaInstructions)}</p>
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
    // First login step requests Cognito authentication with the staff email.
    async function handleLogin1(e) {
      // Password submission may return an MFA/challenge state or a completed staff session.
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
        if (!STAFF_LOGIN_CHALLENGES.includes(result.challenge)) {
          throw new Error(`Unsupported Cognito sign-in challenge: ${result.challenge || 'unknown'}.`);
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
    // Challenge step completes Cognito MFA or forced password setup.
    async function handleLogin2(e) {
      // Challenge submission changes only based on Cognito's challenge name.
      e.preventDefault();
      if (state.loginSubmitting) return;
      const newPassword = state.loginChallenge === 'NEW_PASSWORD_REQUIRED'
        ? document.getElementById('new-password').value
        : '';
      if (state.loginChallenge === 'NEW_PASSWORD_REQUIRED' && getStaffPasswordRequirements(newPassword).some((requirement) => !requirement.met)) {
        state.loginError = 'Choose a password that meets every requirement listed above.';
        render();
        return;
      }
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
            newPassword,
          }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'The code was not accepted.');
        if (result.challenge) {
          if (!STAFF_LOGIN_CHALLENGES.includes(result.challenge)) {
            throw new Error(`Unsupported Cognito follow-up challenge: ${result.challenge}.`);
          }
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

    // Load CRM rows and staff owner choices once, with cached UI state for expansion.
    async function loadCrmRecords() {
      // Refresh CRM rows and owner options, preserving the browser's expanded-row preferences.
      if (state.crmLoading) return;
      state.crmLoading = true;
      state.crmError = '';
      if (state.mode === 'admin' && state.adminPage === 'crm') render();
      try {
        const response = await fetch('/api/admin/crm');
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Unable to load CRM records.');
        if (!Array.isArray(result.records) || !Array.isArray(result.staffOptions)) {
          throw new Error('The CRM response was invalid.');
        }
        state.crmRecords = result.records;
        state.crmStaffOptions = result.staffOptions;
        state.crmLoaded = true;
        state.expandedCrmIds = state.expandedCrmIds.filter((id) => state.crmRecords.some((record) => record.id === id));
      } catch (error) {
        state.crmError = error.message;
      } finally {
        state.crmLoading = false;
        if (state.mode === 'admin' && state.adminPage === 'crm') render();
      }
    }

    async function requestCrmChange(url, method, body) {
      // Central CRM mutation wrapper validates HTTP success and returns normalized server errors.
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
      await loadCrmRecords();
      return result;
    }

    // Merge website staff records with Cognito account and invitation status.
    async function loadStaffUsers() {
      state.staffLoading = true;
      state.staffError = '';
      render();
      try {
        const response = await fetch('/api/admin/staff');
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Unable to load staff.');
        state.staffUsers = result.staff || [];
        state.staffError = result.warning || '';
      } catch (error) {
        state.staffError = error.message;
      } finally {
        state.staffLoading = false;
        if (state.mode === 'admin' && state.adminPage === 'staff') render();
      }
    }

    async function createStaff() {
      // Create the PostgreSQL record and Cognito account according to the selected role.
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
      // Protect Boss/Admin roles in the UI and delegate authorization to the server.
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
      ['edit-work', 'work', '3. Published Projects'],
      ['edit-map', 'map', '4. Impact Map'],
      ['edit-businesses', 'businesses', '5. Our Businesses'],
      ['edit-accountability', 'accountability', '6. Accountability'],
      ['edit-involved', 'involved', '7. Get Involved'],
      ['edit-contact', 'contact', '8. Contact & Footer'],
    ];

    // Admin shell contains role-gated navigation and the active management workspace.
    function renderAdminShell() {
      // Sidebar and content mode are role-gated; server routes remain the security authority.
      const role = state.auth.role;
      const pendingDraftCount = Object.values(state.hasDraft).filter(Boolean).length;
      const projectNeedsReviewCount = state.projectWorkspace.filter((project) => !project.availableForPublish).length;
      const isSiteEditor = state.adminPage.startsWith('edit-');
      const sidebarHTML = `
        <div style="padding:18px;border-bottom:1px solid rgba(255,255,255,0.12);" class="flex items-center justify-between">
          ${renderLogo(true, true)}
          <button onclick="state.mobileSidebarOpen=false; render()" class="mobile-toggle" style="background:none;border:none;color:#fff;font-size:20px;">&times;</button>
        </div>
        <div class="admin-sidebar-scroll">
          <button onclick="goAdmin('crm')" class="side-btn ${state.adminPage==='crm'?'active':''}">
            <span>CRM</span>
            <span class="badge" style="background:rgba(255,255,255,0.16);color:#fff;">${state.crmRecords.length}</span>
          </button>

          <button onclick="state.editSiteExpanded=!state.editSiteExpanded; render()" class="side-btn">
            <span>Site Content (8 Pages)</span>
            ${isAdminRole(role) && pendingDraftCount ? `<span class="badge" style="background:#D97706;color:#fff;" title="Drafts awaiting approval">${pendingDraftCount}</span>` : ''}
            <span>${state.editSiteExpanded ? '&#9662;' : '&#9656;'}</span>
          </button>
          ${state.editSiteExpanded ? `
            <div class="side-sub-wrap">
              ${EDIT_PAGES.map(([id, key, label]) => `
                <button onclick="goAdmin('${id}')" class="side-sub-btn ${state.adminPage===id?'active':''}">
                  <span>${label}</span>
                  ${state.hasDraft[key] ? `<span class="draft-dot" title="Draft awaiting Admin approval"></span>` : ''}
                </button>
              `).join('')}
            </div>
          ` : ''}

          <button onclick="goAdmin('field')" class="side-btn ${state.adminPage==='field'?'active':''}">
            <span>Field Review</span>
            ${state.projectWorkspaceStatus === 'loaded' && projectNeedsReviewCount
              ? `<span class="badge" style="background:#D97706;color:#fff;">${projectNeedsReviewCount}</span>`
              : ''}
          </button>

          <button onclick="goAdmin('ai-updates')" class="side-btn ${state.adminPage==='ai-updates'?'active':''}">
            <span>&#10024; AI Donor Updates</span>
          </button>
          ${['Admin', 'Boss'].includes(role) ? `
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
      else if (state.adminPage === 'staff' && ['Admin', 'Boss'].includes(role)) content = renderStaffManagement();
      else if (state.adminPage === 'edit-home') content = renderEditHome();
      else if (state.adminPage === 'edit-about') content = renderEditAbout();
      else if (state.adminPage === 'edit-work') content = renderEditWork();
      else if (state.adminPage === 'edit-map') content = renderEditMap();
      else if (state.adminPage === 'edit-businesses') content = renderEditBusinesses();
      else if (state.adminPage === 'edit-accountability') content = renderEditAccountability();
      else if (state.adminPage === 'edit-involved') content = renderEditInvolved();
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
            <div class="admin-content ${isSiteEditor ? `cms-page-editor ${state.cmsTextSize === 'large' ? 'cms-text-large' : ''}` : ''}">
              ${role === 'Viewer' ? `<div class="card-mint mb-4 text-xs text-forest"><strong>Viewing access only:</strong> You can inspect all pages and CRM records, but editing, publishing, approving, and CSV export are disabled.</div>` : ''}
              ${role === 'Editor' ? `<div class="card-mint mb-4 text-xs text-forest"><strong>Editor access:</strong> Site changes are saved as drafts and require Admin approval before going live.</div>` : ''}
              ${isAdminRole(role) && pendingDraftCount ? `<div class="card-mint mb-4 text-xs text-forest"><strong>${pendingDraftCount} site draft${pendingDraftCount === 1 ? '' : 's'} awaiting approval.</strong> Review a page marked with a draft badge, then approve and publish it.</div>` : ''}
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
      // Editors save drafts; Admin/Boss controls publish or restore only after confirmation.
      const canEdit = canEditSiteContent();
      const canApprove = canApproveSiteDrafts();
      const hasDraft = !!state.hasDraft[pageKey];
      const isDirty = !!state.dirtyPages[pageKey];
      const histCount = (state.versionHistory[pageKey] || []).length;
      return `
        <div class="editor-bar">
          <div>
            <div class="flex items-center gap-2 flex-wrap">
              <h1 class="font-display text-xl font-bold text-forest">${esc(title)}</h1>
              ${isDirty ? `<span class="badge badge-gold">Unsaved Changes</span>` : hasDraft ? `<span class="badge badge-gold">Awaiting Admin Approval</span>` : `<span class="badge badge-mint">Published Live</span>`}
            </div>
            <p class="text-xs text-muted mt-1">${esc(subtitle)}</p>
            <p class="text-xs text-muted mt-1">Leave a blank line between paragraphs; the public page will preserve them as separate paragraphs.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" aria-pressed="${state.cmsTextSize === 'large'}" onclick="state.cmsTextSize=state.cmsTextSize==='large'?'small':'large'; render()" class="btn btn-outline btn-sm">${state.cmsTextSize === 'large' ? 'Use Compact Text Boxes' : 'Use Large Text Boxes'}</button>
            <button onclick="openVersionHistory('${pageKey}', '${esc(title)}')" class="btn btn-outline btn-sm">Version History (${histCount})</button>
            <button onclick="goPublic('${liveRoute}')" class="btn btn-outline btn-sm">View Live Page &#8599;</button>
            ${canEdit ? `
              <button onclick="saveDraftAction('${pageKey}')" class="btn btn-mint btn-sm">${state.auth.role === 'Editor' ? 'Save Draft for Admin Review' : 'Save as Draft'}</button>
            ` : ''}
            ${canApprove ? `
              <button onclick="publishPageAction('${pageKey}', '${esc(title)}')" class="btn btn-primary btn-sm">Approve &amp; Publish</button>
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
        ${renderPageEditorBar('home', 'Edit Home Page', 'Edit hero text, mission statement, pillar card summaries, and FAQ items — no coding required.', 'home')}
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

    // 3. PROJECT PUBLISHING EDITOR
    function renderEditWork() {
      const d = getDraft('work');
      const dis = state.auth.role === 'Viewer' ? 'disabled' : '';
      const selectedIds = new Set((d.featuredProjectIds || []).map(Number));
      const liveIds = new Set((state.live.work.featuredProjectIds || []).map(Number));
      const unavailableSelectedCount = state.projectCatalog.filter((project) =>
        !project.availableForPublish && selectedIds.has(Number(project.projectId))).length;
      return `
        ${renderPageEditorBar('work', 'Manage Published Projects', 'Field Review controls which database projects are available. Select available projects for a draft; an Admin must approve the selection before projects appear publicly.', 'work')}
        <div class="card flex flex-col gap-3">
          <div class="flex justify-between items-center gap-3 flex-wrap">
            <div>
              <h2 class="font-display font-bold text-forest text-base">Database projects (${state.projectCatalogStatus === 'loaded' ? state.projectCatalog.length : '...'})</h2>
              <p class="text-xs text-muted mt-1">${state.projectCatalog.filter((project) => selectedIds.has(Number(project.projectId))).length} selected for this draft. Projects become public only after an Admin publishes the selection.</p>
              ${unavailableSelectedCount ? `<p class="text-xs mt-1" style="color:#92400E;">${unavailableSelectedCount} selected project${unavailableSelectedCount === 1 ? ' is' : 's are'} no longer available. Remove ${unavailableSelectedCount === 1 ? 'it' : 'them'} from this draft before publishing.</p>` : ''}
            </div>
            ${state.projectCatalogStatus === 'error' ? `<button onclick="state.projectCatalogStatus='unloaded'; loadProjectCatalog()" class="btn btn-outline btn-sm">Retry loading projects</button>` : ''}
          </div>
          ${state.projectCatalogStatus === 'loading' || state.projectCatalogStatus === 'unloaded' ? `<p class="text-sm text-muted">Loading the project catalog…</p>` : ''}
          ${state.projectCatalogStatus === 'error' ? `<p class="text-sm" style="color:#B91C1C;">Could not load projects: ${esc(state.projectCatalogError)}</p>` : ''}
          ${state.projectCatalogStatus === 'loaded' && state.projectCatalog.length === 0 ? `<p class="text-sm text-muted">No projects are currently in the database.</p>` : ''}
          ${state.projectCatalogStatus === 'loaded' ? state.projectCatalog.map((project) => {
            const selected = selectedIds.has(Number(project.projectId));
            const unavailable = !project.availableForPublish;
            const label = unavailable
              ? selected ? 'Unavailable — remove from draft' : 'Unavailable for publishing'
              : selected ? 'Selected in draft' : liveIds.has(Number(project.projectId)) ? 'Currently public' : 'Unpublished';
            const badgeClass = unavailable ? 'badge-gold' : selected ? 'badge-mint' : liveIds.has(Number(project.projectId)) ? 'badge-gold' : 'badge-gray';
            return `
              <label class="card-cream flex items-center gap-3">
                <input type="checkbox" ${selected ? 'checked' : ''} ${dis} ${unavailable && !selected ? 'disabled' : ''}
                  onchange="toggleFeaturedProject(${Number(project.projectId)}, this.checked)" />
                <div class="flex-1">
                  <strong class="font-display text-forest">${esc(project.projectName)}</strong>
                  <span class="text-xs text-muted"> · ${esc(project.pillarName)}</span>
                  ${renderProjectDescription(project.projectDescription, 'text-xs text-muted mt-1')}
                </div>
                <span class="badge ${badgeClass}">${label}</span>
              </label>
            `;
          }).join('') : ''}
        </div>
      `;
    }
    function toggleFeaturedProject(projectId, selected) {
      const d = getDraft('work');
      const selectedIds = new Set((d.featuredProjectIds || []).map(Number));
      if (selected) selectedIds.add(Number(projectId));
      else selectedIds.delete(Number(projectId));
      d.featuredProjectIds = [...selectedIds].sort((a, b) => a - b);
      markDraft('work');
      render();
    }

    // 4. IMPACT MAP EDITOR
    function renderEditMap() {
      const d = getDraft('map');
      const dis = state.auth.role === 'Viewer' ? 'disabled' : '';
      const projects = getPublishedProjects();
      return `
        ${renderPageEditorBar('map', 'Edit Impact Map', 'Customize the map headline and introduction. Project pins come from published database projects with valid GPS coordinates.', 'map')}
        <div class="flex flex-col gap-5">
          <div class="card flex flex-col gap-3">
            <div><label class="field-label">Map Page Headline</label><input ${dis} class="input" value="${esc(d.headline)}" oninput="getDraft('map').headline=this.value; markDraft('map')" /></div>
            <div><label class="field-label">Map Page Intro</label><textarea ${dis} rows="2" class="textarea" oninput="getDraft('map').intro=this.value; markDraft('map')">${esc(d.intro)}</textarea></div>
          </div>
          <div class="card flex flex-col gap-3">
            <h2 class="font-display font-bold text-forest text-base">Published projects (${projects.length})</h2>
            ${projects.length ? projects.map((project) => `<div class="card-cream flex justify-between gap-3 text-sm"><strong class="text-forest">${esc(project.projectName)}</strong><span class="text-muted">${esc(project.pillarName)}${project.gps ? ` · ${esc(project.gps)}` : ' · No GPS'}</span></div>`).join('') : `<p class="text-sm text-muted">No projects are currently published.</p>`}
          </div>
        </div>
      `;
    }

    // 5. DATABASE-BACKED PAGE STATUS
    function renderEditBusinesses() {
      return `
        <div class="card">
          <h1 class="font-display text-xl font-bold text-forest">Job Creation projects</h1>
          <p class="text-sm text-muted mt-2">The public Businesses page shows published database projects linked to Pillar_ID 3 (Job Creation). Manage which projects are public in Site Management &rarr; Published Projects.</p>
        </div>
      `;
    }

    // Accountability data is sourced from PostgreSQL; this page is read-only.
    function renderEditAccountability() {
      const data = state.accountabilityData;
      return `
        <div class="flex flex-col gap-4">
          <div class="card">
            <h1 class="font-display text-xl font-bold text-forest">Accountability data</h1>
            <p class="text-sm text-muted mt-2">Read-only database records: ${data.fundingCount} funding records, ${data.allocations.length} project allocations, and ${data.documents.length} accountability documents.</p>
          </div>
          <div class="card">
            <h2 class="font-display font-bold text-forest">Published documents</h2>
            ${data.documents.length ? data.documents.map((document) => `<div class="text-sm text-muted mt-2">${esc(document.title)} · ${esc(document.type)}</div>`).join('') : `<p class="text-sm text-muted mt-2">No published accountability documents are available.</p>`}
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

    // 8. CONTACT & FOOTER EDITOR
    function renderEditContact() {
      const d = getDraft('contact');
      const dis = state.auth.role === 'Viewer' ? 'disabled' : '';
      return `
        ${renderPageEditorBar('contact', 'Edit Contact & Footer', 'Manage named contact persons, office location, the footer tagline, and the Contact form recipient.', 'contact')}
        <div class="flex flex-col gap-5">
          <div class="card flex flex-col gap-3">
            <div><label class="field-label">Office Location</label><input ${dis} class="input" value="${esc(d.officeLocation)}" oninput="getDraft('contact').officeLocation=this.value; markDraft('contact')" /></div>
            <div><label class="field-label">Footer Tagline</label><textarea ${dis} rows="2" class="textarea" oninput="getDraft('contact').footerTagline=this.value; markDraft('contact')">${esc(d.footerTagline)}</textarea></div>
            <div>
              <label class="field-label">Contact Form Recipient Email</label>
              <input ${dis} type="email" class="input" value="${esc(d.formRecipient === undefined ? state.live.contact.formRecipient : d.formRecipient)}" oninput="getDraft('contact').formRecipient=this.value; markDraft('contact')" />
              <p class="text-xs text-muted mt-1">Published Contact form messages will be sent to this address.</p>
            </div>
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
    // CRM table applies filters and renders expandable inquiry details.
    function renderAdminCRM() {
      const f = state.crmFilters;
      const uniqueOptions = (values) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
      const typeOptions = uniqueOptions([
        ...state.crmRecords.map((record) => record.inquiryType),
        f.type === 'All' ? '' : f.type,
      ]);
      const statusOptions = uniqueOptions([
        'New', 'Contacted', 'In conversation', 'Partner/Donor', 'Closed', 'In Progress', 'Qualified',
        ...state.crmRecords.map((record) => record.status),
        f.status === 'All' ? '' : f.status,
      ]);
      const pillarOptions = uniqueOptions([
        ...state.crmRecords.flatMap((record) => record.pillars),
        f.pillar === 'All' ? '' : f.pillar,
      ]);
      const ownerOptions = uniqueOptions([
        'Unassigned',
        ...state.crmRecords.map((record) => record.staffOwner),
        f.owner === 'All' ? '' : f.owner,
      ]);
      const filtered = state.crmRecords.filter((r) => {
        const q = f.search.toLowerCase();
        const contactSearch = r.additionalContacts.map((contact) => `${contact.firstName} ${contact.lastName} ${contact.email} ${contact.relation}`).join(' ');
        const hay = `${r.id} ${r.submitterId} ${r.firstName} ${r.lastName} ${r.organization} ${r.role} ${r.university} ${r.program} ${r.email} ${r.phone} ${r.message} ${r.staffNotes} ${r.inquiryType} ${r.status} ${r.state} ${r.country} ${r.givingRange} ${r.sourcePage} ${r.pillars.join(' ')} ${r.supportTypes.join(' ')} ${contactSearch}`.toLowerCase();
        return (!q || hay.includes(q))
          && (f.type === 'All' || r.inquiryType === f.type)
          && (f.status === 'All' || r.status === f.status)
          && (f.pillar === 'All' || r.pillars.includes(f.pillar))
          && (f.owner === 'All' || r.staffOwner === f.owner);
      });
      const overdueCount = state.crmRecords.filter((r) => r.overdue).length;
      const activePartners = state.crmRecords.filter((r) => r.status === 'Partner/Donor').length;
      const canEdit = state.auth.role !== 'Viewer' && !state.crmLoading;
      const isAdmin = ['Admin', 'Boss'].includes(state.auth.role);

      return `
        <div class="flex flex-col gap-5">
          <div>
            <h1 class="font-display text-2xl font-bold text-forest">CRM</h1>
            <p class="text-xs text-muted">Partners, donors &amp; inquiries &middot; Click any row to expand the full 2&times;2 PostgreSQL ERD record.</p>
          </div>
          ${state.crmError ? `<div class="card-gold text-xs" role="alert">Could not load CRM data: ${esc(state.crmError)}</div>` : ''}

          <div class="grid grid-4">
            <div class="card"><div class="text-xs font-bold uppercase text-muted">Total Inquiries</div><div class="font-display text-2xl font-bold text-forest mt-1">${state.crmRecords.length}</div></div>
            <div class="card" style="border-color:#FECACA;"><div class="text-xs font-bold uppercase text-coral">Overdue (&gt;5 Days)</div><div class="font-display text-2xl font-bold text-coral mt-1">${overdueCount}</div></div>
            <div class="card"><div class="text-xs font-bold uppercase text-muted">Active Partners/Donors</div><div class="font-display text-2xl font-bold text-teal mt-1">${activePartners}</div></div>
            <div class="card"><div class="text-xs font-bold uppercase text-muted">AI Triage Accuracy</div><div class="font-display text-2xl font-bold text-forest mt-1">Not measured</div></div>
          </div>

          <div class="card flex flex-wrap items-center justify-between gap-2" style="padding:14px;">
            <div class="flex flex-wrap gap-2 flex-1">
              <input class="input" style="max-width:220px;" value="${esc(f.search)}" oninput="state.crmFilters.search=this.value; render()" placeholder="Search name, org, notes..." />
              <select class="select" style="width:auto;" onchange="state.crmFilters.type=this.value; render()">
                <option value="All" ${f.type==='All'?'selected':''}>All Types</option>
                ${typeOptions.map((t) => `<option ${f.type===t?'selected':''}>${esc(t)}</option>`).join('')}
              </select>
              <select class="select" style="width:auto;" onchange="state.crmFilters.status=this.value; render()">
                <option value="All" ${f.status==='All'?'selected':''}>All Statuses</option>
                ${statusOptions.map((s) => `<option ${f.status===s?'selected':''}>${esc(s)}</option>`).join('')}
              </select>
              <select class="select" style="width:auto;" onchange="state.crmFilters.pillar=this.value; render()">
                <option value="All" ${f.pillar==='All'?'selected':''}>All Pillars</option>
                ${pillarOptions.map((p) => `<option ${f.pillar===p?'selected':''}>${esc(p)}</option>`).join('')}
              </select>
              <select class="select" style="width:auto;" onchange="state.crmFilters.owner=this.value; render()">
                <option value="All" ${f.owner==='All'?'selected':''}>All Owners</option>
                ${ownerOptions.map((o) => `<option ${f.owner===o?'selected':''}>${esc(o)}</option>`).join('')}
              </select>
            </div>
            <button onclick="loadCrmRecords()" class="btn btn-outline btn-sm" ${state.crmLoading ? 'disabled' : ''}>${state.crmLoading ? 'Refreshing…' : 'Refresh'}</button>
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
                  ${filtered.length === 0 ? `<tr><td colspan="7" class="text-center text-muted" style="padding:32px;">${state.crmLoading && !state.crmLoaded ? 'Loading CRM records…' : state.crmError && !state.crmLoaded ? 'CRM records could not be loaded.' : state.crmLoaded && !state.crmRecords.length ? 'No inquiries have been submitted yet.' : 'No matching CRM records.'}</td></tr>` : filtered.map((r) => {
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
                          ${canEdit ? `<select class="select" style="width:auto;padding:5px 8px;font-size:12px;" onchange="setCrmStatus('${r.id}', this.value)">${statusOptions.map((s)=>`<option ${r.status===s?'selected':''}>${esc(s)}</option>`).join('')}</select>` : `<span class="badge badge-mint">${esc(r.status)}</span>`}
                        </td>
                        <td style="max-width:260px;">
                          <div class="text-xs">${esc(r.message)}</div>
                          <div class="text-xs font-semibold text-teal mt-1">&#10024; ${esc(r.aiTriageValue)} &middot; ${esc(r.aiSuggestedOwner)}</div>
                        </td>
                        <td class="text-right" style="white-space:nowrap;">
                          <button onclick="openAiReply('${r.id}')" class="btn btn-mint btn-sm">&#10024; AI Reply</button>
                          ${isAdmin ? `<button onclick="deleteCrmInquiry(${r.inquiryId})" class="btn btn-danger btn-sm" style="margin-left:4px;">Delete</button>` : ''}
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
                ${r.university ? `<div><strong>University:</strong> ${esc(r.university)} — ${esc(r.program)}</div>` : ''}
              </div>

              <div class="card flex flex-col gap-2 text-xs" style="padding:16px;">
                <div class="flex justify-between"><strong class="text-forest uppercase">2. Inquiry Details</strong><span class="font-mono text-muted">${esc(r.id)}</span></div>
                <div class="flex flex-wrap gap-1">${r.pillars.map((p)=>`<span class="badge badge-mint">${esc(p)}</span>`).join('')}${r.supportTypes.map((st)=>`<span class="badge badge-blue">${esc(st)}</span>`).join('')}</div>
                <div><strong>Location:</strong> ${esc(r.state ? r.state + ', ' : '')}${esc(r.country)} &middot; <strong>Giving:</strong> ${esc(r.givingRange)}</div>
                <div><strong>Submitted:</strong> ${esc(r.submittedAt ? new Date(r.submittedAt).toLocaleString() : 'Unknown')} &middot; <strong>SourcePage:</strong> <code>${esc(r.sourcePage)}</code></div>
                <div><strong>Newsletter:</strong> ${r.newsletterOptIn?'Yes':'No'} &middot; <strong>Contact consent:</strong> ${r.consentToBeContacted?'Yes':'No'}</div>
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
    async function deleteCrmInquiry(inquiryId) {
      const record = state.crmRecords.find((item) => Number(item.inquiryId) === Number(inquiryId));
      if (!record || !isAdminRole()) return;
      const name = `${record.firstName || ''} ${record.lastName || ''}`.trim() || record.email || `inquiry ${inquiryId}`;
      const confirmed = await confirmAdminAction({
        title: 'Delete CRM inquiry',
        message: `Permanently delete the inquiry for ${name}? Related inquiry details will also be deleted.`,
        confirmLabel: 'Delete inquiry',
        danger: true,
      });
      if (!confirmed) return;
      try {
        await requestCrmChange(`/api/admin/crm/${Number(inquiryId)}`, 'DELETE', {});
        state.crmRecords = state.crmRecords.filter((item) => Number(item.inquiryId) !== Number(inquiryId));
        state.expandedCrmIds = state.expandedCrmIds.filter((id) => id !== record.id);
        showToast('Inquiry deleted.', 'success');
        render();
      } catch (error) {
        showToast(`Could not delete inquiry: ${error.message}`, 'error');
      }
    }
    async function setCrmStatus(id, val) {
      const r = state.crmRecords.find((x) => x.id === id);
      if (!r) return;
      try {
        await requestCrmChange(`/api/admin/crm/${r.inquiryId}/status`, 'PATCH', { status: val });
        showToast('Status updated.', 'success');
      } catch (error) {
        showToast(`Could not update status: ${error.message}`, 'error');
      }
    }
    async function saveNotes(id) {
      const r = state.crmRecords.find((x) => x.id === id);
      if (!r) return;
      try {
        await requestCrmChange(`/api/admin/crm/${r.inquiryId}/notes`, 'PATCH', {
          staffNotes: document.getElementById('sn-' + id).value,
        });
        showToast('Staff notes saved.', 'success');
      } catch (error) {
        showToast(`Could not save staff notes: ${error.message}`, 'error');
      }
    }
    async function addExtraContact(e, id) {
      e.preventDefault();
      const r = state.crmRecords.find((x) => x.id === id);
      if (!r) return;
      try {
        await requestCrmChange(`/api/admin/crm/${r.inquiryId}/contacts`, 'POST', {
          firstName: document.getElementById('ec-fn-' + id).value.trim(),
          lastName: document.getElementById('ec-ln-' + id).value.trim(),
          email: document.getElementById('ec-em-' + id).value.trim(),
          relation: document.getElementById('ec-rl-' + id).value.trim(),
        });
        showToast('Additional contact added.', 'success');
      } catch (error) {
        showToast(`Could not add additional contact: ${error.message}`, 'error');
      }
    }
    function openOverrideModal(id) {
      const r = state.crmRecords.find((x) => x.id === id);
      if (!r) return;
      openModal(`
        <div class="modal-header"><h3 class="font-display font-bold">Override AI Triage — ${esc(r.id)}</h3><button onclick="closeModal()" style="background:none;border:none;color:#fff;font-size:20px;">&times;</button></div>
        <form onsubmit="saveOverride(event,'${r.id}')" class="modal-body flex flex-col gap-3">
          <div><label class="field-label">Override Type</label><select id="ov-t" class="select" onchange="updateCrmOverrideFields()"><option>Value Adjusted</option><option>Owner Reassigned</option><option>Spam Flag Changed</option></select></div>
          <div id="ov-value-field"><label class="field-label">AI Triage Value</label><input id="ov-v" class="input" value="${esc(r.aiTriageValue === 'Not triaged' ? '' : r.aiTriageValue)}" /></div>
          <div id="ov-owner-field" style="display:none;"><label class="field-label">Assigned Owner</label><select id="ov-owner" class="select"><option value="">Unassigned</option>${state.crmStaffOptions.map((staff) => `<option value="${staff.staffId}" ${r.staffOwnerId === staff.staffId ? 'selected' : ''}>${esc(staff.name)}</option>`).join('')}</select></div>
          <div id="ov-spam-field" style="display:none;"><label class="field-label">Spam Flag</label><input id="ov-spam" class="input" value="${esc(r.aiSpamFlag === 'Not checked' ? '' : r.aiSpamFlag)}" /></div>
          <div class="flex justify-end gap-2 mt-2"><button type="button" onclick="closeModal()" class="btn btn-outline btn-sm">Cancel</button><button type="submit" class="btn btn-primary btn-sm">Log Override</button></div>
        </form>
      `);
    }
    function updateCrmOverrideFields() {
      const overrideType = document.getElementById('ov-t').value;
      document.getElementById('ov-value-field').style.display = overrideType === 'Value Adjusted' ? '' : 'none';
      document.getElementById('ov-owner-field').style.display = overrideType === 'Owner Reassigned' ? '' : 'none';
      document.getElementById('ov-spam-field').style.display = overrideType === 'Spam Flag Changed' ? '' : 'none';
    }
    async function saveOverride(e, id) {
      e.preventDefault();
      const r = state.crmRecords.find((x) => x.id === id);
      if (!r) return;
      const overrideType = document.getElementById('ov-t').value;
      const payload = { overrideType };
      if (overrideType === 'Value Adjusted') payload.aiTriageValue = document.getElementById('ov-v').value.trim();
      if (overrideType === 'Owner Reassigned') {
        const selectedOwner = document.getElementById('ov-owner').value;
        payload.staffId = selectedOwner ? Number(selectedOwner) : null;
      }
      if (overrideType === 'Spam Flag Changed') payload.spamFlag = document.getElementById('ov-spam').value.trim();
      try {
        await requestCrmChange(`/api/admin/crm/${r.inquiryId}/triage`, 'PATCH', payload);
        closeModal();
        showToast('AI triage override saved.', 'success');
      } catch (error) {
        showToast(`Could not save triage override: ${error.message}`, 'error');
      }
    }
    async function openAiReply(id) {
      const r = state.crmRecords.find((x) => x.id === id);
      if (!r) return;
      if (state.crmReplyGenerating) {
        showToast('A reply draft is already being generated.', 'info');
        return;
      }
      state.crmReplyGenerating = true;
      const canEdit = state.auth.role !== 'Viewer' && !state.crmLoading;
      showToast('Generating a reply draft with Amazon Bedrock…', 'info');
      try {
        const response = await fetch(`/api/admin/crm/${r.inquiryId}/draft-reply`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
        if (typeof result.draft !== 'string' || !result.draft.trim()) {
          throw new Error('Amazon Bedrock returned an empty reply draft.');
        }
        openModal(`
          <div class="modal-header"><h3 class="font-display font-bold">&#10024; AI Draft Reply — ${esc(r.firstName)} ${esc(r.lastName)}</h3><button onclick="closeModal()" style="background:none;border:none;color:#fff;font-size:20px;">&times;</button></div>
          <div class="modal-body flex flex-col gap-3">
            <div class="badge badge-gold" style="align-self:flex-start;">Human review required — nothing is sent automatically</div>
            <textarea rows="7" ${canEdit?'':'disabled'} class="textarea">${esc(result.draft)}</textarea>
            ${canEdit ? `<label class="flex items-center gap-2 text-xs font-bold text-forest"><input id="rep-ok" type="checkbox" /> I reviewed this draft and will contact ${esc(r.email)} through our approved email channel.</label>` : ''}
            <div class="flex justify-end gap-2"><button onclick="closeModal()" class="btn btn-outline btn-sm">Close</button>${canEdit ? `<button onclick="markCrmContacted('${r.id}')" class="btn btn-primary btn-sm">Mark Contacted</button>` : ''}</div>
          </div>
        `);
      } catch (error) {
        showToast(`Could not generate an AI reply draft: ${error.message}`, 'error');
      } finally {
        state.crmReplyGenerating = false;
      }
    }
    async function markCrmContacted(id) {
      if (!document.getElementById('rep-ok')?.checked) { showToast('Check the human-review box first.', 'error'); return; }
      const r = state.crmRecords.find((x) => x.id === id);
      if (!r) return;
      try {
        await requestCrmChange(`/api/admin/crm/${r.inquiryId}/mark-contacted`, 'POST', {});
        closeModal();
        showToast('Inquiry marked contacted. No email was sent by this site.', 'success');
      } catch (error) {
        showToast(`Could not update inquiry: ${error.message}`, 'error');
      }
    }
    function exportCsv() {
      const rows = [['InquiryID','SubmitterID','Name','Org','Email','Type','Pillars','Status','Owner'], ...state.crmRecords.map((r) => [r.id, r.submitterId, `${r.firstName} ${r.lastName}`, r.organization, r.email, r.inquiryType, r.pillars.join('; '), r.status, r.staffOwner])];
      const escapeCsvValue = (value) => {
        const text = String(value == null ? '' : value);
        const safeText = /^[\t\r\n ]*[=+\-@]/.test(text) ? `'${text}` : text;
        return `"${safeText.replace(/"/g, '""')}"`;
      };
      const blob = new Blob([rows.map((row) => row.map(escapeCsvValue).join(',')).join('\n')], { type: 'text/csv' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'srca-crm.csv'; a.click();
      showToast('CRM exported to srca-crm.csv', 'success');
    }

    // =========================================================================
    // 10. PHOTO REVIEW, FIELD REVIEW & AI DONOR UPDATES
    // =========================================================================
    function renderProjectPhoto(project, photo, canEdit) {
      const preview = state.projectPhotoPreviews[photo.photoId] || {};
      const status = photo.reviewStatus.toLowerCase();
      const canApprove = photo.allConsentRecorded;
      return `
        <article class="card-cream flex flex-col gap-3">
          ${preview.url
            ? `<img class="project-review-image" src="${esc(preview.url)}" alt="Review preview for ${esc(project.projectName)}" loading="lazy" decoding="async" />`
            : `<div class="project-review-image project-review-placeholder">${esc(preview.error || (photo.hasPhotoObject ? 'Loading photo preview…' : 'No valid photo path is available.'))}</div>`}
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong class="font-display text-forest">Photo #${photo.photoId}</strong>
            <span class="badge ${status === 'approved' ? 'badge-mint' : status === 'rejected' ? 'badge-coral' : 'badge-gold'}">${esc(photo.reviewStatus)}</span>
          </div>
          <label class="flex items-center gap-2 text-xs font-bold text-forest">
            <input type="checkbox" ${photo.allConsentRecorded ? 'checked' : ''} ${canEdit ? '' : 'disabled'}
              onchange="setPhotoConsentSummary(${photo.photoId}, this.checked)" />
            Everyone pictured has consented
          </label>
          ${!photo.allConsentRecorded
            ? `<p class="text-xs" style="color:#92400E;">Record that everyone pictured has consented before approval.</p>`
            : !preview.url
              ? `<p class="text-xs text-muted">The preview is unavailable. Approval can still proceed; the image must be present on the public server to display on the site.</p>`
              : ''}
          <div class="flex flex-wrap gap-2">
            ${status !== 'approved' ? `<button onclick="reviewProjectPhoto(${photo.photoId}, 'Approved')" class="btn btn-primary btn-sm" ${canEdit && canApprove ? '' : 'disabled'}>Approve photo</button>` : ''}
            ${status !== 'rejected' ? `<button onclick="reviewProjectPhoto(${photo.photoId}, 'Rejected')" class="btn btn-danger btn-sm" ${canEdit ? '' : 'disabled'}>Reject</button>` : ''}
            ${status !== 'pending' ? `<button onclick="reviewProjectPhoto(${photo.photoId}, 'Pending')" class="btn btn-outline btn-sm" ${canEdit ? '' : 'disabled'}>Mark pending</button>` : ''}
          </div>
        </article>
      `;
    }
    function renderProjectEntry(project, entry, index, canEdit) {
      const entryId = entry.entryId;
      return `
        <details class="entry-accordion">
          <summary><strong>Entry #${entryId}${index === 0 ? ' · Latest' : ''}</strong><span>${esc(formatProjectDate(entry.entryTimestamp))}</span><span>${entry.photos.length} photo${entry.photos.length === 1 ? '' : 's'}</span></summary>
          <article class="card-cream flex flex-col gap-3">
          <div class="grid grid-3">
            <div>
              <label class="field-label" for="entry-timestamp-${entryId}">Entry date &amp; time</label>
              <input id="entry-timestamp-${entryId}" type="datetime-local" class="input" value="${esc(getProjectFormValue(`entry-timestamp-${entryId}`, formatDateTimeLocal(entry.entryTimestamp)))}" ${canEdit ? '' : 'disabled'}
                oninput="setProjectFormValue('entry-timestamp-${entryId}', this.value)" />
            </div>
            <div>
              <label class="field-label" for="entry-type-${entryId}">Entry type</label>
              <input id="entry-type-${entryId}" class="input" value="${esc(getProjectFormValue(`entry-type-${entryId}`, entry.entryType))}" ${canEdit ? '' : 'disabled'}
                oninput="setProjectFormValue('entry-type-${entryId}', this.value)" />
            </div>
            <div>
              <label class="field-label" for="entry-gps-${entryId}">GPS (latitude, longitude)</label>
              <input id="entry-gps-${entryId}" class="input" value="${esc(getProjectFormValue(`entry-gps-${entryId}`, entry.locationGps))}" ${canEdit ? '' : 'disabled'}
                oninput="setProjectFormValue('entry-gps-${entryId}', this.value)" />
            </div>
            <div>
              <label class="field-label" for="entry-people-${entryId}">People served</label>
              <input id="entry-people-${entryId}" type="number" min="0" step="1" class="input" value="${esc(getProjectFormValue(`entry-people-${entryId}`, entry.peopleServed))}" ${canEdit ? '' : 'disabled'}
                oninput="setProjectFormValue('entry-people-${entryId}', this.value)" />
            </div>
            <div>
              <label class="field-label" for="entry-employees-${entryId}">Employees</label>
              <input id="entry-employees-${entryId}" type="number" min="0" step="1" class="input" value="${esc(getProjectFormValue(`entry-employees-${entryId}`, entry.employees))}" ${canEdit ? '' : 'disabled'}
                oninput="setProjectFormValue('entry-employees-${entryId}', this.value)" />
            </div>
            <div>
              <label class="field-label" for="entry-hours-${entryId}">Hours</label>
              <input id="entry-hours-${entryId}" type="number" min="0" step="0.01" class="input" value="${esc(getProjectFormValue(`entry-hours-${entryId}`, entry.hours))}" ${canEdit ? '' : 'disabled'}
                oninput="setProjectFormValue('entry-hours-${entryId}', this.value)" />
            </div>
            <div>
              <label class="field-label" for="entry-revenue-${entryId}">Monthly revenue</label>
              <input id="entry-revenue-${entryId}" type="number" min="0" step="0.01" class="input" value="${esc(getProjectFormValue(`entry-revenue-${entryId}`, entry.monthlyRevenue))}" ${canEdit ? '' : 'disabled'}
                oninput="setProjectFormValue('entry-revenue-${entryId}', this.value)" />
            </div>
            <div style="grid-column:span 2;">
              <label class="field-label" for="entry-note-${entryId}">Internal entry note</label>
              <textarea id="entry-note-${entryId}" rows="2" class="textarea" ${canEdit ? '' : 'disabled'}
                oninput="setProjectFormValue('entry-note-${entryId}', this.value)">${esc(getProjectFormValue(`entry-note-${entryId}`, entry.note))}</textarea>
            </div>
          </div>
          ${canEdit ? `<button onclick="saveProjectEntry(${entryId})" class="btn btn-primary btn-sm" style="align-self:flex-start;">Save entry</button>` : ''}
          <div>
            <h4 class="font-display font-bold text-forest text-sm mb-2">Photos (${entry.photos.length})</h4>
            ${entry.photos.length
              ? `<div class="grid grid-2">${entry.photos.map((photo) => renderProjectPhoto(project, photo, canEdit)).join('')}</div>`
              : `<p class="text-xs text-muted">No photos are attached to this entry.</p>`}
          </div>
          </article>
        </details>
      `;
    }

    // Photo-review view separates consent metadata from field-entry project data.
    function renderFieldReview() {
      if (!isAdminRole()) {
        return `
          <div class="card">
            <h1 class="font-display text-2xl font-bold text-forest">Field Review</h1>
            <p class="text-sm text-muted mt-2">Only Admins can view or edit project records and photo consent information.</p>
          </div>
        `;
      }
      if (state.projectWorkspaceStatus === 'loading' || state.projectWorkspaceStatus === 'unloaded') {
        return `<div class="card text-sm text-muted">Loading projects, entries, and photos…</div>`;
      }
      if (state.projectWorkspaceStatus === 'error') {
        return `<div class="card"><p class="text-sm" style="color:#B91C1C;">Could not load project records: ${esc(state.projectWorkspaceError)}</p><button onclick="loadProjectWorkspace(true)" class="btn btn-outline btn-sm mt-3">Retry</button></div>`;
      }

      const canEdit = isAdminRole();
      return `
        <div class="flex flex-col gap-5">
          <div class="flex flex-wrap justify-between items-center gap-2">
            <div>
              <h1 class="font-display text-2xl font-bold text-forest">Field Review · Projects</h1>
              <p class="text-xs text-muted">Review all projects and every entry, grouped by project. Mark a project available here; choose which available projects are public in Published Projects.</p>
            </div>
            <button onclick="loadProjectWorkspace(true)" class="btn btn-outline btn-sm">Refresh records</button>
          </div>
          <div class="card-mint text-xs text-forest">
            Photos can be approved when the submitted consent confirmation is checked and the image is available.
          </div>
          ${state.projectWorkspace.length
            ? state.projectWorkspace.map((project) => `
              <details class="project-accordion">
                <summary>
                  <span><strong>${esc(project.projectName)}</strong><small>${esc(project.pillarName)} · ${project.entries.length} entries</small></span>
                  <span class="badge ${project.availableForPublish ? 'badge-mint' : 'badge-gray'}">${project.availableForPublish ? 'Available to publish' : 'Not available to publish'}</span>
                </summary>
              <section class="card flex flex-col gap-4">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 class="font-display text-xl font-bold text-forest">${esc(project.projectName)}</h2>
                    <div class="text-xs text-muted">Project #${project.projectId} · ${esc(project.pillarName)} · ${project.entries.length} entries</div>
                  </div>
                  <span id="project-availability-badge-${project.projectId}" class="badge ${project.availableForPublish ? 'badge-mint' : 'badge-gray'}">
                    ${project.availableForPublish ? 'Available to publish' : 'Not available to publish'}
                  </span>
                </div>
                <div class="grid grid-2">
                  <div>
                    <label class="field-label" for="project-name-${project.projectId}">Project name</label>
                    <input id="project-name-${project.projectId}" class="input" value="${esc(getProjectFormValue(`project-name-${project.projectId}`, project.projectName))}" ${canEdit ? '' : 'disabled'}
                      oninput="setProjectFormValue('project-name-${project.projectId}', this.value)" />
                  </div>
                  <div>
                    <label class="field-label" for="project-pillar-${project.projectId}">Pillar</label>
                    <select id="project-pillar-${project.projectId}" class="select" ${canEdit ? '' : 'disabled'}
                      onchange="setProjectFormValue('project-pillar-${project.projectId}', this.value)">
                      ${state.projectPillars.map((pillar) => `<option value="${pillar.pillarId}" ${Number(getProjectFormValue(`project-pillar-${project.projectId}`, project.pillarId)) === pillar.pillarId ? 'selected' : ''}>${esc(pillar.pillarName)}</option>`).join('')}
                    </select>
                  </div>
                  <div style="grid-column:1/-1;">
                    <label class="field-label" for="project-description-${project.projectId}">Brief public description (max 500 characters)</label>
                    <textarea id="project-description-${project.projectId}" rows="2" maxlength="500" class="textarea" ${canEdit ? '' : 'disabled'}
                      oninput="setProjectFormValue('project-description-${project.projectId}', this.value)">${esc(getProjectFormValue(`project-description-${project.projectId}`, project.projectDescription))}</textarea>
                  </div>
                </div>
                <div class="flex flex-wrap items-center justify-between gap-3">
                  <label class="flex items-center gap-2 text-xs font-bold text-forest">
                    <input type="checkbox" ${project.availableForPublish ? 'checked' : ''} ${canEdit ? '' : 'disabled'}
                      onchange="setProjectAvailability(${project.projectId}, this.checked)" />
                    Available in the Published Projects selector
                  </label>
                  ${canEdit ? `<button onclick="saveProjectRecord(${project.projectId})" class="btn btn-primary btn-sm">Save project &amp; entries</button>` : ''}
                </div>
                <div class="flex flex-col gap-3">
                  <h3 class="font-display font-bold text-forest">Project entries</h3>
                  ${project.entries.length
                    ? project.entries.map((entry, index) => renderProjectEntry(project, entry, index, canEdit)).join('')
                    : `<p class="text-sm text-muted">No entries are recorded for this project.</p>`}
                </div>
              </section>
              </details>
            `).join('')
            : `<div class="card text-center text-muted">No database projects are available.</div>`}
        </div>
      `;
    }

    function renderAiDonorUpdates() {
      const canEdit = state.auth.role !== 'Viewer';
      const approved = state.fieldEntries.filter((f) => f.status === 'Approved');
      const m = getLiveMetrics();
      if (!state.aiDonorDraft) {
        state.aiDonorDraft = `Dear SRCA Supporters,\n\nThanks to your generosity, our ${state.fieldOfficerCount} local staff reached ${m.childrenEducated.toLocaleString()} children with education [Source: FE-101], verified ${m.waterStations} clean water stations [Source: FE-102, FE-103], and sustained ${m.smallStartups} community-run startups [Source: FE-104].\n\nEvery figure links directly to verified field data approved by our team.\n\nWith gratitude,\nSolomon Rise & Care Association`;
      }
      return `
        <div class="flex flex-col gap-5" style="max-width:780px;">
          <div><h1 class="font-display text-2xl font-bold text-forest">&#10024; AI Donor Updates</h1><p class="text-xs text-muted">Generates a source-linked donor newsletter draft from approved field entries (no beneficiary PII sent to AI).</p></div>
          <div class="card flex flex-col gap-4">
            <div class="flex flex-wrap gap-2">${approved.map((f) => `<button onclick="showToast('${esc(f.id)}: ${esc(f.project)} (${esc(f.date)})','info')" class="btn btn-mint btn-sm">[Source: ${esc(f.id)}]</button>`).join('')}</div>
            <textarea rows="8" ${canEdit?'':'disabled'} class="textarea" oninput="state.aiDonorDraft=this.value">${esc(state.aiDonorDraft)}</textarea>
            <label class="flex items-center gap-2 text-xs font-bold text-forest"><input type="checkbox" ${state.aiDonorSignedOff?'checked':''} ${canEdit?'':'disabled'} onchange="state.aiDonorSignedOff=this.checked; render()" /> Human review complete — I verify all cited figures and approve this update.</label>
            <div><button ${canEdit && state.aiDonorSignedOff ? '' : 'disabled'} onclick="showToast('Donor update approved & ready to send!','success')" class="btn btn-primary btn-sm">Approve &amp; Export Newsletter</button></div>
          </div>
        </div>
      `;
    }

    // Staff management UI exposes account creation and role controls only to managers.
    function renderStaffManagement() {
      const isBossManager = state.auth.role === 'Boss';
      const rows = state.staffUsers.map((user) => {
        const usernameKey = encodeURIComponent(user.username).replace(/'/g, '%27');
        const isBoss = user.role === 'boss';
        const isAdmin = user.role === 'admin';
        const lockedForAdmin = !isBossManager && (isAdmin || isBoss);
        const roleOptions = [
          ...(isBossManager || isAdmin ? ['admin'] : []),
          'editor', 'field officer', 'viewer',
        ];
        const noSiteAccess = user.noSiteAccess;
        const statusLabel = noSiteAccess
          ? 'No site access'
          : !user.cognitoStatusAvailable
            ? 'Unavailable'
            : !user.cognitoLinked
              ? 'Not linked in Cognito'
              : user.enabled ? 'Enabled' : 'Disabled';
        const statusClass = noSiteAccess
          ? 'badge-gray'
          : user.cognitoStatusAvailable && user.cognitoLinked && user.enabled
            ? 'badge-mint'
            : 'badge-gold';
        return `
          <tr>
            <td style="min-width:190px;"><input id="staff-name-${usernameKey}" class="input" value="${esc(user.name)}" maxlength="100" aria-label="Name for ${esc(user.email)}" ${lockedForAdmin ? 'disabled' : ''} /></td>
            <td style="min-width:210px;">${esc(user.email)}</td>
            <td style="min-width:130px;">
              <select id="staff-role-${usernameKey}" class="input" ${isBoss || lockedForAdmin ? 'disabled' : ''}>
                ${!user.role ? '<option value="" selected disabled>Unassigned</option>' : ''}
                ${roleOptions.map((role) => `<option value="${role}" ${user.role === role ? 'selected' : ''}>${role.split(' ').map((part) => part[0].toUpperCase() + part.slice(1)).join(' ')}</option>`).join('')}
                ${isBoss ? '<option value="boss" selected>Boss</option>' : ''}
              </select>
            </td>
            <td><span class="badge ${statusClass}">${statusLabel}</span></td>
            <td style="white-space:nowrap;">
              <button class="btn btn-outline btn-sm" ${state.staffSubmitting || !user.cognitoStatusAvailable || lockedForAdmin ? 'disabled' : ''} onclick="updateStaff('${usernameKey}','save')">Save</button>
              ${!lockedForAdmin && user.cognitoStatusAvailable && user.cognitoLinked && user.enabled && user.status === 'FORCE_CHANGE_PASSWORD' ? `<button class="btn btn-outline btn-sm" ${state.staffSubmitting ? 'disabled' : ''} onclick="resendStaffInvite('${usernameKey}')">Resend Invitation</button>` : ''}
              ${!user.cognitoStatusAvailable || isBoss || lockedForAdmin || !user.cognitoLinked || (noSiteAccess && !user.enabled) ? '' : `<button class="btn btn-outline btn-sm" ${state.staffSubmitting ? 'disabled' : ''} onclick="updateStaff('${usernameKey}','status')">${user.enabled ? 'Disable' : 'Enable'}</button>`}
            </td>
          </tr>
        `;
      }).join('');
      return `
        <div class="flex flex-col gap-5">
          <div>
            <h1 class="font-display text-2xl font-bold text-forest">Staff Accounts</h1>
            <p class="text-xs text-muted">The staff role controls site access. Cognito handles sign-in and invitations; Field Officers are recorded without a site account. Admins can manage non-admin staff. Only the Boss can assign the Admin role or manage existing Admin and Boss accounts.</p>
          </div>
          <div class="card flex flex-col gap-4" style="max-width:850px;">
            <h2 class="font-display text-lg font-bold text-forest">Add a staff member</h2>
            <div class="grid grid-2 gap-3">
              <input id="staff-new-name" class="input" placeholder="Full name" maxlength="100" aria-label="Staff member name" />
              <input id="staff-new-email" class="input" type="email" placeholder="Email address" maxlength="254" aria-label="Staff member email" />
              <select id="staff-new-role" class="input" aria-label="Staff role">
                <option value="viewer">Viewer</option><option value="editor">Editor</option>${isBossManager ? '<option value="admin">Admin</option>' : ''}<option value="field officer">Field Officer (no site access)</option>
              </select>
            </div>
            <div><button class="btn btn-primary btn-sm" ${state.staffSubmitting ? 'disabled' : ''} onclick="createStaff()">Create Staff Member</button></div>
          </div>
          <div class="card flex flex-col gap-4">
            <div class="flex items-center justify-between">
              <h2 class="font-display text-lg font-bold text-forest">Current staff</h2>
              <button class="btn btn-outline btn-sm" onclick="loadStaffUsers()" ${state.staffLoading ? 'disabled' : ''}>Refresh</button>
            </div>
            ${state.staffError ? `<div class="card-gold text-xs" role="alert">${esc(state.staffError)}</div>` : ''}
            ${state.staffLoading ? '<p class="text-xs text-muted">Loading staff records and Cognito status…</p>' : state.staffUsers.length ? `
              <div style="overflow-x:auto;">
                <table class="table" style="width:100%;border-collapse:collapse;">
                  <thead><tr><th align="left">Name</th><th align="left">Email</th><th align="left">Staff role</th><th align="left">Cognito status</th><th align="left">Actions</th></tr></thead>
                  <tbody>${rows}</tbody>
                </table>
              </div>
            ` : '<p class="text-xs text-muted">No staff records found.</p>'}
            <p class="text-xs text-muted">Boss access is reserved and cannot be assigned here. Only the Boss can assign Admin roles or manage existing Admin and Boss accounts. Field Officers are tracked in the staff table but cannot sign in to the website.</p>
          </div>
        </div>
      `;
    }

    // =========================================================================
    // 11. MAIN RENDER LOOP
    // =========================================================================
    // Central render dispatch updates either public or admin UI based on application state.
    function render(preserveScroll = false) {
      const root = document.getElementById('app');
      const scrollX = preserveScroll ? window.scrollX : 0;
      const scrollY = preserveScroll ? window.scrollY : 0;
      if (impactMap) {
        impactMap.remove();
        impactMap = null;
      }
      if (state.mode === 'login') root.innerHTML = renderLogin();
      else if (state.mode === 'admin') root.innerHTML = renderAdminShell();
      else root.innerHTML = renderPublicShell();
      if (state.mode === 'public' && state.publicPage === 'map') initializeImpactMap();
      if (preserveScroll) {
        requestAnimationFrame(() => {
          const previousScrollBehavior = document.documentElement.style.scrollBehavior;
          document.documentElement.style.scrollBehavior = 'auto';
          window.scrollTo(scrollX, scrollY);
          document.documentElement.style.scrollBehavior = previousScrollBehavior;
        });
      }
    }
    function initializeApp() {
      const root = document.getElementById('app');
      const mode = root.dataset.mode;
      const page = root.dataset.page;
      const fieldOfficerCount = Number(root.dataset.fieldOfficerCount);
      if (!Number.isSafeInteger(fieldOfficerCount) || fieldOfficerCount < 0) {
        throw new Error('The Field Officer count was not provided by the server.');
      }
      state.fieldOfficerCount = fieldOfficerCount;
      if (mode === 'admin' && !state.auth.isLoggedIn) {
        state.mode = 'login';
        updateUrl('/login', true);
        updatePageTitle('login');
      } else {
        state.mode = mode || 'public';
        if (state.mode === 'public') state.publicPage = page || 'home';
        if (state.mode === 'admin') state.adminPage = page || 'crm';
        updatePageTitle(page || 'home');
      }
      render();
      if (state.mode === 'admin' && state.adminPage === 'staff' && ['Admin', 'Boss'].includes(state.auth.role)) loadStaffUsers();
      if (state.mode === 'admin' && state.adminPage === 'crm') loadCrmRecords();
    }
    window.addEventListener('popstate', restoreRouteFromUrl);
    document.addEventListener('DOMContentLoaded', initializeApp);

