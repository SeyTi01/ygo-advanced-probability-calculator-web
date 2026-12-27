# Localization contracts

English, Deutsch (`de`), 日本語 (`ja`), Français (`fr`), Italiano (`it`) and Português (`pt`) are production locales. Presentation uses the platform's
`ResourceManager` and keyed `.resx` satellites in `Localization/Strings.resx`.
This avoids an additional package and works equally in Razor, static C#
presentation helpers, WebAssembly, and the publish-time prerenderer.

## Resources and messages

Use `UiText.Get("Area.Message")` for plain text and
`UiText.Format("Area.Message", count, name)` for a complete message with numbered
placeholders. Existing `Ui.*` keys identify the migrated English messages;
retain their keys when wording changes. New keys should describe their purpose.
Do not translate CSS classes, DOM IDs, operator/input tokens, file extensions,
JSON keys, URLs, or developer/worker protocol diagnostics. Razor encodes the
returned text normally: resources must not contain executable or trusted HTML.

Keep full sentences in one resource. Parameters may be reordered, repeated,
aligned, or formatted using .NET composite formatting (`{0}`, `{1:N2}`). Do not
build sentences by translating English prefixes or suffixes separately. Lists
of independent effect steps can share a separator; these describe custom plans,
not new maintained card descriptions.

Lookup follows satellite, parent culture, then neutral English fallback. An
unknown English key returns the key and emits a trace warning. Invalid translated
format syntax or a different set of parameter indices emits a warning and falls
back to English. Incorrect argument counts at the call site remain programming
errors (`FormatException`). Resource newlines use LF, preserving copy/export
bytes across build hosts. Formatting uses the caller's existing `CurrentCulture`;
language resolution changes only `CurrentUICulture`.
Unchanged/neutral text skips placeholder parsing. Translated text is validated
once per resource manager, key and locale (and revalidated if its source text
changes), in a bounded cache whose entries never retain discarded managers.
The WASM project loads the full globalization dataset so changing the UI language
during startup is supported while retaining the browser's numeric culture.

## Adding a locale

1. Add `YGOProbabilityCalculatorBlazor/Localization/Strings.<locale>.resx` using the neutral resource keys and the locale's terminology guide. Preserve every numbered placeholder; missing translations fall back to English.
2. Add the deployable language ID and readable native name to `YGOProbabilityCalculatorBlazor/wwwroot/localization/locales.json`. Register a locale only when its satellite is included in the publish.
3. If the locale also needs card-name data, create the registry's `cardNames.asset` entry and its reviewed baseline together using [localized-name generation](../infrastructure/card-catalog/README.md#manual-localized-name-generation). A UI-only locale needs no card-name asset.
4. Run the regular [application tests](../README.md#documentation-and-development), the locale registry tests below and the published integration check. Review translated controls, complete Help messages and the relevant terminology guide for meaning and layout.

The locale registry is served to startup JavaScript and embedded in .NET. At two production locales,
the header selector appears automatically on both routes; English alone keeps
the existing header.

## Website preference and startup

`ygo-calculator:language:v1` in localStorage contains an explicit website
preference, independently of every deck, session, worker and share payload.
The default **System** choice follows the browser's supported language and leaves
that preference key absent, like the theme control. Choosing System clears an
existing override; explicit language choices remain saved.
Resolution is saved supported preference, then ordered `navigator.languages`,
then English. Matching walks from a regional tag to registered parent tags.
An explicit English selection overrides a supported German browser language.
Unsupported/stale values are ignored; denied storage still allows startup.
The language and theme pickers are compact icon controls in the global header.
They retain native keyboard/touch selection, accessible labels and current-choice
tooltips. Language is not a calculation setting. Clearing browser data resets the
preference to System.

Published pages include a `StartupOverview` template built from the embedded
registry and the existing translated Help introduction. After parsing the app
root, `js/locale.js` resolves the language from that template without a network
round trip. The development server has no prerendered template and fetches
`localization/locales.json` instead. Both paths resolve before
`Blazor.start({ applicationCulture })` (autostart is disabled). Program sets
only the UI culture before `RunAsync`. .NET 10 loads satellites for **both**
CurrentCulture and CurrentUICulture, so the browser numeric culture is retained
in the shell preference and applied by App.OnInitialized **after** satellite
loading but **before** the first route renders. The full ICU dataset stays
configured. This prevents an unselected numeric-language satellite download,
while retaining existing decimal formatting and invariant serialization.
See the [Blazor startup culture documentation](https://learn.microsoft.com/en-us/aspnet/core/blazor/globalization-localization?view=aspnetcore-10.0#statically-set-the-client-side-culture).

Both `/` and `/help` serve English HTML, canonical links and social metadata.
The application title and progress bar stay visible during language resolution.
English startup shows the prerendered page. Other languages and pending
workspace restorations show the selected introduction in place of the English
controls until the layout completes the handoff. The document language and
Help tab title then follow the interactive UI. Only the selected UI satellite
loads and localized card names still load separately on demand.

The static calculator is inert. Native navigation links and Help disclosures
work even without JavaScript, and topics opened during startup stay open.
If the runtime fails to load, the English page remains available with a reload
action. The progress bar is absent when scripting is disabled.

## Language reload and accepted workspace

A language preference change takes one reload of the **exact current URL**.
The checkpoint records the resolved target language, including when System is
selected or the preference changes without changing the current UI language.
Before switching,
finish an open effect, requirement, rule or rename form by saving/applying or
cancelling it. Clear or add nonempty quick-add/category/group text first. Invalid
numeric input also blocks the switch. The shell reads these semantic edit markers
and input states only to enforce the precondition; it never serializes form fields.
Accepted inline name/copy/settings changes are already part of the workspace.
Calculations and pending session/deck imports must finish or be cancelled first.
Blocking leaves both the live page and the saved language preference unchanged.

The calculator supplies **one top-level checkpoint** containing its existing
SessionState JSON, resource setting, accepted result and manual pin. Session
serialization is checked with the existing offline codec before navigation.
No child editors participate. Expanded panels, menus, focus and move destinations
are transient and are not restored.

The checkpoint uses a separate tab-scoped sessionStorage record at
`ygo-calculator:language-handoff:v1`. Protocol version 2 contains one opaque
accepted-workspace payload, not a component registry. Its record and the new
website preference are both written and read back before reloading. A write or
capture failure keeps the live workspace. A prior record is never overwritten.
Only the immediately following reload of the same URL and resolved locale,
within two minutes, can claim it. Any startup claims the record once; later or
unrelated visits cannot replay it. Invalid, expired or earlier-version records
are kept and reported rather than silently applied.

On startup the calculator validates and applies the session offline before its
first render, without catalog enrichment, default plans or share consumption.
The shell consumes the checkpoint after successful restoration. Autosave stays
suspended until acknowledgement. Recovery resumes without a prompt only when its
expected owned record is unchanged; foreign/preexisting recovery drafts and
incoming shared offers remain protected. On failure, the record remains in this
tab with a clear error and **Download preserved handoff** action. This is separate
from normal explicit recovery and never changes session schema or worker bytes.

## Published integration check

Prepare the [optimized publish and browser runtime](../scripts/background-calculation/README.md#publish-and-browser-setup), then run from the repository root:

```sh
node --test scripts/localization/locale.test.mjs
node scripts/localization/browser-smoke.cjs <published-wwwroot>
```

Also run the [published HTML checks](../scripts/background-calculation/README.md#published-html-checks) against that output when locale registration, startup or loading changes. The localization smoke checks production
satellites, first visible language, on-demand localized
card names, numeric culture, and real reload/restoration of accepted workspace and
results. It also checks representative blocked edits and pending operations,
protected recovery/share state, and storage failure.

The test project's `Localization/Strings.fr.resx` is an intentionally artificial
pseudo locale with selected substitutions, omissions, and one invalid format.
The test project links the neutral resources and uses its own satellite assembly
through an internal, async-local resource scope. No pseudo resource or pseudo
locale registration ships in the app. `UiText.English` always reads the production neutral
resources, even inside that scope.

## Identity and optional label data

`DisplayLabels` is a rendering boundary. Optional resource/data keys are
`Cards.<verified canonical ID>.Name`, `Metadata.<exact MetadataKey>`,
`Archetypes.<canonical name>`, and `NumericProperty.<enum name>`. Missing optional
labels retain the canonical English display value. Numeric requirement rendering
uses parameterized `NumericRange.*` messages. Optional same-origin name assets join the shared catalog by canonical ID.
Reviewed locale name assets are registered; English performs no extra lookup.

Catalog `CardInfo` results have verified identity and may use localized labels.
Saved `Card.Name` always retains its stored text. An optional display label is
allowed only when its external ID resolves unambiguously and its stored name
exactly matches the canonical English name. Custom text, unknown IDs and
ambiguous artwork aliases keep their stored display. The shared index gives
canonical IDs precedence over artwork aliases. User card, category, combo and
group names are never rewritten. Keep canonical English default
names used when duplicating authored entities independent of locale as well.

Never change `CategoryBase.Identity`, `MetadataKey`, selector signatures, numeric
keys, permanent-name/mention identities, card IDs, rule definitions, manual
overrides, matching order, or serialized memberships to match a display label.
Encoded English metadata tokens remain stable identifiers. Continue using the
single offline archetype resolver's canonical `resolvedArchetypes`; translated
names and aliases must not compile alternate membership rules. See the
[catalog instructions](../infrastructure/card-catalog/README.md).

Optional name assets are loaded once per service and selected locale, only for
search or verified saved-card display. Synchronous label reads never fetch.
Failure falls back to English and is cached for the service lifetime.
`CardInfoService.LocalizedNameAssets` derives reviewed assets from the shared
locale registry; tests inject a pseudo
asset map through the internal constructor without enabling a production locale.

All nine Help FAQ sections use `Help.*` resources. Numbered placeholders insert
Razor-owned semantic fragments; translated text remains HTML-encoded. Keep
fragment IDs, links and English prerendered SEO stable.

## Maintained effect descriptions

Each definition has `Effects.<canonical ID>.Summary` and `.Limitations` resources,
including empty notes. Definition/profile construction reads **neutral English**
with `UiText.English`, preserving saved snapshots independently of locale.
`EffectDescriptions.Describe` first calls `CardEffectRegistry.Describe` and only
translates when `UsesCurrentDescription` passes its full provenance, ID, revision,
execution model, support and saved-plan gate. Historical/incompatible descriptions
remain saved text. Custom and legacy effects retain their existing plan
presentation/fallback; they never acquire translated curated notes by inference.
No profiles/plans are mutated. Wording-only corrections need no semantic revision
bump. Author each maintained card's translation explicitly; do not synthesize it
from arbitrary selectors.

## Translation review

Review translations against the neutral message, its callers and the locale's
terminology guide. Read complete Help messages with their actual `.PartN`
fragments inserted. A matching placeholder set verifies structure, not meaning
or grammar. [W3C's composite-message guidance](https://www.w3.org/International/articles/composite-messages/)
explains why shared fragments can break word order and agreement.

- Resolve pronouns to the intended noun, even across sentences. Repeat the noun
  when a warning could refer to either the current workspace or an incoming session.
- Check variable quantities at 0, 1 and several, including valid saved effect
  plans. Prefer concise count labels such as `Copies: {0}` when a single message
  must support every count; do not attach a fixed plural to an arbitrary number.
- Check every caller before reusing a short adjective or `None`. Card and combo
  badges use `Card.Inactive` and `Ui.Inactive`; zero-card requirements and empty
  search targets use `Requirement.None` and `Search.NoTargets`. Their grammatical
  contexts differ from the effect selector's `Ui.None`.
- Preserve logical scope: at least/at most, inclusive OR, distinct physical copies,
  phase order, and the strength of accuracy guarantees. Distinguish an effect
  activated in the Graveyard from taking cards out of the Graveyard.
- Treat arbitrary card/category names as opaque text. Give surrounding adjectives
  an explicit noun rather than guessing agreement from a name.

| Locale | Additional checks and language references |
| --- | --- |
| German | Pronoun antecedents, gender/case/number agreement and inflected quantities; see [IDS pronouns](https://grammis.ids-mannheim.de/sgt/2194). Keep the established informal `du` register. |
| French | Gender and number after inserted labels, elision, and singular wording for zero/one; see [OQLF agreement](https://www.oqlf.gouv.qc.ca/francisation/ordres_prof/capsules-grammaticales/accord-groupe-nominal.aspx) and [zero](https://vitrinelinguistique.oqlf.gouv.qc.ca/23642/la-grammaire/le-nom/nombre-des-noms-dans-certains-emplois/cas-particuliers-du-nombre-du-nom/singulier-et-pluriel-du-nom-zero). Keep action labels in the infinitive. |
| Italian | Gender/number of adjectives and participles, articles, and the subject of sentences containing action labels; see [Crusca on participle agreement](https://accademiadellacrusca.it/it/consulenza/accordo-del-participio-passato/23). Verify game terms against the [official card database](https://www.db.yugioh-card.com/yugiohdb/card_search.action?request_locale=it), rather than translating English literally. |
| Brazilian Portuguese | `você` takes third-person verbs; check number agreement, ambiguous pronouns and preposition/article combinations (`crase`). See the Senado guides to [agreement](https://www12.senado.leg.br/manualdecomunicacao/estilos/concordancia-verbal) and [crase](https://www12.senado.leg.br/manualdecomunicacao/estilos/crase). Follow the documented Brazilian vocabulary. |
| Japanese | Check omitted subjects, particles, counters, modifier scope and adjective endings. Quote verb-like action labels when inserting them into prose, for example `「セッションを保存」を選ぶ`; see the [Agency for Cultural Affairs writing guide](https://www.bunka.go.jp/seisaku/bunkashingikai/kokugo/hokoku/pdf/93651301_01.pdf). |

AI-generated fluency is not evidence of correctness. Research on
[document-context and pronoun translation](https://arxiv.org/abs/2410.14391) and
[unfaithful LLM translations](https://aclanthology.org/2024.findings-acl.821/)
supports reviewing context, omissions and unsupported additions explicitly.
Those studies do not establish an error rate for this application or current
models. Automated resource checks and agent review are not native-speaker review.

## Coverage and deferred English

Resources cover the calculator's card/category/combo editors, rule and effect
editors, import/session/recovery/share actions and their parser errors, settings,
results/accuracy and export messages, dialogs, shell/theme controls, accessible
names, titles and tooltips, plus all maintained summaries/notes.

The deliberate later translation pass consists of:

- The canonical English SEO descriptions/social-image alternatives in
  `Pages/Index.razor` and `Pages/Help.razor`, plus the static host's initial loading,
  fatal runtime-error and noscript text in `wwwroot/index.html`.
- Detailed solver/certificate/worker diagnostic explanations and exception text
  from model/converter/schema validation and external runtimes. UI-authored
  wrappers are resources; underlying diagnostic payloads stay unchanged. A future
  diagnostic-code presentation adapter must preserve those protocol contracts.
- Canonical catalog/property/color data with no translated label supplied. These
  use existing English fallback values; user-authored text stays verbatim.

The `/help` route, canonical metadata, development-channel version label and
publish-time prerendering behavior stay intact.

## German card-name coverage

The [German terminology guide](localization-de.md) records wording and intentional
English fallbacks. The pinned YAML Yugi compilation is the sole German-name
source. It supplies 14,125 names out of 14,607 canonical cards and covers all 24
example entries. German and English
queries select the same canonical cards through the shared loader. Umlauts and
ß remain distinct; no accent stripping or translated-name identity joins occur.

See the [offline generation and audit guide](../infrastructure/card-catalog/README.md#german-search-names).
The retained name-only snapshot reproduces the runtime asset offline.
YAML Yugi and its upstream contributors receive compilation credit in Help and
the README; rights-holder card content is separate from the software license.

## Japanese rollout

The [Japanese terminology guide](localization-ja.md) records the UI vocabulary and
intentional English fallbacks. The same pinned YAML Yugi source provides 12,080
labels for 12,156 eligible cards; all 24 example entries are covered. Strict ruby
projection keeps the printed base name and records source/normalized pairs in the
audit. No reading, romanization, width or accent folding is performed during search.
See the [localized-name generation guide](../infrastructure/card-catalog/README.md#additional-locales)
for reproducible offline refresh and coverage limits.

## French rollout

The [French terminology guide](localization-fr.md) documents the reviewed vocabulary
and intentional English fallbacks. The pinned YAML Yugi projection supplies
11,956 labels for 12,156 eligible cards, covering all 24 example entries.
The remaining 200 names use English fallback. See the [offline generation guide](../infrastructure/card-catalog/README.md#additional-locales).

## Italian rollout

The [Italian terminology guide](localization-it.md) documents the reviewed vocabulary
and intentional English fallbacks. The pinned YAML Yugi projection supplies
11,956 labels for 12,156 eligible cards, covering all 24 example entries.
The remaining 200 names use English fallback. See the [offline generation guide](../infrastructure/card-catalog/README.md#additional-locales).

## Portuguese rollout

The [Portuguese terminology guide](localization-pt.md) documents the reviewed vocabulary
and intentional English fallbacks. The pinned YAML Yugi projection supplies
11,952 labels for 12,156 eligible cards, covering all 24 example entries.
The remaining 204 names use English fallback. See the [offline generation guide](../infrastructure/card-catalog/README.md#additional-locales).
