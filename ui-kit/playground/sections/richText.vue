<template>
  <div class="rich-text-section">
    <div class="ui-eyebrow rich-text-section__caption">
      Editor mit Toolbar, Link und Tabelle
    </div>
    <div class="rich-text-section__group">
      <ui-rich-text-field
        v-model="note"
        label="Notiz zum Plan"
        placeholder="Schreib eine Notiz"
        :toolbar-labels="toolbarLabels"
        @commit="commits += 1"
      />
      <div class="rich-text-section__meta">
        Commits: <span class="ui-num">{{ commits }}</span>
      </div>
    </div>

    <div class="ui-eyebrow rich-text-section__caption">
      Live-Ausgabe über v-sanitized-html
    </div>
    <div
      v-sanitized-html="note"
      class="rich-text-section__group rich-text-section__group--output"
    />

    <div class="ui-eyebrow rich-text-section__caption">
      Leer, Fehler, speichernd und gesperrt
    </div>
    <div class="rich-text-section__group">
      <ui-rich-text-field
        v-model="empty"
        label="Beschreibung"
        placeholder="Beschreib die Übung"
        error-message="Bitte gib eine Beschreibung ein."
        :toolbar-labels="toolbarLabels"
      />
      <ui-rich-text-field
        v-model="saving"
        label="Notiz zur Übung"
        pending
        :toolbar-labels="toolbarLabels"
      />
      <ui-rich-text-field
        v-model="locked"
        label="Notiz vom Trainer"
        disable
        :toolbar-labels="toolbarLabels"
      />
    </div>
  </div>
</template>

<script>
import { defineComponent, ref } from 'vue'
import { UiRichTextField, vSanitizedHtml } from '../../src/richText/index.js'

const toolbarLabels = {
  toolbar: 'Formatierung',
  bold: 'Fett',
  italic: 'Kursiv',
  heading: 'Überschrift',
  bulletList: 'Aufzählung',
  orderedList: 'Nummerierung',
  link: 'Link',
  unlink: 'Link entfernen',
  linkUrl: 'Link-Adresse',
  linkApply: 'Link übernehmen',
  table: 'Tabelle einfügen',
  tableMenu: 'Tabelle bearbeiten',
  addRow: 'Zeile hinzufügen',
  addColumn: 'Spalte hinzufügen',
  deleteRow: 'Zeile löschen',
  deleteColumn: 'Spalte löschen',
  deleteTable: 'Tabelle löschen'
}

const demoNote = '<h3>Oberkörper A</h3>' +
  '<p>Fokus auf <strong>saubere Technik</strong>, Pausen nach <a href="https://example.com/pausen">Leitfaden</a>.</p>' +
  '<ul><li><p>Bankdrücken zuerst</p></li><li><p>Rudern im Supersatz</p></li></ul>' +
  '<table><tbody><tr><th><p>Woche</p></th><th><p>Sätze</p></th></tr>' +
  '<tr><td><p>1</p></td><td><p>3 × 8</p></td></tr><tr><td><p>2</p></td><td><p>4 × 6</p></td></tr></tbody></table>'

export default defineComponent({
  name: 'RichTextSection',
  title: 'Rich Text',
  components: { UiRichTextField },
  directives: { sanitizedHtml: vSanitizedHtml },

  setup () {
    return {
      toolbarLabels,
      note: ref(demoNote),
      empty: ref(''),
      saving: ref('<p>Langsam absenken, <strong>explosiv</strong> drücken.</p>'),
      locked: ref('<p>Bei Schulterschmerzen <em>kein</em> Überkopfdrücken.</p>'),
      commits: ref(0)
    }
  }
})
</script>

<style lang="scss">
.rich-text-section__caption {
  margin: var(--ui-space-6) var(--ui-space-1) 10px;
}

.rich-text-section__group {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-4);
  padding: var(--ui-space-4);
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius-card);
  background: var(--ui-surface);
}

.rich-text-section__group--output {
  display: block;
}

.rich-text-section__meta {
  color: var(--ui-text-muted);
  font-size: var(--ui-font-13);
}
</style>
