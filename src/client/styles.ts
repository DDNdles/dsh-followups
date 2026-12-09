export const FOLLOWUPS_CSS = `
.dfu-bar {
  order: 20;
  margin-top: -6px;
  min-width: 0;
  color: var(--dsw-alias-label-primary);
}

.dfu-bar-heading {
  display: flex;
  min-height: 22px;
  align-items: center;
  gap: 6px;
  margin-bottom: 3px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
}

.dfu-bar-heading > :first-child { font-weight: 500; }
.dfu-bar-status { color: var(--dsw-alias-label-tertiary); }
.dfu-bar-actions { display: flex; align-items: center; gap: 2px; margin-inline-start: auto; }
.dfu-bar-actions .dfu-icon-button { width: 22px; height: 22px; padding: 0; justify-content: center; }

.dfu-chips {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.dfu-chip {
  display: flex;
  box-sizing: border-box;
  width: 100%;
  align-items: flex-start;
  gap: 6px;
  min-height: 25px;
  padding: 4px 6px;
  border: 0;
  border-radius: var(--dsw-radius-sm, var(--dsw-radius-md));
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12px;
  line-height: 17px;
  text-align: start;
  overflow-wrap: anywhere;
  transition: background-color 120ms ease, color 120ms ease;
}

button.dfu-chip:not(:disabled) { cursor: pointer; }
.dfu-chip svg { flex: none; margin-top: 2px; color: var(--dsw-alias-label-tertiary); transition: color 120ms ease; }
.dfu-chip:not(:disabled):hover {
  background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-layer-1));
}
.dfu-chip:not(:disabled):hover svg { color: var(--dsw-alias-label-primary); }
.dfu-chip:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px; }
.dfu-chip:disabled { color: var(--dsw-alias-label-secondary); }
.dfu-chip.dfu-skeleton { align-items: center; animation: dfu-pulse 1.6s ease-in-out infinite; }
.dfu-chip.dfu-skeleton::before {
  content: "";
  width: 68%;
  height: 7px;
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-border-l2);
}
.dfu-chip.dfu-skeleton:nth-child(2)::before { width: 82%; }
.dfu-chip.dfu-skeleton:nth-child(3)::before { width: 58%; }
@keyframes dfu-pulse { 0%, 100% { opacity: .6; } 50% { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .dfu-chip.dfu-skeleton { animation: none; } }
.dfu-bar-error { margin-top: 3px; color: var(--dsw-alias-label-secondary); font-size: 11px; }
`;
