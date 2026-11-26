# Experimente

Kleine Web-App für Studierende, um Funktionen rund um künstliche Intelligenz auszuprobieren. Öffentlich ohne Anmeldung, Oberfläche auf Deutsch und Englisch (Start nach Browser-Sprache).

| Reiter | Was passiert |
| --- | --- |
| Statistisches Sprachmodell | Textdatei hochladen (TXT, MD, DOC, DOCX), Satzanfang eingeben, n = 1 bis 5 wählen. Ein Wort-n-Gramm-Modell würfelt die Fortsetzung. Läuft vollständig im Browser, der Text wird nicht hochgeladen. |
| LLM-Chat | Ein Prompt, eine Antwort, ohne Historie und Tools. Modellauswahl aus den freigegebenen Modellen von Scaleway (Generative APIs) oder OpenRouter, Reasoning wird live angezeigt. |
| Bildgenerierung | Freigegebene Replicate-Modelle. Das Formular entsteht dynamisch aus dem Eingabe-Schema des jeweiligen Modells. |

Unter `/admin` (Passwort) liegen: App aktivieren und deaktivieren, Schlüssel für Scaleway, OpenRouter und Replicate speichern und testen, Modelle freigeben, Limits einstellen.

## Lokal starten

```bash
cp .env.example .env   # ADMIN_PASSWORD und APP_SECRET eintragen
npm install
npm run dev
```

Benötigt Node 24 (die App nutzt das eingebaute `node:sqlite`).

## Deployment mit Coolify

1. Repository zu GitHub pushen und in Coolify als neue Ressource anlegen, Build Pack **Dockerfile**.
2. Port: `3000`. Health-Check-Pfad: `/healthz`.
3. Umgebungsvariablen setzen:
   - `ADMIN_PASSWORD`: Passwort für `/admin`
   - `APP_SECRET`: langer Zufallswert, zum Beispiel aus `openssl rand -hex 32`. Danach nicht mehr ändern, sonst müssen die Schlüssel neu eingegeben werden.
4. Persistenten Speicher anlegen: ein **Volume** mit Zielpfad `/data`. Dort liegt die SQLite-Datenbank mit Einstellungen und verschlüsselten Schlüsseln. Ohne Volume gehen sie bei jedem Deployment verloren.
5. Deployen, `/admin` öffnen, Schlüssel eintragen und testen, Modelle freigeben, App aktivieren.

Das Dockerfile setzt `PROTOCOL_HEADER`, `HOST_HEADER`, `ADDRESS_HEADER` und `XFF_DEPTH=1` passend für den Proxy von Coolify. Liegt ein weiterer Proxy davor (zum Beispiel Cloudflare), `XFF_DEPTH=2` setzen, damit die Limits pro Person die richtige IP-Adresse sehen.

## Schutz der Schlüssel

- Schlüssel liegen mit AES-256-GCM verschlüsselt in der Datenbank und werden nie an den Browser ausgeliefert.
- Jede kostenpflichtige Anfrage prüft der Server: App aktiv, Modell freigegeben, Tageslimit und Limit pro IP-Adresse und Stunde.
- Zusätzlich empfohlen: bei OpenRouter einen Schlüssel mit Guthabenlimit verwenden.

## Aufbau

- `src/lib/ngram.ts`: n-Gramm-Modell und Dateileser (übernommen aus dem Folien-Baustein `core/ngram.js`)
- `src/lib/i18n.ts`: alle Texte in Deutsch und Englisch
- `src/lib/server/`: Datenbank, Verschlüsselung, Login, Limits, Sprachmodell-Anbieter (`llm.ts`), Replicate
- `src/routes/api/`: Chat-Strom und Bild-Endpunkte
- `src/routes/admin/`: Verwaltung
