import { escapeHtml } from "../../lib/html.js";
import { isPublicViewer, isSenator, isChairOfSenate, isProTempore, isAdmin } from "../../lib/permissions.js";

export function renderAppLayout({ users, currentUser, body, currentHash = globalThis.window?.location?.hash || "" }) {
  const isPublicSurface = currentHash === "#/voting/public-popout" || currentHash === "#/public" || currentHash.startsWith("#/public/");
  const isSelected = (href) => {
    if (href === "#/legislation") return currentHash === href || (currentHash.startsWith("#/legislation/") && currentHash !== "#/legislation/new");
    if (href === "#/committees") return currentHash === href || currentHash.startsWith("#/committees/");
    if (href === "#/public") return currentHash === href || currentHash === "#/public/";
    if (href === "#/public/legislation") return currentHash === href || currentHash.startsWith("#/public/legislation/");
    if (href === "#/public/archive") return currentHash === href || currentHash.startsWith("#/public/bills/");
    return currentHash.startsWith(href);
  };

  const groups = [
    {
      title: "Main",
      visible: !isPublicSurface && !isPublicViewer(currentUser),
      items: [
        ["dashboard", "Dashboard", "#/dashboard"],
        ["gavel", "Legislation", "#/legislation"],
        ["groups", "Committees", "#/committees"],
        ["event", "Meetings", "#/meetings"],
      ],
    },
    {
      title: "Senate Operations",
      visible: !isPublicSurface && !isPublicViewer(currentUser),
      items: [
        ["fact_check", "Review Queue", "#/review", isChairOfSenate(currentUser) || isProTempore(currentUser) || isAdmin(currentUser)],
        ["gavel", "Voting Control", "#/voting/control", isChairOfSenate(currentUser) || isProTempore(currentUser) || isAdmin(currentUser)],
        ["how_to_vote", "Senator Voting", "#/voting/senator", isSenator(currentUser)],
      ].filter((item) => item[3] !== false),
    },
    {
      title: "Public Records",
      visible: true,
      items: [
        ["account_balance", "Public Overview", "#/public"],
        ["description", "Active Legislation", "#/public/legislation"],
        ["visibility", "Public Vote Display", "#/voting/public-popout"],
        ["history", "Vote Records", "#/public/archive"],
      ],
    },
    {
      title: "Administration",
      visible: !isPublicSurface && isAdmin(currentUser),
      items: [
        ["settings", "Admin Dashboard", "#/admin"],
        ["list_alt", "Audit Log", "#/admin/audit-log"],
        ["warning", "Workflow Exceptions", "#/admin/workflow-exceptions"],
      ],
    },
  ];

  const sidebarNavHtml = groups
    .filter((group) => group.visible && group.items.length > 0)
    .map(
      (group) => `
        <div class="nav-group">
          <div class="nav-group-title">${escapeHtml(group.title)}</div>
          ${group.items
            .map(
              ([icon, label, href]) => `
                <a class="side-nav-link ${isSelected(href) ? "active" : ""}" href="${href}" ${isSelected(href) ? 'aria-current="page"' : ""}>
                  <span class="material-symbols-outlined" aria-hidden="true">${icon}</span>
                  <span>${escapeHtml(label)}</span>
                </a>`,
            )
            .join("")}
        </div>`,
    )
    .join("");

  return `
    <a class="skip-link" href="#main-content">Skip to main content</a>
    <div class="portal-shell">
      <button class="sidebar-overlay" type="button" data-action="close-navigation" aria-label="Close navigation" tabindex="-1"></button>
      <aside class="sidebar" id="primary-sidebar" aria-label="Primary navigation">
        <div class="sidebar-brand-row">
          <div class="sidebar-brand" aria-label="ASG Senate Legislative Portal">
            <span class="seal" aria-hidden="true"><span class="material-symbols-outlined">account_balance</span></span>
            <div><p class="brand-title">ASG Senate</p><p class="eyebrow">Legislative Portal</p></div>
          </div>
          <button class="icon-button sidebar-close" type="button" data-action="close-navigation" aria-label="Close navigation"><span class="material-symbols-outlined" aria-hidden="true">close</span></button>
        </div>
        <nav class="side-nav">${sidebarNavHtml}</nav>
        ${
          !isPublicSurface && isSenator(currentUser)
            ? `<a class="sidebar-cta" href="#/legislation/new"><span class="material-symbols-outlined" aria-hidden="true">add</span><span>Propose Legislation</span></a>`
            : ""
        }
      </aside>

      <div class="content-shell">
        <header class="topbar">
          <div class="topbar-title">
            <button class="icon-button mobile-menu" type="button" data-action="toggle-navigation" aria-controls="primary-sidebar" aria-expanded="false" aria-label="Open navigation"><span class="material-symbols-outlined" aria-hidden="true">menu</span></button>
            <span>${isPublicSurface ? "ASG Senate Public Records" : "Senate Governance Portal"}</span>
          </div>
          <div class="topbar-actions">
            ${
              isPublicSurface
                ? !isPublicViewer(currentUser)
                  ? '<a class="topbar-public-link" href="#/dashboard">Return to workspace</a>'
                  : ""
                : `<a class="topbar-public-link" href="#/public">Public portal</a>
                  <label class="user-switcher">
                    <span class="field-label">Preview as</span>
                    <select class="select" data-action="switch-user" aria-label="Preview portal as a different role">
                      ${users
                        .map((user) => `<option value="${escapeHtml(user.id)}" ${user.id === currentUser.id ? "selected" : ""}>${escapeHtml(user.displayName)} · ${escapeHtml(user.role)}</option>`)
                        .join("")}
                    </select>
                  </label>`
            }
          </div>
        </header>
        <main class="main" id="main-content" tabindex="-1">${body}</main>
        <footer class="site-footer">University of Arkansas Associated Student Government · Official legislative working portal</footer>
      </div>
    </div>
  `;
}
