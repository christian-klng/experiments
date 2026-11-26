<script lang="ts">
	import { untrack } from 'svelte';
	import { errorText, messages } from '#lib/i18n.ts';
	import type { Field } from '#lib/server/replicate.ts';

	let { data } = $props();
	const t = $derived(messages[data.lang]);

	type Problem = { code?: string; detail?: string; text?: 'failed' | 'timeout' } | null;

	let modelId = $state(untrack(() => data.models[0]?.id ?? ''));
	let fields = $state<Field[]>([]);
	let values = $state<Record<string, string | number | boolean>>({});
	let schemaLoading = $state(false);
	let schemaProblem = $state<Problem>(null);
	let running = $state(false);
	let images = $state<string[]>([]);
	let problem = $state<Problem>(null);
	let run = 0;
	let resultEl = $state<HTMLElement>();

	const description = $derived(data.models.find((m) => m.id === modelId)?.description ?? '');
	const problemText = $derived(
		!problem
			? ''
			: problem.text === 'timeout'
				? t.imageTimeout
				: problem.text === 'failed'
					? `${t.imageFailed}${problem.detail ? ` (${problem.detail})` : ''}`
					: errorText(t, problem.code, problem.detail)
	);

	$effect(() => {
		if (modelId) loadSchema(modelId);
	});

	async function loadSchema(id: string) {
		schemaLoading = true;
		schemaProblem = null;
		fields = [];
		try {
			const res = await fetch(`/api/image/schema?model=${encodeURIComponent(id)}`);
			const j = await res.json().catch(() => ({}));
			if (id !== modelId) return;
			if (!res.ok) {
				schemaProblem = { code: j.error, detail: j.detail };
				return;
			}
			const next: Record<string, string | number | boolean> = {};
			for (const f of j.fields as Field[]) next[f.name] = f.default ?? (f.type === 'boolean' ? false : '');
			values = next;
			fields = j.fields;
		} catch {
			if (id === modelId) schemaProblem = { code: 'generic' };
		} finally {
			if (id === modelId) schemaLoading = false;
		}
	}

	const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		if (!data.active || running) return;
		const mine = ++run;
		running = true;
		problem = null;
		images = [];
		// Auf schmalen Bildschirmen liegt das Ergebnis unter dem Formular: dorthin rollen, damit der Fortschritt sichtbar ist.
		resultEl?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
		try {
			const res = await fetch('/api/image/predictions', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ model: modelId, input: values })
			});
			const started = await res.json().catch(() => ({}));
			if (!res.ok) {
				problem = { code: started.error, detail: started.detail };
				return;
			}
			const deadline = Date.now() + 5 * 60 * 1000;
			while (mine === run && Date.now() < deadline) {
				await sleep(1500);
				const poll = await fetch(`/api/image/predictions/${started.id}`);
				const p = await poll.json().catch(() => ({}));
				if (!poll.ok) {
					problem = { code: p.error, detail: p.detail };
					return;
				}
				if (p.status === 'succeeded') {
					images = p.images;
					if (!images.length) problem = { text: 'failed' };
					return;
				}
				if (p.status === 'failed' || p.status === 'canceled') {
					problem = { text: 'failed', detail: p.error ?? undefined };
					return;
				}
			}
			if (mine === run) problem = { text: 'timeout' };
		} catch {
			problem = { code: 'generic' };
		} finally {
			if (mine === run) running = false;
		}
	}
</script>

<section class="card stack">
	<div>
		<h1>{t.imageTitle}</h1>
		<p class="lead">{t.imageIntro}</p>
	</div>

	{#if !data.models.length}
		<p class="notice">{t.noImageModels}</p>
	{:else}
		<div class="layout">
			<form onsubmit={submit}>
				<fieldset class="stack" disabled={!data.active}>
					<label class="field">
						<span class="label">{t.model}</span>
						<select class="select" bind:value={modelId} disabled={running}>
							{#each data.models as m (m.id)}
								<option value={m.id}>{m.id}</option>
							{/each}
						</select>
						{#if description}<span class="hint">{description}</span>{/if}
					</label>

					{#if schemaLoading}
						<p class="row muted"><span class="spinner" aria-hidden="true"></span>{t.loadingOptions}</p>
					{:else if schemaProblem}
						<p class="notice error" role="alert">{errorText(t, schemaProblem.code, schemaProblem.detail)}</p>
					{:else}
						<div class="fields">
							{#each fields as f (f.name)}
								{#if f.type === 'boolean'}
									<label class="field check">
										<span class="row">
											<input type="checkbox" bind:checked={values[f.name] as boolean} />
											<span class="label">{f.title}</span>
										</span>
										{#if f.description}<span class="hint">{f.description}</span>{/if}
									</label>
								{:else}
									<label class="field" class:wide={f.type === 'textarea'}>
										<span class="label">
											{f.title}
											{#if f.required}<span class="req">· {t.required}</span>{/if}
											{#if (f.type === 'integer' || f.type === 'number') && f.min !== undefined && f.max !== undefined}
												<output>{values[f.name]}</output>
											{/if}
										</span>
										{#if f.type === 'textarea'}
											<textarea class="textarea" bind:value={values[f.name]} required={f.required} maxlength="4000" rows="4"
											></textarea>
										{:else if f.type === 'select'}
											<select class="select" bind:value={values[f.name]} required={f.required}>
												{#if f.default === undefined}<option value="">{t.defaultOption}</option>{/if}
												{#each f.options ?? [] as o (o)}
													<option value={o}>{o}</option>
												{/each}
											</select>
										{:else if f.type === 'text'}
											<input class="input" type="text" bind:value={values[f.name]} required={f.required} maxlength="4000" />
										{:else if f.min !== undefined && f.max !== undefined}
											<input
												type="range"
												min={f.min}
												max={f.max}
												step={f.type === 'integer' ? 1 : (f.max - f.min) / 100}
												bind:value={values[f.name]}
											/>
										{:else}
											<input
												class="input"
												type="number"
												min={f.min}
												max={f.max}
												step={f.type === 'integer' ? 1 : 'any'}
												bind:value={values[f.name]}
												required={f.required}
											/>
										{/if}
										{#if f.description}<span class="hint">{f.description}</span>{/if}
									</label>
								{/if}
							{/each}
						</div>
						<div class="row">
							<button class="btn btn-primary" type="submit" disabled={running || !fields.length}>
								{#if running}<span class="spinner on-primary" aria-hidden="true"></span>{t.generating}{:else}{t.generate}{/if}
							</button>
						</div>
					{/if}
				</fieldset>
			</form>

			<div class="result" aria-live="polite" bind:this={resultEl}>
				{#if running}
					<div class="frame"><span class="spinner big" aria-hidden="true"></span><span class="muted">{t.generating}</span></div>
				{:else if images.length}
					{#each images as src (src)}
						<figure>
							<img {src} alt={t.imageAlt} />
							<figcaption class="row">
								<a class="btn btn-sm" href={src} target="_blank" rel="noopener">{t.openInTab}</a>
								<a class="btn btn-sm" href={`/api/image/download?url=${encodeURIComponent(src)}`} download>{t.download}</a>
							</figcaption>
						</figure>
					{/each}
				{:else}
					<div class="frame"><span class="muted">{t.imagePlaceholder}</span></div>
				{/if}
				{#if problemText}<p class="notice error" role="alert">{problemText}</p>{/if}
			</div>
		</div>
	{/if}
</section>

<style>
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 1.5rem;
		align-items: start;
	}
	@media (max-width: 800px) {
		.layout {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	.fields {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.9rem 1rem;
	}
	.fields .wide,
	.fields .check {
		grid-column: 1 / -1;
	}
	@media (max-width: 480px) {
		.fields {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	.label {
		display: flex;
		align-items: baseline;
		gap: 0.4rem;
	}
	.label output {
		margin-left: auto;
		font-variant-numeric: tabular-nums;
		color: var(--muted-foreground);
		font-weight: 400;
	}
	.req {
		font-weight: 400;
		color: var(--muted-foreground);
	}
	.hint {
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.spinner.big {
		width: 2rem;
		height: 2rem;
		border-width: 3px;
	}
	.spinner.on-primary {
		border-color: color-mix(in oklab, var(--primary-foreground) 35%, transparent);
		border-top-color: var(--primary-foreground);
	}
	.result {
		scroll-margin: 5rem;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		position: sticky;
		top: 4.5rem;
	}
	.frame {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.6rem;
		aspect-ratio: 1;
		border-radius: 0.7rem;
		background: var(--muted);
		text-align: center;
		padding: 1rem;
	}
	figure {
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	img {
		display: block;
		width: 100%;
		height: auto;
		border-radius: 0.7rem;
		box-shadow: 0 0 0 1px var(--border);
	}
</style>
