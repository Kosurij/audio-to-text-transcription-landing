<template>
  <section class="contact-section">
    <div class="contact-card">
      <div class="contact-info">
        <h2 class="info-title">{{ t.get }}</h2>
        <p class="info-text">
          {{ t.text }}
        </p>
        <a class="info-email" href="mailto:support@audio-to-text-transcription.com">
          support@audio-to-text-transcription.com
        </a>
        <p class="info-response-time">{{ t.time }}</p>
      </div>

      <div class="contact-form-wrapper">
        <form v-if="status === 'idle' || (status === 'submitting' && !isRetrying)" class="contact-form" novalidate @submit.prevent="handleSubmit">
          <div class="honeypot-field" aria-hidden="true">
            <label for="contact-website">{{ t.website }}</label>
            <input
              id="contact-website"
              v-model="form.website"
              type="text"
              tabindex="-1"
              autocomplete="off"
            />
          </div>

          <div class="form-row">
            <div class="form-field">
              <label for="contact-name">{{ t.name }}</label>
              <input
                id="contact-name"
                v-model="form.name"
                type="text"
                :aria-invalid="Boolean(touched.name && errors.name)"
                :aria-describedby="touched.name && errors.name ? 'contact-name-error' : undefined"
                :disabled="status === 'submitting'"
                @blur="touchField('name')"
              />
              <span v-if="touched.name && errors.name" id="contact-name-error" class="field-error">{{ errors.name }}</span>
            </div>

            <div class="form-field">
              <label for="contact-email">{{ t.email }}</label>
              <input
                id="contact-email"
                v-model="form.email"
                type="email"
                :aria-invalid="Boolean(touched.email && errors.email)"
                :aria-describedby="touched.email && errors.email ? 'contact-email-error' : undefined"
                :disabled="status === 'submitting'"
                @blur="touchField('email')"
              />
              <span v-if="touched.email && errors.email" id="contact-email-error" class="field-error">{{ errors.email }}</span>
            </div>
          </div>

          <div class="form-field">
            <label for="contact-subject">{{ t.subject }}</label>
            <input
              id="contact-subject"
              v-model="form.subject"
              type="text"
              :aria-invalid="Boolean(touched.subject && errors.subject)"
              :aria-describedby="touched.subject && errors.subject ? 'contact-subject-error' : undefined"
              :disabled="status === 'submitting'"
              @blur="touchField('subject')"
            />
            <span v-if="touched.subject && errors.subject" id="contact-subject-error" class="field-error">{{ errors.subject }}</span>
          </div>

          <div class="form-field">
            <label for="contact-message">{{ t.message }}</label>
            <textarea
              id="contact-message"
              v-model="form.message"
              rows="5"
              :maxlength="MAX_MESSAGE_LENGTH"
              :aria-invalid="Boolean(touched.message && errors.message)"
              :aria-describedby="touched.message && errors.message ? 'contact-message-error' : undefined"
              :disabled="status === 'submitting'"
              @blur="touchField('message')"
            />
            <span class="char-counter">{{ form.message.length }} / {{ MAX_MESSAGE_LENGTH }}</span>
            <span v-if="touched.message && errors.message" id="contact-message-error" class="field-error">{{ errors.message }}</span>
          </div>

          <FileDropzone
            :files="form.attachments"
            :attachment-error="attachmentError"
            :disabled="status === 'submitting'"
            @add="addFiles"
            @remove="removeFile"
          />

          <AppButton type="submit" variant="primary" :loading="status === 'submitting' && !isRetrying">
            {{ t.send }}
          </AppButton>
        </form>

        <div v-else-if="status === 'error' || (status === 'submitting' && isRetrying)" :key="attemptId" class="error-state">
          <p class="error-title">{{ t.fail }}</p>
          <p class="error-text">{{ t.later }}</p>
          <AppButton type="button" variant="secondary" :loading="status === 'submitting' && isRetrying" @click="retry">
            {{ t.retry }}
          </AppButton>
        </div>

        <div v-else class="success-state">
          <p class="success-title">{{ t.thanks }}</p>
          <p class="success-text">{{ t.soon }}</p>
          <AppButton type="button" variant="secondary" @click="reset">{{ t.again }}</AppButton>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { messages } from '../i18n/messages';
import { useLocale } from '../i18n/useLocale';
import type { Locale } from '../i18n/locale';
import { ref } from 'vue'
import { useContactForm, type ContactFormData } from '../composables/useContactForm'
import AppButton from './AppButton.vue'
import FileDropzone from './FileDropzone.vue'

const props = defineProps<{ locale: Locale }>();
const locale = useLocale(props.locale);
const t = messages[locale].contact;

const {
  form,
  errors,
  touched,
  status,
  touchField,
  validate,
  firstInvalidField,
  submit,
  reset,
  attachmentError,
  addFiles,
  removeFile,
} = useContactForm(locale)

const MAX_MESSAGE_LENGTH = 1000
const isRetrying = ref(false)
const attemptId = ref(0)

const fieldElementId: Record<keyof ContactFormData, string> = {
  name: 'contact-name',
  email: 'contact-email',
  subject: 'contact-subject',
  message: 'contact-message',
}

const handleSubmit = async () => {
  if (!validate()) {
    const invalidField = firstInvalidField()
    if (invalidField) {
      document.getElementById(fieldElementId[invalidField])?.focus()
    }
    return
  }
  await submit()
}

const retry = async () => {
  isRetrying.value = true
  try {
    await submit()
  } finally {
    isRetrying.value = false
    attemptId.value++
  }
}
</script>

<style scoped>
.contact-section {
  width: 100%;
  display: flex;
  justify-content: center;
}

.contact-card {
  width: 100%;
  max-width: 960px;
  background: var(--color-surface-elevated);
  border-radius: 28px;
  border: 1px solid var(--color-border);
  box-shadow: var(--shadow-xl);
  padding: 48px clamp(24px, 3vw, 40px);
  display: grid;
  grid-template-columns: minmax(240px, 360px) 1fr;
  gap: 40px;
}

.contact-info {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.info-title {
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--color-text);
  margin: 0;
}

.info-text {
  font-size: 1rem;
  line-height: 1.7;
  color: var(--color-text-secondary);
  margin: 0;
}

.info-email {
  font-size: 1rem;
  font-weight: 600;
  color: var(--accent-primary);
  text-decoration: none;
  word-break: break-word;
}

.info-email:hover,
.info-email:focus-visible {
  color: var(--accent-primary-hover);
  text-decoration: underline;
}

.info-response-time {
  font-size: 0.9rem;
  color: var(--color-text-muted);
  margin: 0;
}

.contact-form {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.honeypot-field {
  position: absolute;
  left: -9999px;
  width: 1px;
  height: 1px;
  overflow: hidden;
}

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-field label {
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--color-text);
}

.form-field input,
.form-field textarea {
  width: 100%;
  padding: 12px 16px;
  border-radius: 12px;
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 1rem;
  font-family: inherit;
  resize: vertical;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.form-field input:focus,
.form-field textarea:focus {
  outline: none;
  border-color: var(--accent-primary);
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15);
}

.form-field input[aria-invalid='true'],
.form-field textarea[aria-invalid='true'] {
  border-color: var(--color-error);
}

.form-field input:disabled,
.form-field textarea:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.field-error {
  font-size: 0.85rem;
  color: var(--color-error);
}

.char-counter {
  font-size: 0.8rem;
  color: var(--color-text-muted);
}

:global(html[data-theme='dark']) .form-field input,
:global(html[data-theme='dark']) .form-field textarea {
  background: var(--color-background);
  border-color: var(--color-border-strong);
}

.success-state,
.error-state {
  display: flex;
  flex-direction: column;
  gap: 12px;
  align-items: flex-start;
}

.success-title,
.error-title {
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--color-text);
  margin: 0;
}

.success-text,
.error-text {
  font-size: 1rem;
  color: var(--color-text-secondary);
  margin: 0;
}

.error-state {
  animation: error-state-shake 0.4s ease;
}

@keyframes error-state-shake {
  10%,
  90% {
    transform: translateX(-1px);
  }
  20%,
  80% {
    transform: translateX(2px);
  }
  30%,
  50%,
  70% {
    transform: translateX(-4px);
  }
  40%,
  60% {
    transform: translateX(4px);
  }
}

@media (max-width: 768px) {
  .contact-card {
    grid-template-columns: 1fr;
    border-radius: 20px;
    padding: 36px 20px;
    gap: 32px;
  }

  .form-row {
    grid-template-columns: 1fr;
  }
}
</style>
