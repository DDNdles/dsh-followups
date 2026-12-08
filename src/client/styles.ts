export const FOLLOWUPS_CSS = `
.dfu-bar {
  order: 20;
  margin-top: -6px;
  min-width: 0;
  color: var(--dsw-alias-label-primary);
}

.dfu-bar-heading {
  display: flex;
  min-height: 26px;
  align-items: center;
  gap: 8px;
  margin-bottom: 5px;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
}

.dfu-bar-heading > :first-child { font-weight: 500; }
.dfu-bar-status { color: var(--dsw-alias-label-tertiary); }
.dfu-bar-actions { display: flex; align-items: center; gap: 2px; margin-inline-start: auto; }
.dfu-bar-actions .dfu-icon-button { width: 26px; height: 26px; padding: 0; justify-content: center; }

.dfu-chips {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr));
  gap: 6px;
}

.dfu-chip {
  display: flex;
  box-sizing: border-box;
  align-items: center;
  gap: 6px;
  min-height: 48px;
  padding: 6px 8px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
  line-height: 17px;
  text-align: start;
  overflow-wrap: anywhere;
}

button.dfu-chip:not(:disabled) { cursor: pointer; }
.dfu-chip svg { flex: none; color: var(--dsw-alias-label-tertiary); }
.dfu-chip:not(:disabled):hover { border-color: var(--dsw-alias-state-business-primary); }
.dfu-chip:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px; }
.dfu-chip:disabled { color: var(--dsw-alias-label-secondary); }
.dfu-chip.dfu-skeleton { animation: dfu-pulse 1.6s ease-in-out infinite; }
.dfu-chip.dfu-skeleton-space { visibility: hidden; }
.dfu-chip.dfu-skeleton::before {
  content: "";
  width: 72%;
  height: 8px;
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-border-l2);
}
.dfu-chip.dfu-skeleton:nth-child(2)::before { width: 82%; }
.dfu-chip.dfu-skeleton:nth-child(3)::before { width: 64%; }
@keyframes dfu-pulse { 0%, 100% { opacity: .6; } 50% { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .dfu-chip.dfu-skeleton { animation: none; } }
.dfu-bar-error { margin-top: 4px; color: var(--dsw-alias-label-secondary); font-size: 12px; }

.dfu-settings {
  width: 100%;
  padding-bottom: 24px;
  color: var(--dsw-alias-label-primary);
  font-size: 14px;
  line-height: 22px;
}
.dfu-settings *, .dfu-settings { box-sizing: border-box; }
.dfu-setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 24px;
  padding: 16px 0;
  border-bottom: .5px solid var(--dsw-alias-border-l2);
}
.dfu-setting-controls { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.dfu-setting-controls button svg { margin-inline-start: 6px; }
.dfu-description { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
.dfu-mode-option { display: grid; padding-block: 2px; white-space: normal; }
.dfu-settings-error { color: var(--dsw-alias-state-error-primary); font-size: 12px; }
.dfu-settings-section { padding: 16px 0; border-bottom: .5px solid var(--dsw-alias-border-l2); }
.dfu-settings-section h3 { margin: 0; font-size: 14px; font-weight: 600; }
.dfu-field { display: grid; gap: 5px; margin-block: 12px; }
.dfu-input { width: 100%; }
.dfu-field textarea {
  display: block;
  width: 100%;
  min-height: 86px;
  resize: vertical;
  font: inherit;
  padding: 8px 10px;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-layer-1);
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
}
.dfu-field textarea::placeholder { color: var(--dsw-alias-label-tertiary); }
.dfu-field textarea:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 1px; }
.dfu-preview-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.dfu-preview-chips:not(:empty) { margin-top: 10px; }
.dfu-preview-chips .dfu-preview-chip { max-width: 100%; height: auto; min-height: 28px; white-space: normal; overflow-wrap: anywhere; }
`;
