# Worktree Commands

Jeder Worktree liegt unter `../SchwarzenTracker-worktrees/<name>`, hat einen eigenen Slot (`.wt.env`) und damit eigene Ports und eigene Datenbank-Schemas. So laufen mehrere Branches parallel, ohne sich Ports oder Daten zu teilen.

## Einrichtung

Damit `wt` in jedem Ordner des Repos funktioniert, in `~/.zshrc` eintragen:

```bash
source /Users/rypl/Documents/SchwarzenTracker/wt-cli/wt-shell.zsh
```

Die Funktion ruft immer das `wt` des aktuellen Repos auf; sie funktioniert deshalb auch im Sanierungsprojekt. Ohne Shell-Funktion geht `./wt <command>` im Repo-Root.

## Port Mapping

Slot 0 ist das Haupt-Repo mit den normalen Ports. Jeder weitere Slot verschiebt alle Ports um `20`.

| Dienst | Slot 0 | Slot 1 | Slot 2 | Slot n |
| --- | --- | --- | --- | --- |
| Backend (development) | 5001 | 5021 | 5041 | 5001 + 20n |
| Backend (Tests) | 5010 | 5030 | 5050 | 5010 + 20n |
| App-Devserver (Vite, Live Reload) | 10000 | 10020 | 10040 | 10000 + 20n |
| UI-Kit-Playground | 5173 | 5193 | 5213 | 5173 + 20n |

Postgres (`5432`) ist für alle Worktrees derselbe Container. Getrennt wird über Schemas:

| Schema | Inhalt |
| --- | --- |
| `st_template_dev` | Gemeinsame Vorlage für alle Worktrees, gebaut aus dem Dev-Schema des Haupt-Repos (`development.db.schema`) |
| `st_<name>_dev` | Dev-Daten des Worktrees, kopiert aus `st_template_dev` |
| `st_<name>_test` | Test-Schema des Worktrees, wird vor jedem Testlauf zurückgesetzt |

Das Präfix `st_` trennt die Schemas von denen anderer Projekte in derselben Datenbank (das Sanierungsprojekt nutzt `wt_`).

## Setup und Verwaltung

| Command | Beschreibung |
| --- | --- |
| `wt new <name>` | Erstellt Worktree und Branch `<name>` vom aktuellen Branch (ein bestehender Branch `<name>` wird ausgecheckt), vergibt den nächsten freien Slot, übernimmt lokale Änderungen, ungetrackte Dateien und `.secrets-private.json`, kopiert `node_modules` und legt Test- und Dev-Schema an. Keine Optionen. |
| `wt init` | Initialisiert den aktuellen Worktree anhand seiner `.wt.env`. |
| `wt list` | Zeigt alle Worktrees mit Slot, Branch und Pfad. |
| `wt pick` | Interaktiver Picker, öffnet danach ein neues VS-Code-Fenster im Worktree. |
| `wt remove <name>` | Löscht Worktree und Schemas ohne Rückfrage, der Branch bleibt. Ohne Namen: Picker mit Rückfragen, optional auch Branch löschen. |
| `wt print` | Zeigt Ports, URLs und Schemas des aktuellen Worktrees. |
| `wt run -- <command>` | Führt einen beliebigen Befehl mit der Worktree-Umgebung aus (`--env`, `--schema-role`, `--target`). |

## Anwendung starten

| Command | Beschreibung |
| --- | --- |
| `wt start:local` | Backend auf dem Slot-Port gegen das Dev-Schema des Worktrees. |
| `wt start:mobile` | App-Devserver (Browser) gegen das Backend des Worktrees. |
| `wt mobile:ios` / `wt mobile:android` | App mit Live Reload im Simulator bzw. Emulator gegen das Backend des Worktrees. |
| `wt start:ui-kit` | UI-Kit-Playground auf dem Slot-Port. |

`npm run mobile:ios:device` läuft gegen die Tunnel-URL aus `.secrets-private.json` und hat keine Worktree-Variante.

## Datenbank

| Command | Beschreibung |
| --- | --- |
| `wt db:refresh:template` | Baut `st_template_dev` neu aus dem Dev-Schema des Haupt-Repos. Danach in bestehenden Worktrees `wt db:prepare:dev`. |
| `wt db:prepare:dev` | Kopiert `st_template_dev` in das Dev-Schema des Worktrees und gleicht es mit `prisma/schema.prisma` des Branches ab. |
| `wt db:prepare:test` | Setzt das Test-Schema des Worktrees zurück. |
| `wt db:restore:dev <dump-file> <source-schema>` | Spielt einen Dump in das Dev-Schema des Worktrees ein. |
| `wt db:plan` / `wt db:apply` / `wt db:reset` | Custom-Prisma-Handler gegen das Dev-Schema des Worktrees. |
| `wt db:seed` | Spielt Systemübungen und -pläne in das Dev-Schema des Worktrees ein. |

## Tests

| Command | Beschreibung |
| --- | --- |
| `wt test:ci` | Backend-Unit- und Integrationstests gegen das Test-Schema und den Test-Port des Worktrees. |
| `wt test:provider` | Provider-Tests im Worktree. |

Frontend-, UI-Kit-Tests und Lint brauchen weder Ports noch Datenbank und laufen auch im Worktree direkt mit `npm run test:frontend`, `npm run test:ui-kit` und `npm run lint`.

## Typischer Ablauf

1. `wt new <name>`
2. `cd ../SchwarzenTracker-worktrees/<name>`
3. `wt start:local`
4. `wt mobile:ios` oder `wt start:mobile`
