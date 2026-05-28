import { getWorkflowExceptions } from "../../lib/workflow-audit.js";

export function renderWorkflowExceptionsPanel() {
  const exceptions = getWorkflowExceptions();

  return `
    <article class="card" data-testid="workflow-exceptions-panel">
      <div class="card-header">
        <div>
          <p class="eyebrow">Workflow Audit</p>
          <h2 class="card-title">Workflow Exceptions</h2>
          <p class="card-copy">Warnings identify records that need review; they are not auto-fixed silently.</p>
        </div>
        <span class="chip ${exceptions.length ? "chip-warning" : "chip-success"}">${exceptions.length} warnings</span>
      </div>
      ${
        exceptions.length
          ? `<div class="directory-list">
              ${exceptions.map(renderException).join("")}
            </div>`
          : `<div class="empty-state">No workflow exceptions detected in the current mock state.</div>`
      }
    </article>
  `;
}

function renderException(item) {
  return `
    <section class="committee-card" data-workflow-exception-code="${item.code}">
      <div class="committee-topline">
        <div>
          <h3 class="committee-name">${item.message}</h3>
          <p class="committee-description">${item.entityType}: ${item.entityId}</p>
        </div>
        <span class="chip chip-warning">${item.severity}</span>
      </div>
      <p class="body-copy">${item.correctionPath}</p>
    </section>
  `;
}
