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

Первая покупка: `/subscribe/` → email без кода → hosted checkout. Вход по коду нужен для управления действующей подпиской; после оплаты пользователь входит в расширении с той же почтой. `/subscription-result/` не считает возврат подтверждением оплаты.

Платные кнопки ведут на страницу заказа по умолчанию. Сборка с `PUBLIC_WEB_BILLING_ENABLED=false` возвращает ссылки на Chrome Web Store. Переменная `PUBLIC_BILLING_API_URL` по умолчанию указывает на `https://api.audio-to-text-transcription.com`. Секреты Monetize остаются на сервере.

Сначала разверните [бэкенд веб-оплаты](https://github.com/Kosurij/audio-to-text-transcription/pull/86). Проверьте тестовую оплату, вход с той же почтой в опубликованном расширении и обработку подписок Polar. Серверный флаг `WEB_BILLING_ENABLED` разрешает новые покупки. Для годовых тарифов также нужен `ANNUAL_PLANS_ENABLED`. Подробности в [описании интеграции](docs/superpowers/specs/2026-10-29-direct-checkout-design.md).

Проверки: `npm test`, `npm run typecheck:billing`, `npm run test:billing`. Браузерные тесты поднимают отдельный локальный сервер на 4323 и подменяют API; настоящих оплат и email они не отправляют. Для Chromium один раз выполнить `npx playwright install chromium`.
