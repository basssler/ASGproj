import { isPublicViewer, isSenator, isChairOfSenate, isProTempore, isAdmin } from "../../lib/permissions.js";

export function renderAppLayout({ users, currentUser, body, currentHash = window.location.hash || "" }) {
  const isSelected = (href) => {
    if (href === "#/legislation") {
      return currentHash === href || (currentHash.startsWith("#/legislation/") && currentHash !== "#/legislation/new");
    }
    if (href === "#/committees") {
      return currentHash === href || (currentHash.startsWith("#/committees/") && !currentHash.endsWith("/agenda"));
    }
    if (href === "#/public/archive") {
      return currentHash === href || currentHash.startsWith("#/public/bills/");
    }
    return currentHash.startsWith(href);
  };

  const mainGroup = {
    title: "Main",
    visible: !isPublicViewer(currentUser),
    items: [
      ["dashboard", "Dashboard", "#/dashboard"],
      ["gavel", "Legislation", "#/legislation"],
      ["groups", "Committees", "#/committees"],
      ["event", "Meetings", "#/meetings"],
    ]
  };

  const opsGroup = {
    title: "Senate Operations",
    visible: !isPublicViewer(currentUser),
    items: [
      ["fact_check", "Review Queue", "#/review", isChairOfSenate(currentUser) || isProTempore(currentUser) || isAdmin(currentUser)],
      ["gavel", "Voting Control", "#/voting/control", isChairOfSenate(currentUser) || isProTempore(currentUser) || isAdmin(currentUser)],
      ["how_to_vote", "Senator Voting", "#/voting/senator", isSenator(currentUser)],
    ].filter(item => item[3] !== false)
  };

  const publicGroup = {
    title: "Public",
    visible: true,
    items: [
      ["visibility", "Public Pop-Out", "#/voting/public-popout"],
      ["history", "Public Archive", "#/public/archive"],
    ]
  };

  const adminGroup = {
    title: "Admin",
    visible: isAdmin(currentUser),
    items: [
      ["settings", "Admin Dashboard", "#/admin"],
      ["list_alt", "Audit Log", "#/admin/audit-log"],
      ["warning", "Workflow Exceptions", "#/admin/workflow-exceptions"],
    ]
  };

  const groups = [mainGroup, opsGroup, publicGroup, adminGroup];

  const sidebarNavHtml = groups
    .filter(g => g.visible && g.items.length > 0)
    .map(g => `
      <div class="nav-group">
        <div class="nav-group-title">${g.title}</div>
        ${g.items.map(([icon, label, href]) => `
          <a class="side-nav-link ${isSelected(href) ? "active" : ""}" href="${href}">
            <span class="material-symbols-outlined" aria-hidden="true">${icon}</span>
            <span>${label}</span>
          </a>
        `).join("")}
      </div>
    `)
    .join("");

  return `
    <div class="portal-shell">
      <aside class="sidebar" aria-label="Primary navigation">
        <div class="sidebar-brand" aria-label="ASG Senate Legislative Portal">
          <span class="seal" aria-hidden="true">
            <span class="material-symbols-outlined" aria-hidden="true">account_balance</span>
          </span>
          <div>
            <p class="brand-title">ASG Senate</p>
            <p class="eyebrow">Governance Portal</p>
          </div>
        </div>
        <nav class="side-nav">
          ${sidebarNavHtml}
        </nav>
        ${
          isSenator(currentUser)
            ? `
              <a class="sidebar-cta" href="#/legislation/new">
                <span class="material-symbols-outlined" aria-hidden="true">add</span>
                <span>Propose Legislation</span>
              </a>
            `
            : ""
        }
      </aside>

      <div class="content-shell">
        <header class="topbar">
          <div class="topbar-title">
            <span class="material-symbols-outlined mobile-menu" aria-hidden="true">menu</span>
            <span>Senate Governance Portal</span>
          </div>
          <div class="topbar-actions">
            <span class="material-symbols-outlined icon-button" aria-hidden="true">notifications</span>
            <span class="material-symbols-outlined icon-button" aria-hidden="true">help_outline</span>
            <span class="support-link">Support</span>
            <label class="user-switcher">
              <span class="field-label">Example current user</span>
              <select class="select" data-action="switch-user" aria-label="Switch example current user">
                ${users
                  .map(
                    (user) => `
                      <option value="${user.id}" ${user.id === currentUser.id ? "selected" : ""}>
                        ${user.displayName} - ${user.role}
                      </option>
                    `,
                  )
                  .join("")}
              </select>
            </label>
          </div>
        </header>
        <main class="main">
          ${body}
        </main>
      </div>
    </div>
  `;
}
