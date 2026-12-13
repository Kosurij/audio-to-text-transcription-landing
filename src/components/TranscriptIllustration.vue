<template>
  <div class="illustration" aria-hidden="true">
    <div class="tabs">
      <span>{{ sample.transcript }}</span>
      <span>✦ {{ sample.summary }}</span>
    </div>
    <div class="sheet">
      <div class="turn"><b>0:00</b><p>{{ sample.intro }}</p></div>
      <div class="turn"><b>0:18</b><p>{{ sample.reply }}</p></div>
      <div class="actions">
        <span>
          <svg viewBox="0 0 24 24"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 5V4a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h1"/></svg>
          {{ sample.copy }}
        </span>
        <span>
          <svg viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M3 16v4h18v-4"/></svg>
          {{ sample.download }}
        </span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { messages } from '../i18n/messages';
import { useLocale } from '../i18n/useLocale';

const { sample } = messages[useLocale()];
</script>

<style scoped>
/* Place the translated interface in the two panels of the 1536 × 1024 illustration. */
.illustration {
  --paper: #fff;
  --ink: #192339;
  --line: #d7dfef;
  --muted: #596781;
  --tint: #f0f3f9;
  --blue: #3365df;
  position: absolute;
  inset: 0;
  container-type: inline-size;
  pointer-events: none;
  user-select: none;
  text-align: left;
  color: var(--ink);
  font-family: system-ui, sans-serif;
}
html[data-theme='dark'] .illustration {
  --paper: #10152b;
  --ink: #e6ecff;
  --line: #2b395c;
  --muted: #bbc7e4;
  --tint: #1c2542;
  --blue: #8ab3ff;
}
.tabs, .actions {
  display: grid;
  font-weight: 650;
  white-space: nowrap;
}
.tabs {
  position: absolute;
  inset: 10.1% 12.6% auto auto;
  width: 36.2%;
  height: 7.9%;
  border-radius: 1.4cqw;
  transform: rotate(2deg);
  padding: .16cqw;
  background: var(--tint);
  border: .1cqw solid var(--line);
  grid-template-columns: 46% 54%;
  font-size: 1.55cqw;
  color: var(--muted);
}
span {
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 1.12cqw;
  gap: .55cqw;
}
.tabs span:first-child { color: var(--blue); background: var(--paper); }
.sheet {
  display: grid;
  grid-template-rows: 1fr 1.12fr 16%;
  position: absolute;
  top: 19.2%;
  left: 42.55%;
  width: 43.45%;
  height: 70.7%;
  transform: rotate(2.85deg);
  border-radius: 2.15cqw;
  background: var(--paper);
  border: .17cqw solid var(--line);
  box-shadow: 0 .45cqw 2cqw #10245118;
}
.turn {
  margin-inline: 2cqw;
  padding-block: 1.15cqw;
  font-size: 1.91cqw;
  line-height: 1.36;
}
.turn + .turn { border-top: .1cqw solid var(--line); }
b {
  display: inline-block;
  background: var(--tint);
  color: var(--muted);
  padding: .18cqw .8cqw;
  border-radius: .45cqw;
  font-size: 1.4cqw;
}
p { margin: .65cqw 0 0; text-wrap: pretty; }
.actions {
  border-top: .1cqw solid var(--line);
  grid-template-columns: 45% 1fr;
  padding: 1.25cqw 2cqw;
  gap: 1cqw;
  font-size: 1.5cqw;
}
.actions span { border: .1cqw solid var(--line); }
.actions span:first-child { color: white; background: #386ae5; border-color: transparent; }
svg { width: 1.85cqw; fill: none; stroke: currentColor; stroke-width: 2; stroke-linejoin: round; }
</style>
