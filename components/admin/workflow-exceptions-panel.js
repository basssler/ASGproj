import { getWorkflowExceptions } from "../../lib/workflow-audit.js";
import { escapeHtml } from "../../lib/html.js";

export function renderWorkflowExceptionsPanel({ headingLevel = 2 } = {}) {
  const exceptions = getWorkflowExceptions();
  const Heading = headingLevel === 1 ? "h1" : "h2";

  return `
    <article class="card" data-testid="workflow-exceptions-panel">
      <div class="card-header">
        <div>
          <p class="eyebrow">Workflow Audit</p>
          <${Heading} class="card-title">Workflow Exceptions</${Heading}>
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
    <section class="committee-card" data-workflow-exception-code="${escapeHtml(item.code)}">
      <div class="committee-topline">
        <div>
          <h3 class="committee-name">${escapeHtml(item.message)}</h3>
          <p class="committee-description">${escapeHtml(item.entityType)}: ${escapeHtml(item.entityId)}</p>
        </div>
        <span class="chip chip-warning">${escapeHtml(item.severity)}</span>
      </div>
      <p class="body-copy">${escapeHtml(item.correctionPath)}</p>
    </section>
  `;
}
