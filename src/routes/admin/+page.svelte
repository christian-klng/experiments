<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { errorText, messages } from '#lib/i18n.ts';

	let { data, form } = $props();
	const t = $derived(messages[data.lang]);

	// Formulare nach dem Speichern nicht zurücksetzen (außer den Schlüsselfeldern)
	const keep: SubmitFunction = () => {
		return async ({ update }) => update({ reset: false });
	};

	let query = $state('');
	let onlySelected = $state(false);
	let selected = $state<string[]>([]);
	// Auswahl folgt dem gespeicherten Stand, auch direkt nach der Anmeldung
	$effect(() => {
		selected = data.authed ? data.chatModels.map((m) => `${m.provider}:${m.id}`) : [];
	});

	const providers = $derived([
		{ id: 'scaleway' as const, label: t.keyScaleway },
		{ id: 'openrouter' as const, label: t.keyOpenrouter },
		{ id: 'replicate' as const, label: t.keyReplicate }
	]);

	function visible(m: { key: string; id: string; name: string }) {
		if (onlySelected && !selected.includes(m.key)) return false;
		const q = query.trim().toLowerCase();
		return !q || m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q);
	}

	function resultText() {
		if (!form) return '';
		const { code, detail } = form;
		switch (code) {
			case 'saved':
				return t.saved;
			case 'testOk':
				return `${t.testOk}: ${detail}`;
			case 'testFailed':
				return `${t.testFailed}${detail ? ` (${detail})` : ''}`;
			case 'modelUnsupported':
				return t.modelUnsupported(detail ?? '');
			case 'loginFailed':
			case 'loginThrottled':
			case 'unauthorized':
			case 'badModelId':
			case 'needsKeyFirst':
			case 'modelNoFields':
			case 'catalogError':
			case 'noCatalog':
				return t[code];
			default:
				return errorText(t, code, detail);
		}
	}
</script>

{#snippet result(section: string)}
	{#if form && form.section === section}
		<p class="notice" class:ok={form.ok} class:error={!form.ok} role="status">{resultText()}</p>
	{/if}
{/snippet}

<svelte:head><title>{t.adminTitle} · {t.appName}</title></svelte:head>

{#if !data.authed}
	<section class="card stack login">
		<h1>{t.adminTitle}</h1>
		{#if !data.configured}
			<p class="notice error">{t.adminNotConfigured}</p>
		{:else}
			<form method="POST" action="?/login" use:enhance class="stack">
				<label class="field">
					<span class="label">{t.password}</span>
					<input class="input" type="password" name="password" autocomplete="current-password" required />
				</label>
				{@render result('login')}
				<div><button class="btn btn-primary" type="submit">{t.login}</button></div>
			</form>
		{/if}
	</section>
{:else}
	<div class="row head">
		<h1>{t.adminTitle}</h1>
		<form method="POST" action="?/logout" use:enhance>
			<button class="btn btn-sm" type="submit">{t.logout}</button>
		</form>
	</div>

	<section class="card stack">
		<h2>{t.appStatus}</h2>
		<p class="row">
			<span class="dot" class:on={data.active} aria-hidden="true"></span>
			{data.active ? t.appActive : t.appInactive}
		</p>
		<p class="muted small">{t.usageToday(data.usage.chat, data.usage.image)}</p>
		<form method="POST" action="?/setActive" use:enhance={keep}>
			<input type="hidden" name="active" value={data.active ? '0' : '1'} />
			<button class="btn" class:btn-primary={!data.active} type="submit">
				{data.active ? t.deactivate : t.activate}
			</button>
		</form>
	</section>

	<section class="card stack">
		<div>
			<h2>{t.keys}</h2>
			<p class="muted small">{t.keysHint}</p>
		</div>
		{@render result('keys')}
		{#each providers as p (p.id)}
			<div class="stack key">
				<div class="row">
					<strong>{p.label}</strong>
					<span class="chip mono">{data.keys[p.id] ? t.keyStored(data.keys[p.id]!) : t.keyMissing}</span>
				</div>
				<form method="POST" action="?/saveKey" use:enhance class="row">
					<input type="hidden" name="provider" value={p.id} />
					<input
						class="input grow"
						type="password"
						name="key"
						placeholder={t.keyPlaceholder}
						autocomplete="off"
						required
					/>
					<button class="btn btn-primary" type="submit">{t.save}</button>
				</form>
				{#if data.keys[p.id]}
					<div class="row">
						<form method="POST" action="?/testKey" use:enhance={keep}>
							<input type="hidden" name="provider" value={p.id} />
							<button class="btn btn-sm" type="submit">{t.test}</button>
						</form>
						<form method="POST" action="?/removeKey" use:enhance={keep}>
							<input type="hidden" name="provider" value={p.id} />
							<button class="btn btn-sm btn-danger" type="submit">{t.remove}</button>
						</form>
					</div>
				{/if}
				{@render result(`key:${p.id}`)}
			</div>
		{/each}
	</section>

	<section class="card stack">
		<div>
			<h2>{t.chatModels}</h2>
			<p class="muted small">{t.chatModelsHint(data.chatModels.length)}</p>
		</div>
		{#if data.catalogFailed.length}
			<p class="notice error">{t.catalogError} ({data.catalogFailed.map((p) => t.providerNames[p]).join(', ')})</p>
		{/if}
		{#if !data.catalog.length}
			<p class="muted">{t.noCatalog}</p>
		{:else}
			<form method="POST" action="?/saveChatModels" use:enhance={keep} class="stack">
				<div class="row">
					<input class="input grow" type="search" bind:value={query} placeholder={t.search} />
					<label class="row small"><input type="checkbox" bind:checked={onlySelected} />{t.onlySelected}</label>
				</div>
				<div class="catalog">
					{#each data.catalog as m (m.key)}
						<label class:hide={!visible(m)}>
							<input type="checkbox" name="model" value={m.key} bind:group={selected} />
							<span>{m.name}</span>
							{#if m.name !== m.id}<span class="muted mono">{m.id}</span>{/if}
							<span class="chip">{t.providerNames[m.provider]}</span>
						</label>
					{/each}
				</div>
				{@render result('chatModels')}
				<div class="row">
					<button class="btn btn-primary" type="submit">{t.saveSelection}</button>
					<span class="muted small">{selected.length}</span>
				</div>
			</form>
		{/if}
	</section>

	<section class="card stack">
		<div>
			<h2>{t.imageModels}</h2>
			<p class="muted small">{t.imageModelsHint}</p>
		</div>
		{#if !data.imageModels.length}
			<p class="muted">{t.noneYet}</p>
		{:else}
			<ul class="models">
				{#each data.imageModels as m (m.id)}
					<li>
						<div>
							<span class="mono">{m.id}</span>
							{#if m.description}<p class="muted small">{m.description}</p>{/if}
						</div>
						<form method="POST" action="?/removeImageModel" use:enhance={keep}>
							<input type="hidden" name="id" value={m.id} />
							<button class="btn btn-sm btn-danger" type="submit">{t.remove}</button>
						</form>
					</li>
				{/each}
			</ul>
		{/if}
		<form method="POST" action="?/addImageModel" use:enhance class="row">
			<input class="input grow mono" type="text" name="id" placeholder="black-forest-labs/flux-schnell" required />
			<button class="btn btn-primary" type="submit">{t.add}</button>
		</form>
		{@render result('imageModels')}
	</section>

	<section class="card stack">
		<div>
			<h2>{t.limits}</h2>
			<p class="muted small">{t.limitsHint}</p>
		</div>
		<form method="POST" action="?/saveLimits" use:enhance={keep} class="stack">
			<div class="limits">
				<label class="field">
					<span class="label">{t.limitChatDay}</span>
					<input class="input" type="number" min="0" name="chatDay" value={data.limits.chatDay} required />
				</label>
				<label class="field">
					<span class="label">{t.limitImageDay}</span>
					<input class="input" type="number" min="0" name="imageDay" value={data.limits.imageDay} required />
				</label>
				<label class="field">
					<span class="label">{t.limitChatIp}</span>
					<input class="input" type="number" min="0" name="chatIpHour" value={data.limits.chatIpHour} required />
				</label>
				<label class="field">
					<span class="label">{t.limitImageIp}</span>
					<input class="input" type="number" min="0" name="imageIpHour" value={data.limits.imageIpHour} required />
				</label>
				<label class="field">
					<span class="label">{t.limitMaxTokens}</span>
					<input class="input" type="number" min="100" name="maxTokens" value={data.limits.maxTokens} required />
				</label>
			</div>
			{@render result('limits')}
			<div><button class="btn btn-primary" type="submit">{t.save}</button></div>
		</form>
	</section>
{/if}

<style>
	.login {
		max-width: 24rem;
		width: 100%;
		margin: 2rem auto;
	}
	.head {
		justify-content: space-between;
	}
	.grow {
		flex: 1;
		min-width: 12rem;
		width: auto;
	}
	.dot {
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background: var(--muted-foreground);
	}
	.dot.on {
		background: var(--success);
	}
	.key {
		gap: 0.6rem;
		padding-top: 1rem;
		border-top: 1px solid var(--border);
	}
	.catalog {
		max-height: 22rem;
		overflow-y: auto;
		border: 1px solid var(--border);
		border-radius: var(--radius);
	}
	.catalog label {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.4rem 0.7rem;
		font-size: 0.875rem;
		cursor: pointer;
	}
	.catalog label:hover {
		background: var(--secondary);
	}
	.catalog label.hide {
		display: none;
	}
	.catalog .mono {
		font-size: 0.75rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.catalog .chip {
		margin-left: auto;
		font-size: 0.7rem;
	}
	.models {
		list-style: none;
		margin: 0;
		padding: 0;
		border: 1px solid var(--border);
		border-radius: var(--radius);
	}
	.models li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.6rem 0.8rem;
	}
	.models li + li {
		border-top: 1px solid var(--border);
	}
	.limits {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
		gap: 0.9rem 1rem;
	}
</style>
