![Vertical follow-up suggestions below the reply action bar and click-to-draft insertion](preview.svg)

## Highlights

- **Vertical follow-up list below the action bar**: After each completed assistant reply, `dsh-followups` mounts in the native `conversation.chat.turnTail` slot right below the message action bar and renders 3 contextual follow-up prompts stacked vertically in a clean, borderless list without interfering with native copy, feedback, share, or usage buttons. Read-only / composer-less subagent panes are skipped automatically without rendering or triggering generation.
- **One-click draft insertion without auto-sending**: Clicking any suggestion fills the composer via DSH's native draft actions and moves focus to the end without submitting—so you can edit before sending. Hold `Shift` while clicking to append to an existing draft.
- **Direct active-model generation with zero fallback**: Prewarms asynchronously on `turn/end` using the active conversation model (or DSH's default model) in the conversation's own language to generate 3 unique prompts—no canned local templates or silent padding; if generation fails, the slot stays unobtrusively empty.
- **Zero Settings UI, zero slash commands, zero custom events**: Works out of the box with fixed defaults (latest reply only, 3 suggestions, 12s timeout, click replaces draft), adds no Settings page or sidebar panel, writes zero custom session events, and caches up to 200 turns in `~/.dsh/dsh-followups/cache.json`.
