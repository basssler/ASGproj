export function renderAppLayout({ users, currentUser, body }) {
  return `
    <header class="topbar">
      <div class="topbar-inner">
        <div class="brand-mark" aria-label="ASG Senate Legislative Portal">
          <span class="seal" aria-hidden="true">ASG</span>
          <div>
            <p class="eyebrow">University of Arkansas</p>
            <p class="brand-title">ASG Senate Legislative Portal</p>
          </div>
        </div>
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
  `;
}
