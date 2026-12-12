<script setup>
// 後台「網站內容」用的條列編輯器：一列一筆，可以新增、刪除、上下移動。
// columns：[{ key, label, placeholder?, wide?, width?（CSS grid 寬度）, type?: 'text' | 'time' | 'select', options?: [{ value, label }], maxlength? }]
const props = defineProps({
  columns: { type: Array, required: true },
  addLabel: { type: String, default: '新增一列' },
  max: { type: Number, default: 60 }
})
const rows = defineModel({ type: Array, required: true })

function blank() {
  return Object.fromEntries(props.columns.map((c) => [c.key, c.type === 'select' ? c.options[0].value : '']))
}
function add() {
  if (rows.value.length >= props.max) return
  rows.value = [...rows.value, blank()]
}
function remove(i) {
  rows.value = rows.value.filter((_, j) => j !== i)
}
function move(i, d) {
  const j = i + d
  if (j < 0 || j >= rows.value.length) return
  const next = rows.value.slice()
  ;[next[i], next[j]] = [next[j], next[i]]
  rows.value = next
}
</script>

<template>
  <div class="list-editor">
    <ol class="rows">
      <li v-for="(row, i) in rows" :key="i" class="row">
        <span class="row-no num">{{ i + 1 }}</span>
        <div class="cells" :style="{ '--cols': columns.map((c) => c.width ?? (c.wide ? '2fr' : c.type === 'time' ? '148px' : '1fr')).join(' ') }">
          <label v-for="c in columns" :key="c.key" class="cell">
            <span class="cell-label">{{ c.label }}</span>
            <select v-if="c.type === 'select'" v-model="row[c.key]" class="input">
              <option v-for="o in c.options" :key="o.value" :value="o.value">{{ o.label }}</option>
            </select>
            <input
              v-else
              v-model="row[c.key]"
              class="input"
              :type="c.type === 'time' ? 'time' : 'text'"
              :placeholder="c.placeholder"
              :maxlength="c.maxlength ?? 300"
            />
          </label>
        </div>
        <div class="row-actions">
          <button type="button" class="icon-btn" :disabled="i === 0" aria-label="往上移" @click="move(i, -1)">↑</button>
          <button type="button" class="icon-btn" :disabled="i === rows.length - 1" aria-label="往下移" @click="move(i, 1)">↓</button>
          <button type="button" class="icon-btn" aria-label="刪除這一列" @click="remove(i)">✕</button>
        </div>
      </li>
    </ol>
    <button type="button" class="add" :disabled="rows.length >= max" @click="add">＋ {{ addLabel }}</button>
  </div>
</template>

<style scoped>
.rows {
  margin: 0;
  padding: 0;
  list-style: none;
}
.row {
  display: grid;
  grid-template-columns: 24px 1fr auto;
  gap: 12px;
  align-items: end;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
}
.row-no {
  align-self: center;
  color: var(--ink-3);
  font-size: 13px;
}
.cells {
  display: grid;
  grid-template-columns: var(--cols);
  gap: 8px;
  min-width: 0;
}
.cell {
  display: grid;
  gap: 4px;
  min-width: 0;
}
.cell-label {
  color: var(--ink-3);
  font-size: 12px;
}
.cell .input {
  min-width: 0;
  padding-block: 8px;
}
.row-actions {
  display: flex;
  gap: 2px;
}
.icon-btn {
  width: 32px;
  height: 36px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ink-2);
  transition: background var(--dur-1), color var(--dur-1);
}
.icon-btn:hover:not(:disabled) {
  background: var(--surface-2);
  color: var(--ink);
}
.icon-btn:disabled {
  opacity: 0.3;
}
.add {
  margin-top: 10px;
  padding: 6px 0;
  border: 0;
  background: none;
  color: var(--brand);
  font-weight: 600;
}
.add:disabled {
  color: var(--ink-3);
}
@media (max-width: 720px) {
  .row {
    grid-template-columns: 1fr auto;
  }
  .row-no {
    display: none;
  }
  .cells {
    grid-template-columns: 1fr;
  }
}
</style>
