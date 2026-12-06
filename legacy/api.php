<?php
/**
 * NeoDeo API — аккаунты, прогресс, опыт (XP), рейтинг и вызов дня.
 * Хранилище: SQLite в ../storage (вне публичной папки).
 */
declare(strict_types=1);

const TIMEZONE      = 'Europe/Amsterdam'; // граница суток для вызова дня и серий
const XP_PER_CALL   = 300;                // максимум опыта за один запрос
const XP_PER_DAY    = 5000;               // максимум опыта в сутки
const CHALLENGE_LEN = 10;                 // вопросов в вызове дня

date_default_timezone_set(TIMEZONE);
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

$secure = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
ini_set('session.gc_maxlifetime', (string) (60 * 60 * 24 * 30));
session_name('neodeo_sid');
session_set_cookie_params([
    'lifetime' => 60 * 60 * 24 * 30,
    'path'     => '/',
    'httponly' => true,
    'samesite' => 'Lax',
    'secure'   => $secure,
]);
session_start();

function out(array $data, int $code = 200): never
{
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function fail(string $msg, int $code = 400): never
{
    out(['error' => $msg], $code);
}

function today(): string { return date('Y-m-d'); }
function yesterday(): string { return date('Y-m-d', strtotime('-1 day')); }
function weekStart(): string { return date('Y-m-d', strtotime('monday this week')); }

/* ---------- База данных ---------- */
function db(): PDO
{
    static $db = null;
    if ($db) return $db;
    $dir = dirname(__DIR__) . '/storage';
    if (!is_dir($dir)) mkdir($dir, 0775, true);
    $db = new PDO('sqlite:' . $dir . '/neodeo.sqlite', null, null, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    $db->exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;');
    $db->exec("
        CREATE TABLE IF NOT EXISTS users (
            id         INTEGER PRIMARY KEY,
            username   TEXT NOT NULL UNIQUE COLLATE NOCASE,
            password   TEXT NOT NULL,
            level      TEXT,
            xp         INTEGER NOT NULL DEFAULT 0,
            streak     INTEGER NOT NULL DEFAULT 0,
            last_day   TEXT,
            progress   TEXT NOT NULL DEFAULT '{}',
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS xp_daily (
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            day     TEXT NOT NULL,
            amount  INTEGER NOT NULL DEFAULT 0,
            PRIMARY KEY (user_id, day)
        );
        CREATE TABLE IF NOT EXISTS challenge (
            user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            day        TEXT NOT NULL,
            score      INTEGER NOT NULL,
            total      INTEGER NOT NULL,
            ms         INTEGER NOT NULL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (user_id, day)
        );
        CREATE INDEX IF NOT EXISTS idx_xp_day ON xp_daily(day);
        CREATE INDEX IF NOT EXISTS idx_ch_day ON challenge(day);
    ");
    return $db;
}

function input(): array
{
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('Нужен POST-запрос', 405);
    // Только JSON: обычная HTML-форма с другого сайта не сможет отправить такой запрос
    if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) fail('Нужен JSON', 415);
    $data = json_decode(file_get_contents('php://input') ?: '', true);
    return is_array($data) ? $data : [];
}

function currentUser(): ?array
{
    $id = $_SESSION['uid'] ?? null;
    if (!$id) return null;
    $st = db()->prepare('SELECT * FROM users WHERE id = ?');
    $st->execute([$id]);
    return $st->fetch() ?: null;
}

function requireUser(): array
{
    return currentUser() ?? fail('Нужно войти в аккаунт', 401);
}

function publicUser(array $u): array
{
    $streak = in_array($u['last_day'], [today(), yesterday()], true) ? (int) $u['streak'] : 0;
    return [
        'username' => $u['username'],
        'level'    => $u['level'],
        'xp'       => (int) $u['xp'],
        'streak'   => $streak,
        'progress' => json_decode($u['progress'], true) ?: ['known' => new stdClass(), 'best' => new stdClass()],
    ];
}

function todayChallenge(int $uid): ?array
{
    $st = db()->prepare('SELECT score, total, ms FROM challenge WHERE user_id = ? AND day = ?');
    $st->execute([$uid, today()]);
    $r = $st->fetch();
    return $r ? array_map('intval', $r) : null;
}

/** Проверяет и объединяет прогресс: выученные слова — объединение, рекорды — максимум. */
function mergeProgress(array $old, array $new): array
{
    $known = is_array($old['known'] ?? null) ? $old['known'] : [];
    $best  = is_array($old['best'] ?? null) ? $old['best'] : [];
    foreach ((array) ($new['known'] ?? []) as $id => $v) {
        if (count($known) >= 5000) break;
        if (is_string($id) && preg_match('/^[a-z0-9]{1,24}:\d{1,3}$/', $id) && $v) $known[$id] = 1;
    }
    foreach ((array) ($new['best'] ?? []) as $id => $v) {
        if (is_string($id) && preg_match('/^[a-z0-9:]{1,32}$/', $id) && is_numeric($v)) {
            $best[$id] = max((int) ($best[$id] ?? 0), min(100, max(0, (int) $v)));
        }
    }
    return ['known' => $known ?: new stdClass(), 'best' => $best ?: new stdClass()];
}

function validLevel(mixed $l): ?string
{
    return in_array($l, ['A1', 'A2', 'B1', 'B2'], true) ? $l : null;
}

/** Начисляет опыт с учётом лимитов и обновляет серию дней. */
function grantXp(array $u, int $amount): array
{
    $db = db();
    $st = $db->prepare('SELECT amount FROM xp_daily WHERE user_id = ? AND day = ?');
    $st->execute([$u['id'], today()]);
    $already = (int) ($st->fetchColumn() ?: 0);
    $amount  = max(0, min($amount, XP_PER_CALL, XP_PER_DAY - $already));

    $streak = (int) $u['streak'];
    if ($u['last_day'] !== today()) {
        $streak = $u['last_day'] === yesterday() ? $streak + 1 : 1;
    }

    $db->beginTransaction();
    $db->prepare('UPDATE users SET xp = xp + ?, streak = ?, last_day = ? WHERE id = ?')
       ->execute([$amount, $streak, today(), $u['id']]);
    $db->prepare('INSERT INTO xp_daily (user_id, day, amount) VALUES (?, ?, ?)
                  ON CONFLICT(user_id, day) DO UPDATE SET amount = amount + excluded.amount')
       ->execute([$u['id'], today(), $amount]);
    $db->commit();

    return ['granted' => $amount, 'xp' => (int) $u['xp'] + $amount, 'streak' => $streak];
}

function validateCredentials(array $in): array
{
    $name = trim((string) ($in['username'] ?? ''));
    $pass = (string) ($in['password'] ?? '');
    if (!preg_match('/^[\p{L}\p{N}_.-]{3,20}$/u', $name)) {
        fail('Имя: от 3 до 20 символов — буквы, цифры, «_», «.», «-»');
    }
    if (mb_strlen($pass) < 6 || mb_strlen($pass) > 100) fail('Пароль: от 6 до 100 символов');
    return [$name, $pass];
}

/* ---------- Маршруты ---------- */
try {
    $action = $_GET['a'] ?? '';

    switch ($action) {
        case 'me': {
            $u = currentUser();
            out([
                'user'      => $u ? publicUser($u) : null,
                'day'       => today(),
                'challenge' => $u ? todayChallenge((int) $u['id']) : null,
            ]);
        }

        case 'register': {
            $in = input();
            [$name, $pass] = validateCredentials($in);
            $st = db()->prepare('SELECT 1 FROM users WHERE username = ?');
            $st->execute([$name]);
            if ($st->fetchColumn()) fail('Это имя уже занято');

            // Переносим прогресс гостя: слова, рекорды, уровень и опыт (с ограничением)
            $progress = mergeProgress([], (array) ($in['progress'] ?? []));
            $xp = max(0, min(2000, (int) ($in['xp'] ?? 0)));
            db()->prepare('INSERT INTO users (username, password, level, xp, progress) VALUES (?, ?, ?, ?, ?)')
                ->execute([$name, password_hash($pass, PASSWORD_DEFAULT), validLevel($in['level'] ?? null), $xp, json_encode($progress)]);
            session_regenerate_id(true);
            $_SESSION['uid'] = (int) db()->lastInsertId();
            out(['user' => publicUser(currentUser()), 'challenge' => null]);
        }

        case 'login': {
            $in = input();
            $name = trim((string) ($in['username'] ?? ''));
            $pass = (string) ($in['password'] ?? '');
            $st = db()->prepare('SELECT * FROM users WHERE username = ?');
            $st->execute([$name]);
            $u = $st->fetch();
            if (!$u || !password_verify($pass, $u['password'])) {
                usleep(400000); // замедляем подбор пароля
                fail('Неверное имя или пароль', 401);
            }
            session_regenerate_id(true);
            $_SESSION['uid'] = (int) $u['id'];
            out(['user' => publicUser($u), 'challenge' => todayChallenge((int) $u['id'])]);
        }

        case 'logout': {
            input();
            $_SESSION = [];
            session_destroy();
            out(['ok' => true]);
        }

        case 'sync': {
            $in = input();
            $u = requireUser();
            $progress = mergeProgress(json_decode($u['progress'], true) ?: [], (array) ($in['progress'] ?? []));
            $level = array_key_exists('level', $in) ? (validLevel($in['level']) ?? $u['level']) : $u['level'];
            db()->prepare('UPDATE users SET progress = ?, level = ? WHERE id = ?')
                ->execute([json_encode($progress), $level, $u['id']]);
            out(['progress' => $progress, 'level' => $level]);
        }

        case 'xp': {
            $in = input();
            $u = requireUser();
            out(grantXp($u, (int) ($in['amount'] ?? 0)));
        }

        case 'challenge': {
            $in = input();
            $u = requireUser();
            $score = (int) ($in['score'] ?? -1);
            $ms    = (int) ($in['ms'] ?? 0);
            if ($score < 0 || $score > CHALLENGE_LEN || $ms < 5000 || $ms > 3600000) fail('Некорректный результат');
            if (todayChallenge((int) $u['id'])) fail('Сегодня вызов уже пройден — засчитывается первая попытка', 409);
            db()->prepare('INSERT INTO challenge (user_id, day, score, total, ms) VALUES (?, ?, ?, ?, ?)')
                ->execute([$u['id'], today(), $score, CHALLENGE_LEN, $ms]);
            $xp = grantXp(currentUser(), $score * 10);
            $st = db()->prepare('SELECT COUNT(*) + 1 FROM challenge WHERE day = ? AND (score > ? OR (score = ? AND ms < ?))');
            $st->execute([today(), $score, $score, $ms]);
            out(['rank' => (int) $st->fetchColumn(), 'xp' => $xp]);
        }

        case 'leaderboard': {
            $period = $_GET['period'] ?? 'week';
            $me = currentUser();
            $db = db();
            if ($period === 'all') {
                $rows = $db->query('SELECT id, username, level, xp AS score FROM users WHERE xp > 0 ORDER BY xp DESC, id ASC')->fetchAll();
            } elseif ($period === 'challenge') {
                $st = $db->prepare('SELECT u.id, u.username, u.level, c.score, c.ms FROM challenge c JOIN users u ON u.id = c.user_id
                                    WHERE c.day = ? ORDER BY c.score DESC, c.ms ASC');
                $st->execute([today()]);
                $rows = $st->fetchAll();
            } else {
                $st = $db->prepare('SELECT u.id, u.username, u.level, SUM(d.amount) AS score FROM xp_daily d JOIN users u ON u.id = d.user_id
                                    WHERE d.day >= ? GROUP BY u.id HAVING score > 0 ORDER BY score DESC, u.id ASC');
                $st->execute([weekStart()]);
                $rows = $st->fetchAll();
            }
            $list = [];
            $mine = null;
            foreach ($rows as $i => $r) {
                $item = [
                    'rank'     => $i + 1,
                    'username' => $r['username'],
                    'level'    => $r['level'],
                    'score'    => (int) $r['score'],
                    'ms'       => isset($r['ms']) ? (int) $r['ms'] : null,
                    'me'       => $me && (int) $r['id'] === (int) $me['id'],
                ];
                if ($item['me']) $mine = $item;
                if ($i < 50) $list[] = $item;
            }
            $total = (int) $db->query('SELECT COUNT(*) FROM users')->fetchColumn();
            out(['period' => $period, 'list' => $list, 'me' => $mine, 'players' => $total, 'day' => today()]);
        }

        default:
            fail('Неизвестное действие', 404);
    }
} catch (Throwable $e) {
    error_log('[neodeo] ' . $e->getMessage());
    fail('Ошибка сервера', 500);
}
