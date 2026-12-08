![Completed reply, suggestions below the action bar, draft insertion, and native Settings preview](preview.svg)

## Highlights

- **Continue the conversation.** After the assistant finishes a reply, 3–5 contextual suggestions appear directly below its native action bar (p1, `MessageIconActions`).
- **Click to fill the draft.** A click inserts the prompt into the composer for you to edit and send. Shift-click appends to the existing draft.
- **Model generation with a local fallback.** Local rules fill missing suggestions and handle model errors or timeouts in Chinese, English, Japanese, German, Spanish, French, Portuguese, and Russian. A disk-backed LRU cache keeps up to 200 turns and writes zero custom session events.
- **Native Settings and slash commands.** **Settings → Follow-up Suggestions** uses `@deepseek-ai/dsh-client-ui-primitives` for mode, count, display scope, click behavior, language, and an interactive preview. Run `/followups status` to inspect settings and `/followups refresh` to regenerate suggestions for the latest completed reply.
