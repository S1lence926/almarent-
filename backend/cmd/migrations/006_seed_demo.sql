-- 006_seed_demo.sql — демо-данные для защиты проекта.
-- Пароль всех демо-аккаунтов: demo12345
-- Откат: 006_seed_demo.down.sql
-- Повторный запуск безопасен (ON CONFLICT / NOT EXISTS).

INSERT INTO users (id, name, email, password_hash, role, phone)
VALUES
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'Айгерим Нурланова', 'landlord@demo.almarent.kz',
     '$2a$12$hyHTS8yIkANfZPkzW/WEhenikOJmo37OZ0VPlvN8hJiHgdIMkQKCG', 'landlord', '+7 701 000 11 22'),
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2', 'Данияр Сериков', 'tenant@demo.almarent.kz',
     '$2a$12$hyHTS8yIkANfZPkzW/WEhenikOJmo37OZ0VPlvN8hJiHgdIMkQKCG', 'tenant', '+7 702 000 33 44'),
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3', 'Модератор AlmaRent', 'moderator@demo.almarent.kz',
     '$2a$12$hyHTS8yIkANfZPkzW/WEhenikOJmo37OZ0VPlvN8hJiHgdIMkQKCG', 'moderator', NULL)
ON CONFLICT (email) DO NOTHING;

INSERT INTO listings
    (id, owner_id, title, description, price, city, district, address, rooms, floor,
     has_furniture, has_wifi, has_washer, latitude, longitude, status)
VALUES
    ('11111111-1111-4111-8111-111111111101', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
     'Светлая 2-комнатная в Бостандыкском', 'Уютная квартира с панорамными окнами рядом с парком. Есть вся техника, интернет и место для работы.',
     280000, 'Алматы', 'Бостандыкский', 'ул. Абая, 150', 2, 7, TRUE, TRUE, TRUE, 43.2389, 76.8897, 'active'),
    ('11111111-1111-4111-8111-111111111102', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
     'Просторная 3-комнатная в Медеуском', 'Тихий двор, закрытая территория, рядом горы и набережная. Подходит для семьи.',
     450000, 'Алматы', 'Медеуский', 'ул. Достык, 210', 3, 4, TRUE, TRUE, TRUE, 43.2350, 76.9570, 'active'),
    ('11111111-1111-4111-8111-111111111103', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
     '2-комнатная в Есильском районе', 'Новый дом, свежий ремонт, рядом набережная и торговый центр. Заезд возможен в день обращения.',
     300000, 'Астана', 'Есиль', 'пр. Кабанбай батыра, 42', 2, 12, TRUE, TRUE, TRUE, 51.1280, 71.4304, 'active'),
    ('11111111-1111-4111-8111-111111111104', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
     'Студия рядом с центром Астаны', 'Компактная студия для одного или пары. Всё необходимое в шаговой доступности.',
     190000, 'Астана', 'Алматинский', 'ул. Сарыарка, 12', 1, 5, TRUE, TRUE, FALSE, 51.1605, 71.4704, 'active'),
    ('11111111-1111-4111-8111-111111111105', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
     '2-комнатная в Шымкенте', 'Тёплая квартира в центре города, во дворе есть парковка и детская площадка.',
     160000, 'Шымкент', 'Аль-Фарабийский', 'ул. Байтурсынова, 25', 2, 3, TRUE, TRUE, TRUE, 42.3175, 69.5860, 'active'),
    ('11111111-1111-4111-8111-111111111106', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
     '2-комнатная в Караганде', 'Квартира с мебелью и техникой, рядом остановки и школа. Долгосрочная аренда.',
     150000, 'Караганда', 'Казыбекбийский', 'ул. Бухар жырау, 45', 2, 6, TRUE, TRUE, TRUE, 49.8050, 73.1050, 'active'),
    ('11111111-1111-4111-8111-111111111107', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
     'Квартира у моря в Актау', 'Светлая двушка в 7 микрорайоне, до набережной 10 минут пешком.',
     180000, 'Актау', '7 микрорайон', '7 микрорайон, дом 12', 2, 9, TRUE, TRUE, TRUE, 43.6500, 51.1600, 'active'),
    ('11111111-1111-4111-8111-111111111108', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
     '3-комнатная в Атырау', 'Просторная квартира для семьи, рядом школа и супермаркет. Есть кондиционер.',
     220000, 'Атырау', 'Центр', 'ул. Сатпаева, 18', 3, 2, TRUE, TRUE, TRUE, 47.1060, 51.9230, 'active'),
    ('11111111-1111-4111-8111-111111111109', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
     '2-комнатная в Актобе', 'Свежий ремонт, новая мебель, тихий район. Можно с домашним животным по договорённости.',
     140000, 'Актобе', 'Центр', 'ул. Абилкайыр хана, 30', 2, 4, TRUE, TRUE, FALSE, 50.2830, 57.1670, 'active'),
    ('11111111-1111-4111-8111-111111111110', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
     '1-комнатная в Таразе', 'Уютная однушка рядом с рынком и парком. Подходит для одного человека.',
     110000, 'Тараз', 'Центр', 'ул. Толе би, 55', 1, 3, TRUE, TRUE, TRUE, 42.9000, 71.3670, 'active'),
    ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
     '2-комнатная в Павлодаре', 'Тёплая квартира с балконом, рядом набережная. Интернет и телевидение включены.',
     130000, 'Павлодар', 'Центр', 'ул. Ленина, 60', 2, 5, TRUE, TRUE, TRUE, 52.2870, 76.9670, 'active'),
    ('11111111-1111-4111-8111-111111111112', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
     '2-комнатная в Костанае', 'Квартира в кирпичном доме, рядом школа и поликлиника. Долгосрочно.',
     135000, 'Костанай', 'Центр', 'ул. Байтурсынова, 70', 2, 2, TRUE, TRUE, TRUE, 53.2140, 63.6240, 'active'),
    ('11111111-1111-4111-8111-111111111113', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
     '3-комнатная в Туркестане', 'Просторная квартира рядом с мавзолеем Яссауи, свежий ремонт.',
     120000, 'Туркестан', 'Центр', 'ул. Яссауи, 12', 3, 1, TRUE, TRUE, FALSE, 43.2970, 68.2510, 'active'),
    ('11111111-1111-4111-8111-111111111114', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
     '2-комнатная в Усть-Каменогорске', 'Вид на реку, уютный двор, есть кладовая. Заезд с любого дня.',
     145000, 'Усть-Каменогорск', 'Центр', 'ул. Кирова, 40', 2, 8, TRUE, TRUE, TRUE, 49.9480, 82.6270, 'active'),
    ('11111111-1111-4111-8111-111111111115', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
     '2-комнатная в Кызылорде', 'Квартира с мебелью, рядом центральный рынок. Все коммунальные включены.',
     125000, 'Кызылорда', 'Центр', 'ул. Абая, 20', 2, 4, TRUE, TRUE, FALSE, 44.8480, 65.5000, 'active'),
    ('11111111-1111-4111-8111-111111111116', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
     '2-комнатная в Уральске', 'Светлая квартира с новым ремонтом, рядом парк и набережная.',
     120000, 'Уральск', 'Центр', 'ул. Достык, 5', 2, 6, TRUE, TRUE, TRUE, 51.2030, 51.3700, 'active'),
    ('11111111-1111-4111-8111-111111111117', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
     '1-комнатная в Петропавловске', 'Компактная квартира для студента или пары, рядом остановка.',
     100000, 'Петропавловск', 'Центр', 'ул. Конституции, 10', 1, 2, TRUE, TRUE, FALSE, 54.8750, 69.1620, 'active')
ON CONFLICT (id) DO NOTHING;

INSERT INTO listing_photos (listing_id, url, is_main)
SELECT v.listing_id, v.url, v.is_main
FROM (VALUES
    ('11111111-1111-4111-8111-111111111101'::uuid, 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80', TRUE),
    ('11111111-1111-4111-8111-111111111102'::uuid, 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80', TRUE),
    ('11111111-1111-4111-8111-111111111103'::uuid, 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80', TRUE),
    ('11111111-1111-4111-8111-111111111104'::uuid, 'https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=1200&q=80', TRUE),
    ('11111111-1111-4111-8111-111111111105'::uuid, 'https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=1200&q=80', TRUE),
    ('11111111-1111-4111-8111-111111111106'::uuid, 'https://images.unsplash.com/photo-1560185007-c5ca9d2c014d?auto=format&fit=crop&w=1200&q=80', TRUE),
    ('11111111-1111-4111-8111-111111111107'::uuid, 'https://images.unsplash.com/photo-1560185127-6ed189bf02f5?auto=format&fit=crop&w=1200&q=80', TRUE),
    ('11111111-1111-4111-8111-111111111108'::uuid, 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80', TRUE),
    ('11111111-1111-4111-8111-111111111109'::uuid, 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80', TRUE),
    ('11111111-1111-4111-8111-111111111110'::uuid, 'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1200&q=80', TRUE),
    ('11111111-1111-4111-8111-111111111111'::uuid, 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1200&q=80', TRUE),
    ('11111111-1111-4111-8111-111111111112'::uuid, 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=80', TRUE),
    ('11111111-1111-4111-8111-111111111113'::uuid, 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80', TRUE),
    ('11111111-1111-4111-8111-111111111114'::uuid, 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80', TRUE),
    ('11111111-1111-4111-8111-111111111115'::uuid, 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80', TRUE),
    ('11111111-1111-4111-8111-111111111116'::uuid, 'https://images.unsplash.com/photo-1493809842364-78817add7ffb?auto=format&fit=crop&w=1200&q=80', TRUE),
    ('11111111-1111-4111-8111-111111111117'::uuid, 'https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=1200&q=80', TRUE)
) AS v(listing_id, url, is_main)
WHERE NOT EXISTS (
    SELECT 1 FROM listing_photos p WHERE p.listing_id = v.listing_id
);
