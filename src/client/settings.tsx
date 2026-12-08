import { useEffect, useId, useState, type ReactNode } from 'react';
import { Button, IconChevronDownOutlineRegular, IconRefreshOutlineRegular, Input, Menu, Pill, SegmentedControl, Switch, Tag } from '@deepseek-ai/dsh-client-ui-primitives';
import { MAX_GUIDANCE_LENGTH, type FollowUpMode, type FollowUpSettings, type FollowUpSuggestion } from '../core/types.js';
import { useUiLocale, type LocaleRuntime, type Translator } from './locale.js';
import { rpc, type RpcContext } from './rpc.js';
import { useFollowUpsStore, type FollowUpsStore } from './store.js';
import { displaySuggestions } from './turn.js';

interface SettingsProps {
  ctx: RpcContext & { locale?: LocaleRuntime };
  t: Translator;
  store: FollowUpsStore;
}

function Row({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return <div className="dfu-setting-row">
    <div>
      <div>{title}</div>
      <div className="dfu-description">{description}</div>
    </div>
    <div className="dfu-setting-controls">{children}</div>
  </div>;
}

function Choice<Value extends string>({
  title, value, values, onChange, disabled, label,
}: {
  title: string;
  value: Value;
  values: readonly Value[];
  onChange(value: Value): void;
  disabled: boolean;
  label?(value: Value): string;
}) {
  return <SegmentedControl id={useId()} label={title} value={value} disabled={disabled} onChange={onChange}
    options={values.map((option) => ({ value: option, label: label?.(option) ?? option }))} />;
}

const MODES = ['llm', 'heuristic', 'off'] as const;
const COUNTS = ['3', '4', '5'] as const;
const SCOPES = ['latest-only', 'all-turns'] as const;
const CLICKS = ['replace', 'append'] as const;
const LANGUAGES = ['auto', 'ui'] as const;
const OVERRIDES = ['customProvider', 'customModel', 'customGuidance'] as const;
type Overrides = Pick<FollowUpSettings, (typeof OVERRIDES)[number]>;

function ModeMenu({ mode, saving, t, change }: { mode: FollowUpMode; saving: boolean; t: Translator; change(mode: FollowUpMode): void }) {
  const [open, setOpen] = useState(false);
  return <Menu open={open && !saving} selectedId={mode} onClose={() => setOpen(false)} align="end" portal minWidthFromAnchor
    items={MODES.map((id) => ({ id, label: <div className="dfu-mode-option">
      {t(`settings.mode.${id}.label`)}
      <span className="dfu-description">{t(`settings.mode.${id}.description`)}</span>
    </div> }))}
    onSelect={(id) => {
      setOpen(false);
      const next = MODES.find((option) => option === id);
      if (next) change(next);
    }}
    anchor={<Button type="button" variant="outline" disabled={saving} onClick={() => setOpen(!open)}
      aria-label={`${t('settings.mode.title')} – ${t(`settings.mode.${mode}.label`)}`}
      aria-haspopup="menu" aria-expanded={open && !saving}>
      <span>{t(`settings.mode.${mode}.label`)}</span><IconChevronDownOutlineRegular size={14} aria-hidden />
    </Button>} />;
}

function OverridesForm({ settings, t, saving, save }: {
  settings: FollowUpSettings; t: Translator; saving: boolean; save(patch: Overrides): Promise<void>;
}) {
  const [edits, setEdits] = useState<Partial<Overrides>>({});
  const fields = { ...settings, ...edits };
  const changed = OVERRIDES.some((key) => fields[key] !== settings[key]);
  return <form className="dfu-settings-section" onSubmit={(event) => {
    event.preventDefault();
    if (!changed || saving) return;
    const { customProvider, customModel, customGuidance } = fields;
    void save({ customProvider, customModel, customGuidance }).then(() => setEdits({}), () => undefined);
  }}>
    <h3>{t('settings.overrides.title')}</h3>
    <div className="dfu-description">{t('settings.overrides.description')}</div>
    {OVERRIDES.map((key) => (
      <label className="dfu-field" key={key}>
        <span>{t(`settings.overrides.${key}.title`)}</span>
        <Input type="text" className="dfu-input" value={fields[key]} disabled={saving}
          maxLength={key === 'customGuidance' ? MAX_GUIDANCE_LENGTH : undefined}
          placeholder={t(`settings.overrides.${key}.placeholder`)}
          onChange={(event) => setEdits({ ...edits, [key]: event.currentTarget.value })} />
      </label>
    ))}
    <Button type="submit" variant="outline" size="sm" disabled={!changed || saving}>{t('settings.overrides.save')}</Button>
  </form>;
}

function Preview({ ctx, t, settings, uiLocale }: Pick<SettingsProps, 'ctx' | 't'> & { settings: FollowUpSettings; uiLocale: string }) {
  const [reply, setReply] = useState('');
  const [draft, setDraft] = useState('');
  const [suggestions, setSuggestions] = useState<readonly FollowUpSuggestion[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(false);
  const [controller, setController] = useState<AbortController>();
  useEffect(() => () => controller?.abort(), [controller]);

  async function generate() {
    if (!reply.trim() || running) return;
    const request = new AbortController();
    setController(request);
    setRunning(true);
    setError(false);
    setDraft('');
    try {
      const mode = settings.mode === 'off' || !settings.enabled ? 'heuristic' : settings.mode;
      const result = await rpc(ctx, 'preview', { assistantText: reply, uiLocale, mode }, request.signal);
      if (!request.signal.aborted) {
        const items = displaySuggestions(result.record?.suggestions, settings.count);
        setSuggestions(items);
        setError(!items.length);
      }
    } catch {
      if (!request.signal.aborted) {
        setSuggestions([]);
        setError(true);
      }
    } finally {
      if (!request.signal.aborted) setRunning(false);
    }
  }

  return <section className="dfu-settings-section">
    <h3>{t('settings.preview.title')}</h3>
    <div className="dfu-description">{t('settings.preview.description')}</div>
    <label className="dfu-field">
      <span>{t('settings.preview.reply')}</span>
      <textarea rows={4} maxLength={6000} value={reply} disabled={running}
        placeholder={t('settings.preview.placeholder')} onChange={(event) => setReply(event.currentTarget.value)} />
    </label>
    <Button type="button" size="sm" variant="primary" disabled={!reply.trim() || running} onClick={() => void generate()}
      icon={<IconRefreshOutlineRegular size={14} aria-hidden />}>
      {t(running ? 'settings.preview.loading' : 'settings.preview.generate')}
    </Button>
    <div className="dfu-preview-chips" aria-busy={running}>
      {!running && suggestions.map(({ id, text }) => (
        <Pill type="button" key={id} className="dfu-preview-chip" active={draft === text}
          aria-pressed={draft === text} onClick={() => setDraft(text)}>{text}</Pill>
      ))}
    </div>
    {suggestions.length > 0 && !running && <label className="dfu-field">
      <span>{t('settings.preview.draft')}</span>
      <Input type="text" className="dfu-input" value={draft} onChange={(event) => setDraft(event.currentTarget.value)} />
    </label>}
    {error && <div className="dfu-settings-error" role="alert">{t('settings.preview.error')}</div>}
  </section>;
}

export function FollowUpsSettingsSection({ ctx, t, store }: SettingsProps) {
  const uiLocale = useUiLocale(ctx.locale);
  const { settings, cacheRevision } = useFollowUpsStore(store);
  const [status, setStatus] = useState<{ cacheEntries: number; cacheLimit: number }>();
  const [saving, setSaving] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [feedback, setFeedback] = useState<{ key: string; error?: boolean }>();

  async function load() {
    setFeedback(undefined);
    try { await store.loadSettings(); }
    catch { setFeedback({ key: 'settings.loadError', error: true }); }
  }

  useEffect(() => { void load(); }, [store]);
  useEffect(() => {
    const controller = new AbortController();
    const update = () => {
      void rpc(ctx, 'status', {}, controller.signal).then((next) => {
        if (!controller.signal.aborted) setStatus(next);
      }, () => undefined);
    };
    update();
    const timer = setInterval(update, 5000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [ctx, cacheRevision]);

  async function save(patch: Partial<FollowUpSettings>) {
    setSaving(true);
    setFeedback(undefined);
    try {
      await store.updateSettings(patch);
      setFeedback({ key: 'settings.saved' });
    } catch (error) {
      setFeedback({ key: 'settings.saveError', error: true });
      throw error;
    } finally {
      setSaving(false);
    }
  }

  const change = (patch: Partial<FollowUpSettings>) => { void save(patch).catch(() => undefined); };

  async function clear() {
    setClearing(true);
    setFeedback(undefined);
    try {
      await rpc(ctx, 'clearCache', {});
      store.cacheChanged();
      setFeedback({ key: 'settings.cache.cleared' });
    } catch {
      setFeedback({ key: 'settings.cache.error', error: true });
    } finally {
      setClearing(false);
    }
  }

  return <div className="dfu-settings">
    <div className="dfu-description">{t('settings.description')}</div>
    {feedback && <div className={feedback.error ? 'dfu-settings-error' : 'dfu-description'} role={feedback.error ? 'alert' : 'status'}>
      {t(feedback.key)}
    </div>}
    {!settings ? <div className="dfu-settings-section">
      {feedback ? <Button type="button" variant="outline" size="sm" onClick={() => void load()}>{t('settings.retry')}</Button>
        : <div className="dfu-description" role="status">{t('settings.loading')}</div>}
    </div> : <>
      <Row title={t('settings.enabled.title')} description={t('settings.enabled.description')}>
        <Switch checked={settings.enabled && settings.mode !== 'off'} disabled={saving} label={t('settings.enabled.title')}
          onChange={(enabled) => change(enabled && settings.mode === 'off' ? { enabled, mode: 'llm' } : { enabled })} />
      </Row>
      <Row title={t('settings.mode.title')} description={t('settings.mode.description')}>
        <ModeMenu mode={settings.mode} saving={saving} t={t} change={(mode) => change({ mode, enabled: mode !== 'off' })} />
      </Row>
      <Row title={t('settings.count.title')} description={t('settings.count.description')}>
        <Choice title={t('settings.count.title')} values={COUNTS} value={String(settings.count) as (typeof COUNTS)[number]}
          disabled={saving} onChange={(count) => change({ count: Number(count) })} />
      </Row>
      <Row title={t('settings.scope.title')} description={t('settings.scope.description')}>
        <Choice title={t('settings.scope.title')} values={SCOPES} value={settings.displayScope}
          disabled={saving} label={(value) => t(`settings.scope.${value}`)} onChange={(displayScope) => change({ displayScope })} />
      </Row>
      <Row title={t('settings.click.title')} description={t('settings.click.description')}>
        <Choice title={t('settings.click.title')} values={CLICKS} value={settings.clickBehavior}
          disabled={saving} label={(value) => t(`settings.click.${value}`)} onChange={(clickBehavior) => change({ clickBehavior })} />
      </Row>
      <Row title={t('settings.language.title')} description={t('settings.language.description')}>
        <Choice title={t('settings.language.title')} values={LANGUAGES} value={settings.languageMode}
          disabled={saving} label={(value) => t(`settings.language.${value}`)} onChange={(languageMode) => change({ languageMode })} />
      </Row>
      <OverridesForm settings={settings} t={t} saving={saving} save={save} />
      <Row title={t('settings.cache.title')} description={t('settings.cache.description')}>
        {status && <Tag tone="quiet">{t('settings.cache.count', { count: status.cacheEntries, limit: status.cacheLimit })}</Tag>}
        <Button type="button" size="sm" variant="outline" disabled={clearing || saving} onClick={() => void clear()}>
          {t(clearing ? 'settings.cache.clearing' : 'settings.cache.clear')}
        </Button>
      </Row>
      <Preview ctx={ctx} t={t} settings={settings} uiLocale={uiLocale} />
    </>}
  </div>;
}
