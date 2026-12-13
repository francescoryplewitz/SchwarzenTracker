# Validation

Client rules are UX only; the backend validates again and answers `422 VALIDATION_FAILED` with `fieldErrors`.

## Rules

```js
import { rules, validate } from '@schwarzentracker/ui-kit/validation'
```

Every rule returns `true` or its message. The message is always a required argument (pass translated text). All rules except `required` accept blank values.

| Rule | Checks |
| --- | --- |
| `rules.required(message)` | Not `null`, `undefined` or blank |
| `rules.minLength(n, message)` / `rules.maxLength(n, message)` | Text length |
| `rules.number(message)` | Finite number |
| `rules.min(n, message)` / `rules.max(n, message)` | Numeric bounds |
| `rules.url(message)` | Absolute `http://` or `https://` address |

`validate(value, fieldRules)` returns `true` or the first failing message.

## Usage

- Pass rules once in `useFieldPatch({ rules })`; `bind(field)` forwards them to the input ([saving.md](./saving.md)).
- Inputs check `rules` before emitting `commit`; `useFieldPatch` checks them again before every PATCH. Invalid fields send no request.
- Rules see API-ready values: numbers from `UiNumberInput`, ISO dates from `UiDateInput`, never formatted strings.
- Add a rule to `src/validation.js` only when it recurs; one-off domain rules are plain functions `value => true | message` in the feature.

## Server Errors (422)

`patch` rejects with the API error body `{ code, message, fieldErrors? }`. `useFieldPatch` shows `errorText(fieldErrors[field] ?? code)` at the committed field. `errorText` maps codes from `srv/constants/api-error-codes.js` to fixed texts; never display `message`.

Outside field saves (create sheet), map each `fieldErrors` entry to the input's `errorMessage` the same way and list open messages with `UiValidationSummary` if needed.
