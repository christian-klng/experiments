<script lang="ts">
	import { untrack } from 'svelte';
	import DOMPurify from 'dompurify';
	import { marked } from 'marked';
	import { errorText, messages } from '#lib/i18n.ts';

	let { data } = $props();
	const t = $derived(messages[data.lang]);

	let modelId = $state(untrack(() => data.models[0]?.key ?? ''));
	let prompt = $state('');
	let reasoning = $state('');
	let answer = $state('');
	let loading = $state(false);
	let asked = $state(false);
	let problem = $state<{ code?: string; detail?: string } | null>(null);
	let controller: AbortController | null = null;

	const html = $derived(
		answer ? DOMPurify.sanitize(marked.parse(answer, { async: false, breaks: true }) as string, {
					FORBID_TAGS: ['img', 'picture', 'video', 'audio', 'iframe', 'style', 'form']
				}) : ''
	);
	const canSend = $derived(data.active && !!modelId && prompt.trim().length > 0);

	async function send(e?: SubmitEvent) {
		e?.preventDefault();
		if (!canSend || loading) return;
		reasoning = '';
		answer = '';
		problem = null;
		loading = true;
		asked = true;
		controller = new AbortController();
		try {
			const res = await fetch('/api/chat', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ model: modelId, prompt }),
				signal: controller.signal
			});
			if (!res.ok || !res.body) {
				const j = await res.json().catch(() => ({}));
				problem = { code: j.error, detail: j.detail };
				return;
			}
			const reader = res.body.getReader();
			const decoder = new TextDecoder();
			let buffer = '';
			for (;;) {
				const { done, value } = await reader.read();
				if (done) break;
				buffer += decoder.decode(value, { stream: true });
				const lines = buffer.split('\n');
				buffer = lines.pop() ?? '';
				for (const line of lines) {
					if (!line.trim()) continue;
					const msg = JSON.parse(line) as { type: string; text: string };
					if (msg.type === 'reasoning') reasoning += msg.text;
					else if (msg.type === 'content') answer += msg.text;
					else if (msg.type === 'reclassify') {
						// fehlendes <think>: alles Bisherige war Gedankengang
						reasoning += answer;
						answer = '';
					} else if (msg.type === 'error') problem = { code: 'upstream', detail: msg.text };
				}
			}
		} catch (err) {
			if (!controller?.signal.aborted) problem = { code: 'generic' };
		} finally {
			loading = false;
			controller = null;
		}
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send();
	}
</script>

<section class="card stack">
	<div>
		<h1>{t.chatTitle}</h1>
		<p class="lead">{t.chatIntro}</p>
	</div>

	{#if !data.models.length}
		<p class="notice">{t.noChatModels}</p>
	{:else}
		<form onsubmit={send}>
			<fieldset class="stack" disabled={!data.active}>
				<label class="field">
					<span class="label">{t.model}</span>
					<select class="select" bind:value={modelId}>
						{#each data.models as m (m.key)}
							<option value={m.key}>{m.name} · {t.providerNames[m.provider]}</option>
						{/each}
					</select>
				</label>
				<textarea
					class="textarea"
					bind:value={prompt}
					placeholder={t.chatPlaceholder}
					maxlength="8000"
					rows="4"
					{onkeydown}
				></textarea>
				<div class="row">
					{#if loading}
						<button type="button" class="btn" onclick={() => controller?.abort()}>{t.stop}</button>
						<span class="spinner" aria-hidden="true"></span>
					{:else}
						<button type="submit" class="btn btn-primary" disabled={!canSend}>{t.send}</button>
					{/if}
				</div>
			</fieldset>
		</form>
	{/if}

	{#if problem}
		<p class="notice error" role="alert">{errorText(t, problem.code, problem.detail)}</p>
	{/if}

	{#if asked}
		<div class="stack" aria-live="polite">
			{#if reasoning}
				<details class="reasoning" open={loading && !answer}>
					<summary>{loading && !answer ? t.reasoningRunning : t.reasoning}</summary>
					<p>{reasoning}</p>
				</details>
			{/if}
			{#if answer}
				<div class="answer">
					<h2>{t.answer}</h2>
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- mit DOMPurify bereinigt -->
					<div class="prose">{@html html}</div>
				</div>
			{:else if loading && !reasoning}
				<p class="muted">{t.waiting}</p>
			{/if}
		</div>
	{/if}
</section>

<style>
	.reasoning {
		border-radius: var(--radius);
		background: var(--muted);
		padding: 0.6rem 0.9rem;
	}
	.reasoning summary {
		cursor: pointer;
		font-size: 0.85rem;
		font-weight: 500;
		color: var(--muted-foreground);
	}
	.reasoning p {
		margin-top: 0.5rem;
		font-size: 0.875rem;
		color: var(--muted-foreground);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
	.answer h2 {
		font-size: 0.85rem;
		font-weight: 500;
		color: var(--muted-foreground);
		letter-spacing: 0;
		margin-bottom: 0.3rem;
	}
	.prose {
		overflow-wrap: anywhere;
	}
	.prose :global(:first-child) {
		margin-top: 0;
	}
	.prose :global(p),
	.prose :global(ul),
	.prose :global(ol),
	.prose :global(pre),
	.prose :global(table),
	.prose :global(blockquote) {
		margin: 0.7rem 0;
	}
	.prose :global(h1),
	.prose :global(h2),
	.prose :global(h3),
	.prose :global(h4) {
		font-size: 1.05rem;
		margin: 1.1rem 0 0.4rem;
	}
	.prose :global(pre) {
		padding: 0.75rem;
		border-radius: var(--radius);
		background: var(--secondary);
		overflow-x: auto;
	}
	.prose :global(code) {
		font-family: var(--font-mono);
		font-size: 0.85em;
	}
	.prose :global(blockquote) {
		padding-left: 0.8rem;
		border-left: 3px solid var(--border);
		color: var(--muted-foreground);
	}
	.prose :global(table) {
		border-collapse: collapse;
		display: block;
		overflow-x: auto;
	}
	.prose :global(th),
	.prose :global(td) {
		border: 1px solid var(--border);
		padding: 0.3rem 0.6rem;
		text-align: left;
	}
	.prose :global(a) {
		color: var(--primary);
	}
</style>
