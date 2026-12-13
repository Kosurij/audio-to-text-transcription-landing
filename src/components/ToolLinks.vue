<template>
  <div class="groups">
    <div v-for="group in toolGroups" :key="group.name" role="group" :aria-label="group.name">
      <p class="group-title">{{ group.name }}</p>
      <a
        v-for="tool in group.pages"
        :key="tool.href"
        :href="tool.href"
        :aria-current="currentHref === tool.href ? 'page' : undefined"
        @click="$emit('select')"
      >
        <ToolIcon :icon="tool.icon" />
        {{ tool.name }}
      </a>
    </div>
  </div>
  <div class="all-tools">
    <a :href="tools.href" :aria-current="currentHref === tools.href ? 'page' : undefined" @click="$emit('select')">
      {{ ui.allTools }}
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M4 12h16m-7-7 7 7-7 7" />
      </svg>
    </a>
  </div>
</template>

<script setup lang="ts">
import ToolIcon from './ToolIcon.vue';
import { messages } from '../i18n/messages';
import { useLocale } from '../i18n/useLocale';
import { getSections, getToolGroups } from '../data/siteSections';

defineProps<{ currentHref?: string }>();
defineEmits<{ select: [] }>();

const locale = useLocale();
const { ui } = messages[locale];
const { tools } = getSections(locale);
const toolGroups = getToolGroups(locale);
</script>

<style scoped>
.groups {
  display: grid;
  grid-template-columns: 1fr 1.15fr;
  gap: 12px;
  padding: 18px 12px 12px;
}

.group-title {
  color: var(--color-text-secondary);
  font-size: .8125rem;
  font-weight: 600;
  margin: 0 12px 6px;
}

a {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 46px;
  padding: 8px 12px;
  color: var(--color-text);
  border-radius: 10px;
  text-decoration: none;
  font-size: .9375rem;
  line-height: 1.35;
  font-weight: 500;
}

svg {
  flex: none;
  color: var(--nav-accent);
}

.all-tools {
  padding: 6px 12px;
  border-top: 1px solid var(--color-border);
  background: var(--color-surface);
}

.all-tools a {
  justify-content: space-between;
  color: var(--nav-accent);
  font-weight: 600;
}

a:hover,
a[aria-current] {
  background: color-mix(in srgb, var(--accent-primary) 10%, transparent);
  color: var(--nav-accent);
}

a:focus-visible {
  outline: 2px solid var(--nav-accent);
  outline-offset: -2px;
}

@media (max-width: 62rem) {
  .groups {
    grid-template-columns: 1fr;
    gap: 12px;
    padding: 14px 0 6px 12px;
  }

  .all-tools {
    background: none;
    padding: 0 0 6px 12px;
    margin-bottom: 6px;
    border-top: 0;
    border-bottom: 1px solid var(--color-border);
  }
}
</style>
