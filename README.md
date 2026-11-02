# AlmaRent

Платформа аренды жилья в Алматы. Арендаторы ищут квартиры по фильтрам и на карте,
арендодатели публикуют объявления с фото, все общаются во встроенном чате.

## Возможности

- 🔐 Регистрация и вход (роли: арендатор / арендодатель), JWT-авторизация, rate limit на логин
- 🏠 Объявления: создание, редактирование, архивирование, мягкое удаление
- 🗺 Геокодирование адреса + точка на карте (OpenStreetMap / Leaflet)
- 🔍 Фильтры: район, цена, комнаты, сортировка
- ❤️ Избранное
- 💬 Чаты между арендатором и арендодателем (с проверкой участника, пагинация)
- 📸 Загрузка фото через Cloudinary
- 📱 Адаптивный дизайн (бургер-меню, bottom-sheet фильтры на мобильном)
- ⚡ Состояния интерфейса: скелетоны загрузки, пустые состояния, страница 404, inline-валидация форм

## Технологии

| Слой | Стек |
|------|------|
| Frontend | React 18, TypeScript, Vite, React Router, Leaflet |
| Backend | Go, Gin, sqlx |
| БД | PostgreSQL |
| Кэш | Redis (опционально, подключается позже) |
| Фото | Cloudinary |
| Карта | OpenStreetMap (Nominatim для геокодинга) |

## Структура проекта
almarent-/
├── backend/
│   └── cmd/
│       ├── main.go                  # точка входа
│       ├── migrations/              # 001_init.sql, 002_fix_listing_status.sql
│       └── internal/
│           ├── config/              # env-конфиг (JWT_SECRET обязателен)
│           ├── db/                  # подключение к PostgreSQL
│           ├── redis/               # подключение к Redis (опционально)
│           ├── middleware/          # JWT-auth + rate limiter
│           ├── models/              # структуры данных
│           ├── repository/          # запросы к БД
│           ├── handlers/            # HTTP-хендлеры
│           └── router/              # маршруты
└── frontend/almarent/
└── src/
├── api/                     # client.ts + обёртки эндпоинтов
├── components/              # карточки, карты, скелетоны, пустые состояния
├── constants/               # общие константы (районы)
├── context/                 # AuthContext
├── pages/                   # страницы
└── index.css                # дизайн-система (CSS-переменные)
plain

## Запуск локально

### 1. База данных

Нужна PostgreSQL (14+). Создай БД и накати миграции **по порядку**:

```sql
-- 1. backend/cmd/migrations/001_init.sql
-- 2. backend/cmd/migrations/002_fix_listing_status.sql
2. Backend
Требуется Go 1.22+.
bash
cd backend

# создай .env:
#   DATABASE_URL=postgres://user:password@localhost:5432/almarent?sslmode=disable
#   JWT_SECRET=<длинная случайная строка, минимум 32 символа>
#   PORT=8080                      (опционально)
#   REDIS_URL=redis://localhost:6379  (опционально, без него стартует с warning)

go mod tidy
go run ./cmd
Сервер поднимется на :8080. Без JWT_SECRET сервер не стартует — это осознанная защита.
3. Frontend
Требуется Node 18+.
bash
cd frontend/almarent

# создай .env (опционально):
#   VITE_API_URL=http://localhost:8080/api
#   VITE_CLOUDINARY_CLOUD_NAME=<твой cloud name>
#   VITE_CLOUDINARY_UPLOAD_PRESET=<твой unsigned preset>

npm install
npm run dev
Открой http://localhost:5173
API (кратко)
plain
POST   /api/auth/register          регистрация (role: tenant | landlord)
POST   /api/auth/login             вход (rate limit: 10/мин с IP)

GET    /api/listings               список (?district&price_min&price_max&rooms&sort)
GET    /api/listings/map           объявления с координатами
GET    /api/listings/:id           одно объявление (404 если нет)
POST   /api/listings               создать (auth)
PUT    /api/listings/:id           обновить (auth, только владелец)
DELETE /api/listings/:id           мягкое удаление (auth, владелец)
POST   /api/listings/:id/archive   в архив
POST   /api/listings/:id/restore   из архива
GET    /api/my-listings            мои объявления (auth)

POST   /api/listings/:id/photos    прикрепить фото по URL Cloudinary (auth)

POST   /api/listings/:id/favorite  в избранное
DELETE /api/listings/:id/favorite  из избранного
GET    /api/favorites              моё избранное

POST   /api/chats                  начать чат по объявлению (auth)
GET    /api/chats                  мои чаты (auth)
GET    /api/chats/:id/messages     сообщения (?limit=50&offset=0), только участник
POST   /api/chats/:id/messages     отправить, только участник

GET    /api/me                     текущий пользователь (auth)
Деплой
Frontend: Vercel (есть vercel.json). Не забудь задать env-переменные VITE_*.
Backend: любой хостинг с Go + PostgreSQL. Обязательно задай JWT_SECRET и выполни миграции на продовой БД.
Фото лежат в Cloudinary — диск сервера не используется.
Roadmap
[ ] Refresh-токены
[ ] Счётчик непрочитанных в чатах + WebSocket вместо polling
[ ] Bulk-проверка избранного (убрать N+1 на карточках)
[ ] Удаление фото из Cloudinary при удалении объявления
[ ] Модерация объявлений
[ ] Тесты и CI
Учебный проект. Автор: Харитонов Владимир.
