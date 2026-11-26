<script lang="ts">
	import '../app.css';
	import { refreshAll } from '$app/navigation';
	import { page } from '$app/state';
	import { messages, type Lang } from '#lib/i18n.ts';

	let { data, children } = $props();
	const t = $derived(messages[data.lang]);
	const tabs = $derived([
		{ href: '/', label: t.tabNgram },
		{ href: '/chat', label: t.tabChat },
		{ href: '/bild', label: t.tabImage }
	]);
	const isAdmin = $derived(page.url.pathname.startsWith('/admin'));

	async function setLang(lang: Lang) {
		document.cookie = `lang=${lang}; path=/; max-age=31536000; SameSite=Lax`;
		document.documentElement.lang = lang;
		await refreshAll();
	}
</script>

<svelte:head>
	<title>{t.appName}</title>
	<meta name="description" content={t.tagline} />
</svelte:head>

<header>
	<div class="bar">
		<a class="brand" href="/">
			<span class="logo" aria-hidden="true">
				<svg viewBox="0 0 32 32" width="18" height="18">
					<path
						d="M12 5h8M14 5v8l-6 11a1.6 1.6 0 0 0 1.4 2.4h13.2A1.6 1.6 0 0 0 24 24l-6-11V5"
						fill="none"
						stroke="currentColor"
						stroke-width="2.4"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
				</svg>
			</span>
			{t.appName}
		</a>
		<nav aria-label="Tabs">
			{#each tabs as tab (tab.href)}
				<a href={tab.href} aria-current={page.url.pathname === tab.href ? 'page' : undefined}>{tab.label}</a>
			{/each}
		</nav>
		<div class="lang" role="group" aria-label="Sprache / Language">
			<button type="button" aria-pressed={data.lang === 'de'} onclick={() => setLang('de')}>DE</button>
			<button type="button" aria-pressed={data.lang === 'en'} onclick={() => setLang('en')}>EN</button>
		</div>
	</div>
</header>

<main>
	{#if !data.active && !isAdmin}
		<p class="notice banner" role="status">{t.inactive}</p>
	{/if}
	{@render children()}
</main>

<footer>
	<span>{t.tagline}</span>
	<a href="/admin">{t.admin}</a>
</footer>

<style>
	header {
		position: sticky;
		top: 0;
		z-index: 10;
		border-bottom: 1px solid var(--border);
		background: color-mix(in oklab, var(--background) 92%, transparent);
		backdrop-filter: blur(8px);
	}
	.bar {
		display: flex;
		align-items: center;
		gap: 0.5rem 1.25rem;
		flex-wrap: wrap;
		max-width: 64rem;
		margin: 0 auto;
		padding: 0.6rem 1rem;
	}
	.brand {
		display: inline-flex;
		align-items: center;
		gap: 0.55rem;
		font-weight: 600;
		letter-spacing: -0.01em;
		text-decoration: none;
	}
	.logo {
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: 0.45rem;
		background: var(--primary);
		color: var(--primary-foreground);
	}
	nav {
		display: flex;
		gap: 0.15rem;
		flex: 1;
		min-width: 0;
		overflow-x: auto;
	}
	nav a {
		padding: 0.3rem 0.65rem;
		border-radius: 0.4rem;
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--muted-foreground);
		text-decoration: none;
		white-space: nowrap;
	}
	nav a:hover {
		color: var(--foreground);
		background: var(--secondary);
	}
	nav a[aria-current='page'] {
		color: var(--foreground);
		background: var(--accent);
	}
	.lang {
		display: inline-flex;
		border: 1px solid var(--border);
		border-radius: 0.4rem;
		overflow: hidden;
	}
	.lang button {
		border: 0;
		background: transparent;
		color: var(--muted-foreground);
		font: inherit;
		font-size: 0.75rem;
		font-weight: 600;
		padding: 0.25rem 0.5rem;
		cursor: pointer;
	}
	.lang button[aria-pressed='true'] {
		background: var(--primary);
		color: var(--primary-foreground);
	}
	main {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		max-width: 64rem;
		margin: 0 auto;
		padding: 1.5rem 1rem 3rem;
	}
	.banner {
		border: 1px solid color-mix(in oklab, var(--primary) 35%, transparent);
	}
	footer {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		max-width: 64rem;
		margin: 0 auto;
		padding: 1rem;
		border-top: 1px solid var(--border);
		font-size: 0.8rem;
		color: var(--muted-foreground);
	}
	@media (max-width: 640px) {
		nav {
			order: 3;
			flex-basis: 100%;
		}
		.lang {
			margin-left: auto;
		}
	}
</style>
