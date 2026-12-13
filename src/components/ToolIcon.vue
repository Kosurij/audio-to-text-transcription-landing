<template>
  <svg :width="size" :height="size" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <g v-if="icon === 'video'">
      <rect x="2" y="5" width="14" height="14" rx="3" />
      <path d="m16 10 6-4v12l-6-4" />
    </g>
    <path v-else-if="icon === 'waveform'" d="M2 10v4m4-8v12m4-15v18m4-13v8m4-11v14m4-9v4" />
    <g v-else-if="icon === 'microphone'">
      <rect x="9" y="2" width="6" height="13" rx="3" />
      <path d="M5 11v1a7 7 0 0 0 14 0v-1m-7 8v3" />
    </g>
    <path v-else-if="icon === 'file'" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zm0 0v6h6m-10 3 5 3-5 3z" />
    <path v-else-if="icon === 'youtube'" fill="#f03" stroke="none" fill-rule="evenodd" d="M23 7.3C22.7 5.8 22 5 20.5 4.7 18.4 4.2 14 4.2 12 4.2s-6.4 0-8.5.5C2 5 1.3 5.8 1 7.3A28 28 0 0 0 1 17c.3 1.5 1 2.2 2.5 2.5 2.1.4 6.5.4 8.5.4s6.4 0 8.5-.4c1.5-.3 2.2-1 2.5-2.5a28 28 0 0 0 0-9.7ZM10 8.4v7.2l6-3.6z" />
    <g v-else-if="icon === 'instagram'" stroke="#e43f84" stroke-width="2.2">
      <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
      <circle cx="12" cy="12" r="4.4" />
      <path d="M17.5 6.5h.01" stroke-width="2.8" />
    </g>
    <path v-else-if="icon === 'tiktok'" fill="var(--color-text)" stroke="none" d="M13 2h3.6c.4 3.2 2 4.8 5 5.1v3.7a9 9 0 0 1-5-1.6v6.2A6.7 6.7 0 1 1 11 8.8v3.9a2.95 2.95 0 1 0 2 2.8z" />
    <g v-else-if="icon === 'podcast'" class="podcast">
      <circle cx="12" cy="10" r="2" fill="currentColor" stroke="none" />
      <path d="M5.5 18a10 10 0 1 1 13 0M8 14.8a6 6 0 1 1 8 0" />
      <path d="M9.6 16q0-2.4 2.4-2.4t2.4 2.4l-.8 5q-.2 1.5-1.6 1.5T10.4 21z" fill="currentColor" stroke="none" />
    </g>
  </svg>
</template>

<script setup lang="ts">
const { icon, size = 21 } = defineProps<{ icon: string; size?: number }>();
</script>

<style scoped>
svg {
  flex: none;
  color: var(--accent-primary-hover);
}

.podcast {
  color: #a855f7;
}
</style>
