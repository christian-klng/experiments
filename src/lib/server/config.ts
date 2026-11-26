// Umgebungsvariablen. Lokal aus .env, im Container aus der Umgebung.
try {
	process.loadEnvFile('.env');
} catch {
	/* keine .env vorhanden */
}

export const config = {
	get adminPassword() {
		return process.env.ADMIN_PASSWORD ?? '';
	},
	get appSecret() {
		return process.env.APP_SECRET ?? '';
	},
	get dataDir() {
		return process.env.DATA_DIR || './data';
	},
	/** Nur für Tests gegen einen lokalen Mock überschreiben */
	get openrouterApi() {
		return process.env.OPENROUTER_API_URL || 'https://openrouter.ai/api/v1';
	},
	get scalewayApi() {
		return process.env.SCALEWAY_API_URL || 'https://api.scaleway.ai/v1';
	},
	get replicateApi() {
		return process.env.REPLICATE_API_URL || 'https://api.replicate.com/v1';
	},
	get configured() {
		return this.adminPassword.length > 0 && this.appSecret.length >= 16;
	}
};
