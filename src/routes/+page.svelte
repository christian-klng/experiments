<script lang="ts">
	import { onMount } from 'svelte';
	import { messages } from '#lib/i18n.ts';
	import {
		MAX_N,
		NgramError,
		buildModel,
		generate,
		isEnd,
		isPunct,
		joinTokens,
		readFile,
		tokenize,
		type Model
	} from '#lib/ngram.ts';

	let { data } = $props();
	const t = $derived(messages[data.lang]);
	const fmt = $derived(new Intl.NumberFormat(t.locale));

	const STORE = 'experimente:ngram';
	const MAX_WORDS = 40;

	type Turn = {
		id: number;
		n: number;
		promptText: string;
		glue: string;
		genText: string;
		kind: 'freq' | 'starts' | 'after' | null;
		context: string;
		cands: { word: string; pct: number }[];
		more: number;
		backoffs: number;
	};
	type Problem = { code: string } | { tooShort: { name: string; words: number } } | null;

	let model = $state.raw<Model | null>(null);
	let fileName = $state('');
	let busy = $state(false);
	let dragover = $state(false);
	let problem = $state<Problem>(null);
	let n = $state(3);
	let prompt = $state('');
	let turns = $state<Turn[]>([]);
	let nextId = 0;
	let promptInput = $state<HTMLInputElement>();

	const problemText = $derived(
		!problem
			? ''
			: 'tooShort' in problem
				? t.tooShort(problem.tooShort.name, problem.tooShort.words)
				: (t.fileErrors[problem.code] ?? t.unreadable)
	);
	const nHint = $derived(n === 1 ? t.n1 : n === 2 ? t.n2 : t.nk(n - 1));

	function useText(name: string, text: string, focus = true) {
		busy = true;
		problem = null;
		// Kurz warten, damit der Hinweis erscheint, bevor die Rechnung den Browser blockiert.
		setTimeout(() => {
			const m = buildModel(text);
			busy = false;
			if (m.words < 20) {
				problem = { tooShort: { name, words: m.words } };
				return;
			}
			model = m;
			fileName = name;
			turns = [];
			try {
				sessionStorage.setItem(STORE, JSON.stringify({ name, text }));
			} catch {
				/* zu groß oder gesperrt */
			}
			if (focus) setTimeout(() => promptInput?.focus({ preventScroll: true }));
		}, 30);
	}

	async function handleFile(file: File | undefined) {
		if (!file || !data.active) return;
		try {
			useText(file.name, await readFile(file));
		} catch (e) {
			problem = { code: e instanceof NgramError ? e.code : 'unreadable' };
		}
	}

	function reset() {
		try {
			sessionStorage.removeItem(STORE);
		} catch {
			/* egal */
		}
		model = null;
		turns = [];
		problem = null;
	}

	function submit(e: SubmitEvent) {
		e.preventDefault();
		if (!model || !data.active) return;
		const r = generate(model, prompt, n, MAX_WORDS);
		const startsSentence = !r.prompt.length || isEnd(r.prompt[r.prompt.length - 1]);
		const promptText = joinTokens(tokenize(prompt), null, false);
		const genText = joinTokens(r.out, model, startsSentence);
		const glue = r.out.length && isPunct(r.out[0]) ? '' : promptText && genText ? ' ' : '';
		const turn: Turn = {
			id: nextId++,
			n,
			promptText,
			glue,
			genText,
			kind: null,
			context: '',
			cands: [],
			more: 0,
			backoffs: r.backoffs
		};
		if (r.first) {
			const f = r.first;
			const total = [...f.dist.values()].reduce((a, b) => a + b, 0);
			const top = [...f.dist.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
			turn.kind = f.k === 0 ? 'freq' : !r.prompt.length ? 'starts' : 'after';
			turn.context = joinTokens(f.context, model, false);
			turn.cands = top.map(([w, c]) => ({
				word: model!.surface.get(w) || w,
				pct: Math.round((c / total) * 100)
			}));
			turn.more = f.dist.size - top.length;
		}
		turns = [turn, ...turns].slice(0, 30);
	}

	onMount(() => {
		try {
			const saved = JSON.parse(sessionStorage.getItem(STORE) || 'null');
			if (saved?.text) useText(saved.name, saved.text, false);
		} catch {
			/* nichts gespeichert */
		}
	});
</script>

<section class="card stack">
	<div>
		<h1>{t.ngramTitle}</h1>
		<p class="lead">{t.ngramIntro}</p>
	</div>

	<fieldset class="stack" disabled={!data.active}>
		{#if !model}
			<label
				class="drop"
				class:dragover
				class:busy
				ondragover={(e) => {
					e.preventDefault();
					dragover = true;
				}}
				ondragleave={() => (dragover = false)}
				ondrop={(e) => {
					e.preventDefault();
					dragover = false;
					handleFile(e.dataTransfer?.files[0]);
				}}
			>
				<input
					type="file"
					accept=".txt,.md,.markdown,.doc,.docx,text/plain,text/markdown"
					onchange={(e) => {
						handleFile(e.currentTarget.files?.[0]);
						e.currentTarget.value = '';
					}}
				/>
				<span class="drop-title">{busy ? t.busy : t.dropTitle}</span>
				<span class="drop-hint" class:problem={!!problem}>{problemText || t.dropHint}</span>
				<span class="small muted">{t.ngramPrivacy}</span>
			</label>
		{:else}
			<div class="row status">
				<span class="muted small">{t.status(fileName, fmt.format(model.words), fmt.format(model.vocab))}</span>
				<button type="button" class="btn btn-sm" onclick={reset}>{t.change}</button>
			</div>

			<form class="ask" onsubmit={submit}>
				<input
					class="input"
					type="text"
					bind:value={prompt}
					bind:this={promptInput}
					placeholder={t.placeholder}
					autocomplete="off"
					spellcheck="false"
				/>
				<label class="n">
					<span class="n-value">n = {n}</span>
					<input type="range" min="1" max={MAX_N} step="1" bind:value={n} />
					<span class="n-hint">{nHint}</span>
				</label>
				<button class="btn btn-primary" type="submit">{t.send}</button>
			</form>

			{#if !turns.length}
				<p class="placeholder">{t.answerPlaceholder}</p>
			{:else}
				<ol class="turns">
					{#each turns as turn (turn.id)}
						<li>
							<span class="chip n-chip">n = {turn.n}</span>
							<p class="answer">
								<span class="muted">{turn.promptText}</span>{turn.glue}<strong>{turn.genText || t.none}</strong>
							</p>
							{#if turn.kind}
								<div class="why">
									<span>
										{turn.kind === 'freq' ? t.firstFreq : turn.kind === 'starts' ? t.starts : t.after(turn.context)}
									</span>
									{#each turn.cands as c (c.word)}
										<span class="chip"><b>{c.word}</b> {c.pct} %</span>
									{/each}
									{#if turn.more > 0}<span>{t.more(fmt.format(turn.more))}</span>{/if}
								</div>
							{/if}
							{#if turn.backoffs}<p class="note">{t.backoff(turn.backoffs)}</p>{/if}
						</li>
					{/each}
				</ol>
				<div><button type="button" class="btn btn-sm btn-ghost" onclick={() => (turns = [])}>{t.clear}</button></div>
			{/if}
		{/if}
	</fieldset>
</section>

<style>
	.drop {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		min-height: 16rem;
		padding: 2rem 1rem;
		border: 2px dashed var(--border);
		border-radius: 0.7rem;
		background: var(--muted);
		text-align: center;
		cursor: pointer;
		transition: border-color 0.15s;
	}
	.drop:hover,
	.drop.dragover,
	.drop:focus-within {
		border-color: var(--primary);
	}
	.drop.busy {
		cursor: progress;
	}
	fieldset:disabled .drop {
		cursor: not-allowed;
	}
	.drop input {
		position: absolute;
		width: 1px;
		height: 1px;
		opacity: 0;
		pointer-events: none;
	}
	.drop-title {
		font-size: 1.2rem;
		font-weight: 600;
		letter-spacing: -0.01em;
	}
	.drop-hint {
		color: var(--muted-foreground);
		max-width: 48ch;
	}
	.drop-hint.problem {
		color: var(--destructive);
		font-weight: 500;
	}
	.status {
		justify-content: space-between;
	}
	.ask {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto auto;
		gap: 0.75rem 1rem;
		align-items: center;
	}
	.n {
		display: grid;
		grid-template-columns: auto 9rem;
		column-gap: 0.6rem;
		align-items: center;
	}
	.n-value {
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.n input {
		width: 9rem;
	}
	.n-hint {
		grid-column: 1 / -1;
		font-size: 0.75rem;
		color: var(--muted-foreground);
	}
	@media (max-width: 640px) {
		.ask {
			grid-template-columns: minmax(0, 1fr) auto;
		}
		.ask .input {
			grid-column: 1 / -1;
		}
	}
	.placeholder {
		padding: 1.5rem 1rem;
		border-radius: var(--radius);
		background: var(--muted);
		color: var(--muted-foreground);
		font-style: italic;
	}
	.turns {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}
	.turns li {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.5rem;
		padding: 0.9rem 1rem;
		border-radius: var(--radius);
		background: var(--muted);
	}
	.turns li:first-child {
		box-shadow: 0 0 0 1px color-mix(in oklab, var(--primary) 40%, transparent);
	}
	.n-chip {
		font-variant-numeric: tabular-nums;
		font-weight: 600;
	}
	.answer {
		font-size: 1.15rem;
		line-height: 1.45;
	}
	.answer strong {
		font-weight: 600;
	}
	.why {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.35rem 0.45rem;
		font-size: 0.82rem;
		color: var(--muted-foreground);
	}
	.why .chip {
		color: var(--foreground);
	}
	.note {
		font-size: 0.82rem;
		font-style: italic;
		color: var(--muted-foreground);
	}
</style>
