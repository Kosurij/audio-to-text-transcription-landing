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

Free ведёт в Chrome Web Store. При выборе Basic, Pro или Max сайт показывает полную сумму за выбранный период и одно поле email. После отправки формы сайт сверяет сумму, период и минуты с `/transcribe/plan-prices` и каталогом Monetize. `PaywallUI.checkout(priceId, { identity: { email } })` открывает оплату без входа на сайте. Если подписка уже действует, SDK возвращает `purchase_completed` с `restored: true`, и сайт предлагает открыть расширение. Для доступа и управления подпиской войдите в расширение с той же почтой. Страница `/payment-success.html` не подтверждает зачисление минут.

Лендинг и расширение используют общую настройку `MONETIZE_PROMOTION` на бэкенде. Сначала разверните бэкенд с публичным `GET /transcribe/promotion` и полем `promotion` в `GET /transcribe/plan-prices`. Без активной акции или при несовпадении с Monetize сайт сохраняет обычные цены. При оформлении сайт повторно сверяет предложение с каталогом и Monetize.

Чтобы запустить акцию, создайте в Monetize общую процентную скидку с фиксированным сроком и сохранением при продлении. Перенесите итоговый ID предложения, процент и срок в `MONETIZE_PROMOTION` по образцу из `backend/env.example`. Выберите тему `new-year` или `sale` и пересоздайте контейнер бэкенда. Пересборка сайта для таких акций не требуется. Для досрочной остановки отключите предложение в Monetize и задайте `MONETIZE_PROMOTION=off` на бэкенде.

Публичные параметры сборки — `PUBLIC_BILLING_API_URL` (по умолчанию `https://api.audio-to-text-transcription.com`), `PUBLIC_MONETIZE_API_ORIGIN` (`https://platform.audio-to-text-transcription.com`) и `PUBLIC_MONETIZE_PAYWALL_ID` (`860`). Сборка с `PUBLIC_WEB_BILLING_ENABLED=false` возвращает ссылки на Chrome Web Store.

Сначала разверните [изменения бэкенда](https://github.com/Kosurij/audio-to-text-transcription/pull/86) с включённым `ANNUAL_PLANS_ENABLED`. В расширении можно оставить `preauth`. На сайте не задавайте `auth` для PaywallUI. Проверьте доступ Tier 3 в Monetize. Перед выпуском проверьте тестовую покупку и вход с той же почтой в расширении. Подробности в [описании интеграции](docs/superpowers/specs/2026-12-12-monetize-direct-design.md).

Запустите `npm test`, `npm run typecheck:billing` и `npm run test:billing -- subscription.spec.mjs`. Браузерные тесты используют локальный сервер на порту 4323 и подменяют API. Оплаты и отправки писем нет. Для установки Chromium выполните `npx playwright install chromium`.
