# Audio To Text Transcription Landing Page

Лендинг-страница для Chrome расширения Audio To Text Transcription, созданная на Astro + Vue.

## Технологии

- **Astro** - для SSR и SEO оптимизации
- **Vue 3** - для интерактивных компонентов
- **TypeScript** - для типобезопасности

## Установка

```bash
npm install
```

## Разработка

```bash
npm run dev
```

Откройте [http://localhost:4321](http://localhost:4321) в браузере.

## Сборка

```bash
npm run build
```

Собранные файлы будут в папке `dist/`.

## Структура проекта

```
/
├── public/          # Статические файлы (favicon, robots.txt)
├── src/
│   ├── components/  # Vue компоненты
│   ├── layouts/     # Astro layouts
│   └── pages/       # Страницы (index.astro)
└── package.json
```

## Особенности

- ✅ SEO оптимизация с мета-тегами
- ✅ Open Graph и Twitter Cards
- ✅ Адаптивный дизайн
- ✅ Темная/светлая тема (поддержка системной темы)
- ✅ Плавные анимации
- ✅ Современный UI/UX

## TODO

- [ ] Добавить страницу `/welcome` с гифкой
- [ ] Добавить страницу `/uninstall`
- [ ] Обновить URL Chrome Web Store в `InstallButton.vue`
- [ ] Добавить sitemap.xml
- [ ] Добавить аналитику (если нужно)


## Подписка на сайте

Free ведёт в Chrome Web Store. При выборе Basic, Pro или Max сайт сверяет сумму и период с `/transcribe/plan-prices` и каталогом Monetize. Затем `PaywallUI.checkout(priceId)` открывает вход в Monetize, если он нужен, и оплату у провайдера. После покупки войдите в расширение с тем же аккаунтом. Страница `/payment-success.html` не подтверждает зачисление минут.

Публичные параметры сборки — `PUBLIC_BILLING_API_URL` (по умолчанию `https://api.audio-to-text-transcription.com`), `PUBLIC_MONETIZE_API_ORIGIN` (`https://platform.audio-to-text-transcription.com`) и `PUBLIC_MONETIZE_PAYWALL_ID` (`860`). Сборка с `PUBLIC_WEB_BILLING_ENABLED=false` возвращает ссылки на Chrome Web Store.

Сначала разверните [изменения бэкенда](https://github.com/Kosurij/audio-to-text-transcription/pull/86) с включённым `ANNUAL_PLANS_ENABLED`. Проверьте режим `preauth` и доступ Tier 3 в Monetize. Перед выпуском проверьте тестовую покупку и вход с той же почтой в расширении. Подробности в [описании интеграции](docs/superpowers/specs/2026-12-12-monetize-direct-design.md).

Запустите `npm test`, `npm run typecheck:billing` и `npm run test:billing`. Браузерные тесты используют локальный сервер на порту 4323 и подменяют API. Оплаты и отправки писем нет. Для установки Chromium выполните `npx playwright install chromium`.
