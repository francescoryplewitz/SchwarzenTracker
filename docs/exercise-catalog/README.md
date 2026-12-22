# Übungskatalog

Sammlung aller Kraftübungen für die System-Übungen der App. Der Katalog ist noch nicht eingespielt; das geschieht später über den Seed (`srv/data/seed/exercises.js`). `laterality` gibt es im Schema bereits (`Exercise.laterality`, gleiche Werte), die übrigen neuen Felder und Werte fehlen dort noch.

## Entscheidungen (Owner 2026-12-13)

- Umfang: nur Kraftübungen (Geräte, freie Gewichte, Kabel, Körpergewicht, Bänder). Kein Dehnen, keine Mobilität, kein Cardio, keine Plyometrie, kein Olympisches Gewichtheben, kein Strongman.
- Unilateral ist eine Eigenschaft der Übung (`laterality`). Eine eigene Übung gibt es nur, wenn die einseitige Ausführung grundlegend anders ist (z. B. Bulgarian Split Squat, einarmiges Kurzhantelrudern auf der Bank).
- Texte sind selbst geschrieben, auf Deutsch und Englisch. Nichts wird aus Quellen kopiert; die Quellen dienen nur als Bestandsliste und zur fachlichen Prüfung.
- Feinere Muskel- und Equipment-Einteilung als das heutige Schema; das Schema zieht später nach.

## Quellen

| Quelle | Nutzung |
| --- | --- |
| wger (`wger.de/api/v2/exerciseinfo`, CC-BY-SA/CC0) | Bestandsliste, deutsche Namensgebung als Orientierung |
| free-exercise-db (github.com/yuhonas/free-exercise-db, Unlicense) | Bestandsliste, primäre/sekundäre Muskeln |
| ExRx.net (urheberrechtlich geschützt) | nur fachliche Prüfung, nichts übernehmen |

`sources` je Übung hält die IDs der Einträge fest, die beim Abgleich als dieselbe Übung erkannt wurden.

## Dateien

Eine JSON-Datei je Gruppe, die Gruppe ergibt sich aus dem ersten Eintrag in `primaryMuscles`:

| Datei | Muskeln |
| --- | --- |
| `chest.json` | CHEST |
| `shoulders.json` | FRONT_DELTS, SIDE_DELTS, REAR_DELTS, ROTATOR_CUFF |
| `back.json` | LATS, UPPER_BACK, TRAPS, LOWER_BACK |
| `biceps.json` | BICEPS |
| `triceps.json` | TRICEPS |
| `forearms.json` | FOREARMS |
| `core.json` | ABS, OBLIQUES, HIP_FLEXORS |
| `quads.json` | QUADS |
| `hamstrings.json` | HAMSTRINGS |
| `glutes.json` | GLUTES, ABDUCTORS, ADDUCTORS |
| `calves.json` | CALVES |
| `neck.json` | NECK |

Prüfen: `node docs/exercise-catalog/check-catalog.js`

## Eintrag

```json
{
  "key": "barbell-bench-press",
  "name": { "de": "Bankdrücken (Langhantel)", "en": "Barbell bench press" },
  "searchTerms": { "de": ["Bench Press", "Flachbankdrücken"], "en": ["Bench press", "Flat bench press"] },
  "summary": { "de": "Ein Satz: Ziel der Übung und beanspruchte Muskeln.", "en": "..." },
  "instructions": { "de": ["Schritt 1", "Schritt 2"], "en": ["Step 1", "Step 2"] },
  "primaryMuscles": ["CHEST"],
  "secondaryMuscles": ["FRONT_DELTS", "TRICEPS"],
  "category": "COMPOUND",
  "equipment": "BARBELL",
  "laterality": "BILATERAL",
  "recommendedRestSeconds": 240,
  "sources": { "wger": [192], "freeExerciseDb": ["Barbell_Bench_Press_-_Medium_Grip"] }
}
```

| Feld | Regel |
| --- | --- |
| `key` | kebab-case, eindeutig über alle Dateien, stabil (wird später zur Seed-Identität); besteht aus denselben Wörtern wie `name.en` |
| `name` | Deutsch so, wie man es im Studio sagt, nach dem Muster `Übung Zusatz (Gerät)`: Gerät am Ende in Klammern, aber nur, wenn es dieselbe Übung auch mit anderem Gerät gibt (`Bizepscurl (Kurzhantel)`, aber `Zottman Curl`), Griff, Position oder Bank davor ohne Klammer. Gerätenamen wie in der Equipment-Tabelle (`Kabelzug`, `Band`, `Schlingentrainer`). Englisch in Satzschreibung |
| `searchTerms` | weitere Begriffe je Sprache, unter denen die Übung gesucht wird: Synonyme, Studio-Jargon, Abkürzungen (`RDL`, `OHP`), im Deutschen auch die gängigen englischen Namen. Nur Begriffe, die genau diese Übung meinen; keine Muskel- oder Gerätenamen allein, nichts, was schon wörtlich im Namen steht. Darf leer sein, höchstens 6 je Sprache |
| `summary` | genau ein Satz: Ziel der Übung und Hauptmuskeln |
| `instructions` | 5–8 Schritte in fester Reihenfolge: Einstellung/Ausgangsposition, Bewegung hin, Umkehrpunkt, Bewegung zurück, Atmung, ein bis zwei Technik-Hinweise (häufige Fehler). Atmung: bei der Belastung ausatmen, beim Zurückführen einatmen; nur schwere Übungen vom Boden oder mit der Stange auf dem Rücken (Kreuzheben, Kniebeuge) atmen vor der Wiederholung ein und halten die Spannung. Muskeln heißen im Text wie in der Muskel-Tabelle („hintere Oberschenkelmuskulatur“, nicht „Beinbeuger“). Deutsch in Du-Form, Imperativ |
| `primaryMuscles` | 1–2 Zielmuskeln, der erste bestimmt die Datei |
| `secondaryMuscles` | mitarbeitende Muskeln, darf leer sein |
| `category` | `COMPOUND` oder `ISOLATION`, siehe unten |
| `equipment` | Hauptgerät, ein Wert |
| `laterality` | siehe unten |
| `recommendedRestSeconds` | Startwert für die Pause im Plan: `COMPOUND` 240, `ISOLATION` 120. Leichte `COMPOUND`-Übungen ohne nennenswerte Last haben 120: Liegestütz-Varianten, Rudern mit Körpergewicht, Face Pulls, aufrechtes Rudern, Band-Übungen, Kniebeugen, Ausfallschritte und Glute Bridges ohne Zusatzgewicht, Kettlebell Swing, Pull Through |
| `sources` | IDs aus wger und free-exercise-db, leere Liste, wenn keine Quelle passt |

## Category

- `COMPOUND`: mindestens zwei große Gelenke (Schulter, Ellbogen, Hüfte, Knie) bewegen sich unter Last, z. B. Drücken, Rudern, Kniebeugen, Ausfallschritte.
- `ISOLATION`: nur ein Gelenk bewegt sich, z. B. Curls, Fliegende, Überzüge, Beinstrecker.
- Hüftstrecken mit Zusatzlast im Stand oder mit aufgestellten Füßen zählt als `COMPOUND` (Kreuzheben-Varianten, Good Morning, Pull Through, Hip Thrust, Glute Bridge). Rückenstrecker am Gerät oder am Boden sind `ISOLATION`.
- Rumpfübungen (`core.json`) und reine Halteübungen sind immer `ISOLATION`.

## Laterality

| Wert | Bedeutung | Beispiele |
| --- | --- | --- |
| `BILATERAL` | nur beidseitig sinnvoll ausführbar | Kniebeuge mit Langhantel, Bankdrücken mit Langhantel, Klimmzug |
| `UNILATERAL` | immer einseitig, die Anleitung nennt den Seitenwechsel | Bulgarian Split Squat, einarmiges Kurzhantelrudern auf der Bank, Ausfallschritt |
| `EITHER` | beidseitig oder einseitig, in der App später umschaltbar; der letzte Schritt der Anleitung beschreibt die andere Ausführung | Kurzhantel-Curl, Seitheben am Kabel, Beinstrecker, Beinbeuger, Brustpresse an der Maschine |

Abwechselnde Ausführung (z. B. alternierende Curls) ist keine eigene Übung und kein eigener Wert; sie gilt als beidseitig. Ausfallschritte im Gehen sind deshalb `BILATERAL`.

## Muskeln

| Wert | Deutsch | heutiges Schema (`MuscleGroup`) |
| --- | --- | --- |
| CHEST | Brust | CHEST |
| FRONT_DELTS | vordere Schulter | SHOULDERS |
| SIDE_DELTS | seitliche Schulter | SHOULDERS |
| REAR_DELTS | hintere Schulter | SHOULDERS |
| ROTATOR_CUFF | Rotatorenmanschette (Innen- und Außenrotation) | – (neu) |
| LATS | Latissimus | BACK |
| UPPER_BACK | oberer Rücken (Rhomboiden, mittlerer Trapez) | BACK |
| TRAPS | oberer Trapez (Nacken) | BACK |
| LOWER_BACK | unterer Rücken (Rückenstrecker) | BACK |
| BICEPS | Bizeps (inkl. Brachialis) | BICEPS |
| TRICEPS | Trizeps | TRICEPS |
| FOREARMS | Unterarme | FOREARMS |
| ABS | gerader Bauch | ABS |
| OBLIQUES | seitlicher Bauch | OBLIQUES |
| HIP_FLEXORS | Hüftbeuger | – (neu) |
| QUADS | Oberschenkel vorne | QUADS |
| HAMSTRINGS | Oberschenkel hinten | HAMSTRINGS |
| GLUTES | Gesäß | GLUTES |
| ABDUCTORS | Abduktoren (Hüftaußenseite) | – (neu) |
| ADDUCTORS | Adduktoren (Oberschenkelinnenseite) | – (neu) |
| CALVES | Waden | CALVES |
| NECK | Nacken (Halsmuskulatur) | – (neu) |

## Equipment

| Wert | Deutsch | heutiges Schema (`Equipment`) |
| --- | --- | --- |
| BARBELL | Langhantel | BARBELL |
| EZ_BAR | SZ-Stange | – (neu) |
| TRAP_BAR | Trap-Bar | – (neu) |
| DUMBBELL | Kurzhantel | DUMBBELL |
| KETTLEBELL | Kettlebell | KETTLEBELL |
| CABLE | Kabelzug | CABLE |
| MACHINE | Maschine (Steckgewicht oder Scheiben) | MACHINE |
| SMITH_MACHINE | Multipresse | – (neu) |
| LANDMINE | Landmine | – (neu) |
| BODYWEIGHT | Körpergewicht (inkl. Klimmzugstange, Dipbarren, Bank) | BODYWEIGHT |
| BAND | Widerstandsband | BAND |
| SUSPENSION | Schlingentrainer | – (neu) |
| PLATE | Hantelscheibe | – (neu) |
| STABILITY_BALL | Gymnastikball | – (neu) |
| OTHER | sonstiges Kleingerät (Bauchroller, Handtrainer, Unterarmroller, Nackengeschirr) | OTHER |
