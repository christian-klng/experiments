export type Lang = 'de' | 'en';

const de = {
	locale: 'de-DE',
	appName: 'Experimente',
	tagline: 'Kleine Experimente rund um künstliche Intelligenz',
	tabNgram: 'Statistisches Sprachmodell',
	tabChat: 'LLM-Chat',
	tabImage: 'Bildgenerierung',
	inactive: 'Die App ist gerade deaktiviert. Du kannst dich umsehen, die Formulare sind aber gesperrt.',
	admin: 'Admin',
	send: 'Senden',
	stop: 'Stopp',
	model: 'Modell',

	errors: {
		inactive: 'Die App ist gerade deaktiviert.',
		no_key: 'Für diese Funktion ist noch kein Schlüssel hinterlegt.',
		rate_ip: 'Du hast das Limit für diese Stunde erreicht. Bitte versuche es später noch einmal.',
		rate_day: 'Das Tageslimit dieser App ist erreicht. Morgen geht es weiter.',
		bad_model: 'Dieses Modell ist nicht freigegeben.',
		bad_input: 'Die Eingabe ist leer, zu lang oder unvollständig.',
		upstream: 'Der Anbieter hat einen Fehler gemeldet.',
		not_found: 'Nicht gefunden.',
		generic: 'Das hat nicht geklappt. Bitte versuche es noch einmal.'
	} as Record<string, string>,

	// Statistisches Sprachmodell
	ngramTitle: 'Statistisches Sprachmodell',
	ngramIntro:
		'Lade einen Text hoch. Das Modell zählt, welches Wort wie oft auf welche Wortfolge folgt, und würfelt daraus Wort für Wort eine Fortsetzung für deinen Satzanfang.',
	ngramPrivacy: 'Dein Text bleibt in deinem Browser und wird nicht hochgeladen.',
	dropTitle: 'Textdatei hierher ziehen oder klicken',
	dropHint: 'TXT, MD, DOC oder DOCX · aus diesem Text lernt das Sprachmodell',
	busy: 'Text wird ausgewertet …',
	change: 'Andere Datei',
	placeholder: 'Anfang eines Satzes eingeben …',
	answerPlaceholder: 'Hier erscheinen die Antworten des Sprachmodells. Probiere denselben Satzanfang mit verschiedenen n.',
	n1: 'nur Worthäufigkeit, ohne Kontext',
	n2: 'jedes Wort hängt vom Wort davor ab',
	nk: (k: number) => `jedes Wort hängt von den ${k} Wörtern davor ab`,
	tooShort: (name: string, w: number) =>
		`„${name}“ enthält zu wenig Text (${w} Wörter). Bitte eine längere Datei wählen.`,
	status: (name: string, w: string, v: string) => `„${name}“ · ${w} Wörter · ${v} verschiedene`,
	unreadable: 'Die Datei konnte nicht gelesen werden.',
	fileErrors: {
		noDocx: 'Die Datei ist kein gültiges DOCX.',
		packed: 'Das DOCX ist auf eine Weise gepackt, die dieser Browser nicht lesen kann.',
		docxEmpty: 'Im DOCX wurde kein Text gefunden.',
		docEmpty: 'Im DOC wurde kein lesbarer Text gefunden. Bitte als DOCX oder TXT speichern.',
		format: 'Bitte eine Datei im Format TXT, MD, DOC oder DOCX wählen.'
	} as Record<string, string>,
	none: '(Das Modell findet keine Fortsetzung.)',
	firstFreq: 'Erstes Wort nach Häufigkeit im Text:',
	starts: 'Satzanfänge im Text:',
	after: (c: string) => `Nach „${c}“ folgt im Text:`,
	more: (k: string) => `+ ${k} weitere`,
	backoff: (k: number) =>
		k === 1
			? 'Einmal kam der Kontext im Text nicht vor, das Modell hat mit weniger Wörtern weitergerechnet.'
			: `${k}-mal kam der Kontext im Text nicht vor, das Modell hat mit weniger Wörtern weitergerechnet.`,
	clear: 'Verlauf leeren',

	// LLM-Chat
	chatTitle: 'LLM-Chat',
	chatIntro:
		'Stelle einem großen Sprachmodell eine Frage. Jede Anfrage steht für sich: Das Modell erinnert sich nicht an frühere Fragen und hat keine Werkzeuge.',
	chatPlaceholder: 'Deine Frage oder Aufgabe …',
	noChatModels: 'Es sind noch keine Sprachmodelle freigegeben.',
	reasoning: 'Gedankengang (Reasoning)',
	reasoningRunning: 'Das Modell denkt nach …',
	answer: 'Antwort',
	waiting: 'Warte auf das Modell …',
	hasReasoning: 'mit Reasoning',

	// Bildgenerierung
	imageTitle: 'Bildgenerierung',
	imageIntro:
		'Beschreibe ein Bild und lass es von einem Bildmodell erzeugen. Die Optionen kommen direkt vom gewählten Modell und unterscheiden sich je nach Modell.',
	noImageModels: 'Es sind noch keine Bildmodelle freigegeben.',
	loadingOptions: 'Optionen werden geladen …',
	generate: 'Bild erzeugen',
	generating: 'Das Bild wird erzeugt …',
	imageFailed: 'Das Bild konnte nicht erzeugt werden.',
	imageTimeout: 'Das dauert ungewöhnlich lange. Bitte versuche es noch einmal.',
	download: 'In neuem Tab öffnen',
	imageAlt: 'Erzeugtes Bild',
	imagePlaceholder: 'Hier erscheint dein Bild.',
	required: 'Pflichtfeld',
	defaultOption: 'Standard',

	// Admin
	adminTitle: 'Verwaltung',
	adminNotConfigured:
		'Der Admin-Bereich ist nicht eingerichtet. Setze die Umgebungsvariablen ADMIN_PASSWORD und APP_SECRET (mindestens 16 Zeichen) und starte die App neu.',
	password: 'Passwort',
	login: 'Anmelden',
	logout: 'Abmelden',
	loginFailed: 'Das Passwort stimmt nicht.',
	loginThrottled: 'Zu viele Versuche. Bitte warte 15 Minuten.',
	appStatus: 'Status der App',
	appActive: 'Die App ist aktiv. Studierende können alle Reiter benutzen.',
	appInactive: 'Die App ist deaktiviert. Die Seite ist erreichbar, alle Formulare sind gesperrt.',
	activate: 'App aktivieren',
	deactivate: 'App deaktivieren',
	usageToday: (chat: number, image: number) => `Heute: ${chat} Chat-Anfragen, ${image} Bilder`,
	keys: 'Schlüssel',
	keysHint: 'Die Schlüssel werden verschlüsselt gespeichert und nie an den Browser ausgeliefert.',
	keyOpenrouter: 'OpenRouter (Sprachmodelle)',
	keyReplicate: 'Replicate (Bildmodelle)',
	keyStored: (hint: string) => `Gespeichert: ${hint}`,
	keyMissing: 'Kein Schlüssel gespeichert',
	keyPlaceholder: 'Neuen Schlüssel einfügen',
	save: 'Speichern',
	test: 'Testen',
	remove: 'Entfernen',
	saved: 'Gespeichert.',
	testOk: 'Der Schlüssel funktioniert',
	testFailed: 'Der Schlüssel funktioniert nicht',
	chatModels: 'Sprachmodelle freigeben',
	chatModelsHint: (n: number) => `${n} freigegeben. Die Liste kommt von OpenRouter.`,
	search: 'Modelle suchen …',
	catalogError: 'Die Modellliste von OpenRouter konnte nicht geladen werden.',
	onlySelected: 'Nur freigegebene zeigen',
	saveSelection: 'Auswahl speichern',
	imageModels: 'Bildmodelle freigeben',
	imageModelsHint: 'Modell von Replicate in der Form besitzer/name, zum Beispiel black-forest-labs/flux-schnell.',
	add: 'Hinzufügen',
	noneYet: 'Noch keine freigegeben.',
	badModelId: 'Bitte in der Form besitzer/name angeben.',
	needsKeyFirst: 'Bitte zuerst den Replicate-Schlüssel speichern.',
	modelUnsupported: (f: string) =>
		`Dieses Modell braucht Eingaben, die die App nicht anbietet (${f}), zum Beispiel ein hochgeladenes Bild.`,
	modelNoFields: 'Für dieses Modell hat Replicate kein Eingabe-Schema geliefert.',
	limits: 'Limits',
	limitsHint: 'Schützt deine Schlüssel vor übermäßiger Nutzung. Limits pro Person gelten je IP-Adresse.',
	limitChatDay: 'Chat-Anfragen pro Tag (gesamt)',
	limitImageDay: 'Bilder pro Tag (gesamt)',
	limitChatIp: 'Chat-Anfragen pro Person und Stunde',
	limitImageIp: 'Bilder pro Person und Stunde',
	limitMaxTokens: 'Maximale Antwortlänge in Token',
	unauthorized: 'Bitte melde dich erneut an.'
};

const en: typeof de = {
	locale: 'en-US',
	appName: 'Experimente',
	tagline: 'Small experiments around artificial intelligence',
	tabNgram: 'Statistical language model',
	tabChat: 'LLM chat',
	tabImage: 'Image generation',
	inactive: 'The app is currently deactivated. You can look around, but the forms are locked.',
	admin: 'Admin',
	send: 'Send',
	stop: 'Stop',
	model: 'Model',

	errors: {
		inactive: 'The app is currently deactivated.',
		no_key: 'No key has been set up for this feature yet.',
		rate_ip: 'You have reached the limit for this hour. Please try again later.',
		rate_day: 'The daily limit of this app has been reached. It resets tomorrow.',
		bad_model: 'This model is not enabled.',
		bad_input: 'The input is empty, too long or incomplete.',
		upstream: 'The provider reported an error.',
		not_found: 'Not found.',
		generic: 'That did not work. Please try again.'
	},

	ngramTitle: 'Statistical language model',
	ngramIntro:
		'Upload a text. The model counts which word follows which sequence of words how often, and draws a continuation for the start of your sentence word by word.',
	ngramPrivacy: 'Your text stays in your browser and is not uploaded.',
	dropTitle: 'Drag a text file here or click',
	dropHint: 'TXT, MD, DOC or DOCX · the language model learns from this text',
	busy: 'Analyzing text …',
	change: 'Other file',
	placeholder: 'Type the start of a sentence …',
	answerPlaceholder: 'The language model’s answers appear here. Try the same sentence start with different n.',
	n1: 'word frequency only, no context',
	n2: 'each word depends on the word before',
	nk: (k) => `each word depends on the ${k} words before`,
	tooShort: (name, w) => `“${name}” contains too little text (${w} words). Please choose a longer file.`,
	status: (name, w, v) => `“${name}” · ${w} words · ${v} distinct`,
	unreadable: 'The file could not be read.',
	fileErrors: {
		noDocx: 'The file is not a valid DOCX.',
		packed: 'This DOCX is packed in a way this browser cannot read.',
		docxEmpty: 'No text found in the DOCX.',
		docEmpty: 'No readable text found in the DOC. Please save it as DOCX or TXT.',
		format: 'Please choose a TXT, MD, DOC or DOCX file.'
	},
	none: '(The model finds no continuation.)',
	firstFreq: 'First word by frequency in the text:',
	starts: 'Sentence starts in the text:',
	after: (c) => `After “${c}” the text continues with:`,
	more: (k) => `+ ${k} more`,
	backoff: (k) =>
		k === 1
			? 'Once the context did not occur in the text, so the model continued with fewer words.'
			: `${k} times the context did not occur in the text, so the model continued with fewer words.`,
	clear: 'Clear history',

	chatTitle: 'LLM chat',
	chatIntro:
		'Ask a large language model a question. Every request stands alone: the model does not remember earlier questions and has no tools.',
	chatPlaceholder: 'Your question or task …',
	noChatModels: 'No language models have been enabled yet.',
	reasoning: 'Reasoning',
	reasoningRunning: 'The model is thinking …',
	answer: 'Answer',
	waiting: 'Waiting for the model …',
	hasReasoning: 'with reasoning',

	imageTitle: 'Image generation',
	imageIntro:
		'Describe an image and let an image model create it. The options come directly from the selected model and differ from model to model.',
	noImageModels: 'No image models have been enabled yet.',
	loadingOptions: 'Loading options …',
	generate: 'Generate image',
	generating: 'The image is being generated …',
	imageFailed: 'The image could not be generated.',
	imageTimeout: 'This is taking unusually long. Please try again.',
	download: 'Open in new tab',
	imageAlt: 'Generated image',
	imagePlaceholder: 'Your image appears here.',
	required: 'required',
	defaultOption: 'Default',

	adminTitle: 'Administration',
	adminNotConfigured:
		'The admin area is not set up. Set the environment variables ADMIN_PASSWORD and APP_SECRET (at least 16 characters) and restart the app.',
	password: 'Password',
	login: 'Sign in',
	logout: 'Sign out',
	loginFailed: 'The password is not correct.',
	loginThrottled: 'Too many attempts. Please wait 15 minutes.',
	appStatus: 'App status',
	appActive: 'The app is active. Students can use all tabs.',
	appInactive: 'The app is deactivated. The page is reachable, all forms are locked.',
	activate: 'Activate app',
	deactivate: 'Deactivate app',
	usageToday: (chat, image) => `Today: ${chat} chat requests, ${image} images`,
	keys: 'Keys',
	keysHint: 'Keys are stored encrypted and are never sent to the browser.',
	keyOpenrouter: 'OpenRouter (language models)',
	keyReplicate: 'Replicate (image models)',
	keyStored: (hint) => `Stored: ${hint}`,
	keyMissing: 'No key stored',
	keyPlaceholder: 'Paste new key',
	save: 'Save',
	test: 'Test',
	remove: 'Remove',
	saved: 'Saved.',
	testOk: 'The key works',
	testFailed: 'The key does not work',
	chatModels: 'Enable language models',
	chatModelsHint: (n) => `${n} enabled. The list comes from OpenRouter.`,
	search: 'Search models …',
	catalogError: 'The model list could not be loaded from OpenRouter.',
	onlySelected: 'Show enabled only',
	saveSelection: 'Save selection',
	imageModels: 'Enable image models',
	imageModelsHint: 'A Replicate model in the form owner/name, for example black-forest-labs/flux-schnell.',
	add: 'Add',
	noneYet: 'None enabled yet.',
	badModelId: 'Please use the form owner/name.',
	needsKeyFirst: 'Please save the Replicate key first.',
	modelUnsupported: (f) =>
		`This model needs inputs the app does not offer (${f}), for example an uploaded image.`,
	modelNoFields: 'Replicate did not return an input schema for this model.',
	limits: 'Limits',
	limitsHint: 'Protects your keys from excessive use. Per-person limits apply per IP address.',
	limitChatDay: 'Chat requests per day (total)',
	limitImageDay: 'Images per day (total)',
	limitChatIp: 'Chat requests per person and hour',
	limitImageIp: 'Images per person and hour',
	limitMaxTokens: 'Maximum answer length in tokens',
	unauthorized: 'Please sign in again.'
};

export const messages: Record<Lang, typeof de> = { de, en };
export type Messages = typeof de;

/** Fehlertext zu einem Fehlercode der API, optional mit Detail des Anbieters */
export function errorText(t: Messages, code?: string, detail?: string) {
	const base = (code && t.errors[code]) || t.errors.generic;
	return detail ? `${base} (${detail})` : base;
}
