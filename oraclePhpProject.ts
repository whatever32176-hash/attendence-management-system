import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface ProjectFile {
  path: string;
  language: string;
  description: string;
  content: string;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AMS_SQL_PATH = path.resolve(__dirname, 'sql', 'ams.sql');

function loadAmsSql(): string {
  try {
    return fs.readFileSync(AMS_SQL_PATH, 'utf8');
  } catch {
    return '-- sql/ams.sql not found on server.\n';
  }
}

export function getXamppPhpProjectFiles(): ProjectFile[] {
  const amsSql = loadAmsSql();

  const readme = `# RollCall — Attendance Management System (HTML + JS + PHP + XAMPP MySQL)

Complete localhost Attendance Management System built for **XAMPP (Apache + MySQL / MariaDB)** and **VS Code**, using PHP 8+ **PDO** prepared statements and the **\`ams.sql\`** database.

## Default Accounts (created by \`setup_passwords.php\`)

| Role | Email | Password |
| :--- | :--- | :--- |
| Admin | \`sanjay@gmail.com\` | \`sanjay\` |
| Teacher | \`prachi@gmail.com\` | \`prachi\` |
| Student | \`aysuh@gmail.com\` | \`ayush\` |

> All passwords are stored as \`PASSWORD_BCRYPT\` hashes via PHP's \`password_hash()\` function.

## Folder Structure

\`\`\`
rollcall-xampp-ams/
├── .env.example
├── .htaccess
├── .vscode/
│   ├── launch.json
│   └── tasks.json
├── DIAGRAMS/
│   ├── ER_Diagram.svg / .md
│   ├── Gantt_Chart.svg / .md
│   ├── Flowchart.svg / .md
│   └── Class_Diagram.svg / .md
├── sql/
│   └── ams.sql
├── config/
│   ├── db.php
│   └── auth.php
├── setup_passwords.php
├── api/
│   ├── login.php
│   ├── logout.php
│   ├── me.php
│   ├── password.php
│   ├── dashboard.php
│   ├── attendance.php
│   ├── export.php
│   ├── courses.php
│   ├── users.php
│   └── leaves.php
└── public/
    ├── router.php
    ├── index.html
    └── assets/
        ├── styles.css
        └── app.js
\`\`\`

## Quick Start with XAMPP + VS Code

1. Open the **XAMPP Control Panel** and start **Apache** and **MySQL**.
2. Open **http://localhost/phpmyadmin** in your browser.
3. Click **Import**, select **\`sql/ams.sql\`**, and click **Go**. This creates the **\`ams\`** database, tables, view, and seed records.
4. Copy \`.env.example\` to \`.env\` (defaults already match XAMPP: user \`root\`, empty password, DB \`ams\`, port \`3306\`).
5. Run once from your VS Code terminal to generate bcrypt password hashes in MySQL:
   \`\`\`bash
   php setup_passwords.php
   \`\`\`
   *(If PHP isn't in PATH on Windows, run \`C:\\xampp\\php\\php.exe setup_passwords.php\`.)*
6. Launch locally (either option works):
   - **Option A (VS Code built-in server)**: Press **Ctrl+Shift+B** or run \`php -S localhost:8000 -t public public/router.php\`, then open **http://localhost:8000**.
   - **Option B (XAMPP htdocs)**: Copy this folder into \`C:\\xampp\\htdocs\\rollcall\`, then open **http://localhost/rollcall/** (auto-redirects to \`/public/\`). Apache \`mod_rewrite\` is enabled by default in XAMPP, and \`.htaccess\` blocks direct access to \`.env\`, \`sql/\`, \`config/\`, and \`setup_passwords.php\`.
`;

  const envExample = `# XAMPP MySQL / MariaDB Connection Settings
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=ams
DB_USER=root
DB_PASS=
DB_CHARSET=utf8mb4
`;

  const htaccess = `Options -Indexes
RewriteEngine On

# Block direct HTTP access to sensitive files and setup script
RewriteRule ^(\\.env|sql/|config/|setup_passwords\\.php) - [F,L]

# Redirect http://localhost/rollcall/ to http://localhost/rollcall/public/
RewriteRule ^$ public/ [R=302,L]

# Map API calls cleanly for both /rollcall/public/api/* and /api/*
RewriteRule ^public/api/([a-z]+)/?$ api/$1.php [L,QSA]
RewriteRule ^api/([a-z]+)/?$ api/$1.php [L,QSA]
`;

  const vscodeLaunch = `{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Open RollCall on localhost:8000",
      "type": "chrome",
      "request": "launch",
      "url": "http://localhost:8000",
      "webRoot": "\${workspaceFolder}/public",
      "preLaunchTask": "Start PHP Local Server"
    }
  ]
}
`;

  const vscodeTasks = `{
  "version": "2.0.0",
  "tasks": [
    {
      "label": "Start PHP Local Server",
      "type": "shell",
      "command": "php -S localhost:8000 -t public public/router.php",
      "isBackground": true,
      "group": {
        "kind": "build",
        "isDefault": true
      },
      "presentation": {
        "reveal": "always",
        "panel": "dedicated"
      }
    }
  ]
}
`;

  const dbPhp = `<?php
declare(strict_types=1);

function load_env_file(string $path): void {
    if (!is_readable($path)) return;
    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if ($lines === false) return;
    foreach ($lines as $line) {
        $trimmed = trim($line);
        if ($trimmed === '' || str_starts_with($trimmed, '#') || !str_contains($trimmed, '=')) continue;
        [$key, $val] = explode('=', $trimmed, 2);
        $key = trim($key);
        $val = trim($val, " \\t\\n\\r\\0\\x0B\\\"'");
        if (getenv($key) === false) {
            putenv($key . '=' . $val);
            $_ENV[$key] = $val;
        }
    }
}

load_env_file(__DIR__ . '/../.env');

function get_db_connection(): PDO {
    static $pdo = null;
    if ($pdo !== null) return $pdo;

    $host    = getenv('DB_HOST') ?: '127.0.0.1';
    $port    = getenv('DB_PORT') ?: '3306';
    $dbname  = getenv('DB_NAME') ?: 'ams';
    $user    = getenv('DB_USER') ?: 'root';
    $pass    = getenv('DB_PASS');
    $pass    = ($pass === false) ? '' : $pass;
    $charset = getenv('DB_CHARSET') ?: 'utf8mb4';

    $dsn = "mysql:host={$host};port={$port};dbname={$dbname};charset={$charset}";
    try {
        $pdo = new PDO($dsn, $user, $pass, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
    } catch (PDOException $e) {
        error_log('MySQL connection error: ' . $e->getMessage());
        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['error' => 'Database connection failed. Ensure XAMPP MySQL is running and sql/ams.sql is imported.']);
        exit;
    }
    return $pdo;
}

function db_query_all(PDO $pdo, string $sql, array $params = []): array {
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    return $stmt->fetchAll();
}

function db_exec(PDO $pdo, string $sql, array $params = []): int {
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    return $stmt->rowCount();
}
`;

  const authPhp = `<?php
declare(strict_types=1);

function start_secure_session(): void {
    if (session_status() === PHP_SESSION_ACTIVE) return;
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure'   => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    ]);
    session_start();
}

function send_json($payload, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($payload);
    exit;
}

function read_json_body(): array {
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') return [];
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function require_auth(): array {
    start_secure_session();
    if (empty($_SESSION['user'])) {
        send_json(['error' => 'Authentication required.'], 401);
    }
    return $_SESSION['user'];
}

function is_valid_date(string $date): bool {
    if (!preg_match('/^(\\d{4})-(\\d{2})-(\\d{2})$/', $date, $m)) return false;
    return checkdate((int)$m[2], (int)$m[3], (int)$m[1]);
}

function require_role(array $allowedRoles): array {
    $user = require_auth();
    if (!in_array($user['role'], $allowedRoles, true)) {
        send_json(['error' => 'Insufficient permissions for this action.'], 403);
    }
    return $user;
}
`;

  const setupPasswordsPhp = `<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("Run this script from CLI only: php setup_passwords.php\\n");
}

require_once __DIR__ . '/config/db.php';

$accounts = [
    ['email' => 'sanjay@gmail.com',       'password' => 'sanjay'],
    ['email' => 'prachi@gmail.com',       'password' => 'prachi'],
    ['email' => 'vikram@campus.edu',      'password' => 'teacher'],
    ['email' => 'aysuh@gmail.com',        'password' => 'ayush'],
    ['email' => 'priya.patel@campus.edu', 'password' => 'student123'],
    ['email' => 'rohan.mehta@campus.edu', 'password' => 'student123'],
    ['email' => 'sneha.k@campus.edu',     'password' => 'student123'],
    ['email' => 'kabir.joshi@campus.edu', 'password' => 'student123'],
];

$pdo = get_db_connection();
foreach ($accounts as $acc) {
    $hash = password_hash($acc['password'], PASSWORD_BCRYPT);
    db_exec(
        $pdo,
        'UPDATE rc_users SET password_hash = :hash WHERE LOWER(email) = LOWER(:email)',
        [':hash' => $hash, ':email' => $acc['email']]
    );
    echo "Updated bcrypt hash for {$acc['email']}\\n";
}
echo "Done. Start server with: php -S localhost:8000 -t public public/router.php\\n";
`;

  const routerPhp = `<?php
declare(strict_types=1);

$uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/';

if (str_starts_with($uri, '/api/')) {
    $allowed = [
        '/api/login'      => __DIR__ . '/../api/login.php',
        '/api/logout'     => __DIR__ . '/../api/logout.php',
        '/api/me'         => __DIR__ . '/../api/me.php',
        '/api/password'   => __DIR__ . '/../api/password.php',
        '/api/dashboard'  => __DIR__ . '/../api/dashboard.php',
        '/api/attendance' => __DIR__ . '/../api/attendance.php',
        '/api/export'     => __DIR__ . '/../api/export.php',
        '/api/courses'    => __DIR__ . '/../api/courses.php',
        '/api/users'      => __DIR__ . '/../api/users.php',
        '/api/leaves'     => __DIR__ . '/../api/leaves.php',
    ];
    $clean = rtrim($uri, '/');
    if (isset($allowed[$clean])) {
        require $allowed[$clean];
        exit;
    }
    http_response_code(404);
    header('Content-Type: application/json');
    echo json_encode(['error' => 'Endpoint not found']);
    exit;
}

$publicPath = realpath(__DIR__ . $uri);
if ($publicPath && str_starts_with($publicPath, realpath(__DIR__) . DIRECTORY_SEPARATOR) && is_file($publicPath)) {
    return false;
}

readfile(__DIR__ . '/index.html');
`;

  const apiLoginPhp = `<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/auth.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') send_json(['error' => 'Method not allowed'], 405);

$body = read_json_body();
$email = strtolower(trim((string)($body['email'] ?? '')));
$password = (string)($body['password'] ?? '');
if ($email === '' || $password === '') send_json(['error' => 'Email and password are required.'], 400);

$pdo = get_db_connection();
$rows = db_query_all(
    $pdo,
    'SELECT id, full_name, email, password_hash, role, department, roll_number, semester
     FROM rc_users WHERE LOWER(email) = :email',
    [':email' => $email]
);

if (count($rows) === 0) {
    send_json(['error' => 'Invalid email or password.'], 401);
}
if ($rows[0]['password_hash'] === 'PENDING_SETUP_HASH') {
    send_json(['error' => 'Initial passwords are not hashed yet. Run: php setup_passwords.php'], 400);
}
if (!password_verify($password, $rows[0]['password_hash'])) {
    send_json(['error' => 'Invalid email or password.'], 401);
}

$u = $rows[0];
start_secure_session();
session_regenerate_id(true);
$sessionUser = [
    'id'          => (int)$u['id'],
    'name'        => $u['full_name'],
    'email'       => $u['email'],
    'role'        => strtolower($u['role']),
    'department'  => $u['department'],
    'roll_number' => $u['roll_number'],
    'semester'    => $u['semester'],
];
$_SESSION['user'] = $sessionUser;
send_json(['user' => $sessionUser]);
`;

  const apiLogoutPhp = `<?php
declare(strict_types=1);
require_once __DIR__ . '/../config/auth.php';

start_secure_session();
$_SESSION = [];
if (ini_get('session.use_cookies')) {
    $params = session_get_cookie_params();
    setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
}
session_destroy();
send_json(['ok' => true]);
`;

  const apiMePhp = `<?php
declare(strict_types=1);
require_once __DIR__ . '/../config/auth.php';
send_json(['user' => require_auth()]);
`;

  const apiPasswordPhp = `<?php
declare(strict_types=1);
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/auth.php';

if ($_SERVER['REQUEST_METHOD'] !== 'PATCH' && $_SERVER['REQUEST_METHOD'] !== 'POST') {
    send_json(['error' => 'Method not allowed'], 405);
}

$user = require_auth();
$body = read_json_body();
$current = (string)($body['current_password'] ?? '');
$next = (string)($body['new_password'] ?? '');

if ($current === '' || strlen($next) < 4) {
    send_json(['error' => 'Current password and a new password (4+ chars) are required.'], 400);
}

$pdo = get_db_connection();
$rows = db_query_all($pdo, 'SELECT password_hash FROM rc_users WHERE id = :id', [':id' => $user['id']]);
if (count($rows) === 0 || !password_verify($current, $rows[0]['password_hash'])) {
    send_json(['error' => 'Current password is incorrect.'], 401);
}

$hash = password_hash($next, PASSWORD_BCRYPT);
db_exec($pdo, 'UPDATE rc_users SET password_hash = :h WHERE id = :id', [':h' => $hash, ':id' => $user['id']]);
send_json(['ok' => true]);
`;

  const apiDashboardPhp = `<?php
declare(strict_types=1);
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/auth.php';

$user = require_auth();
$pdo = get_db_connection();

if ($user['role'] === 'student') {
    $summary = db_query_all($pdo, 'SELECT * FROM v_student_attendance_summary WHERE student_id = :sid ORDER BY course_code', [':sid' => $user['id']]);
    $leaves = db_query_all($pdo, "SELECT COUNT(*) AS cnt FROM rc_leaves WHERE student_id = :sid AND status = 'PENDING'", [':sid' => $user['id']]);
    send_json(['role' => 'student', 'courses' => $summary, 'pending_leaves' => (int)($leaves[0]['cnt'] ?? 0)]);
}

if ($user['role'] === 'teacher') {
    $courses = db_query_all(
        $pdo,
        'SELECT c.id, c.course_code, c.course_name, c.schedule_text, c.room,
                (SELECT COUNT(*) FROM rc_enrollments e WHERE e.course_id = c.id) AS student_count
         FROM rc_courses c WHERE c.teacher_id = :tid ORDER BY c.course_code',
        [':tid' => $user['id']]
    );
    $shortages = db_query_all(
        $pdo,
        'SELECT s.* FROM v_student_attendance_summary s
         JOIN rc_courses c ON c.id = s.course_id
         WHERE c.teacher_id = :tid AND s.total_sessions > 0 AND s.attendance_rate < 75
         ORDER BY s.attendance_rate ASC',
        [':tid' => $user['id']]
    );
    send_json(['role' => 'teacher', 'courses' => $courses, 'shortages' => $shortages]);
}

$counts = db_query_all(
    $pdo,
    "SELECT
        (SELECT COUNT(*) FROM rc_users WHERE role = 'STUDENT') AS students,
        (SELECT COUNT(*) FROM rc_users WHERE role = 'TEACHER') AS teachers,
        (SELECT COUNT(*) FROM rc_courses) AS courses,
        (SELECT COUNT(*) FROM rc_leaves WHERE status = 'PENDING') AS pending_leaves"
);
$shortages = db_query_all($pdo, 'SELECT * FROM v_student_attendance_summary WHERE total_sessions > 0 AND attendance_rate < 75 ORDER BY attendance_rate ASC');
send_json(['role' => 'admin', 'counts' => $counts[0] ?? [], 'shortages' => $shortages]);
`;

  const apiAttendancePhp = `<?php
declare(strict_types=1);
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/auth.php';

$user = require_auth();
$pdo = get_db_connection();
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $courseId = isset($_GET['course_id']) && $_GET['course_id'] !== '' ? (int)$_GET['course_id'] : null;
    $attDate  = isset($_GET['date']) && is_valid_date($_GET['date']) ? $_GET['date'] : null;
    $from     = isset($_GET['from']) && is_valid_date($_GET['from']) ? $_GET['from'] : null;
    $to       = isset($_GET['to']) && is_valid_date($_GET['to']) ? $_GET['to'] : null;

    if ($from !== null && $to !== null && $from > $to) {
        send_json(['error' => 'Start date cannot be later than end date.'], 400);
    }

    $sql = "SELECT a.id, a.course_id, c.course_code, c.course_name,
                   a.student_id, u.full_name AS student_name, u.roll_number,
                   DATE_FORMAT(a.att_date, '%Y-%m-%d') AS att_date,
                   LOWER(a.status) AS status, a.remarks
            FROM rc_attendance a
            JOIN rc_courses c ON c.id = a.course_id
            JOIN rc_users u ON u.id = a.student_id
            WHERE 1 = 1";
    $params = [];

    if ($user['role'] === 'student') {
        $sql .= ' AND a.student_id = :sid';
        $params[':sid'] = $user['id'];
    } elseif ($user['role'] === 'teacher') {
        $sql .= ' AND c.teacher_id = :tid';
        $params[':tid'] = $user['id'];
    }
    if ($courseId !== null) { $sql .= ' AND a.course_id = :cid'; $params[':cid'] = $courseId; }
    if ($attDate !== null)  { $sql .= ' AND a.att_date = :adate'; $params[':adate'] = $attDate; }
    if ($from !== null)     { $sql .= ' AND a.att_date >= :dfrom'; $params[':dfrom'] = $from; }
    if ($to !== null)       { $sql .= ' AND a.att_date <= :dto'; $params[':dto'] = $to; }

    $sql .= ' ORDER BY a.att_date DESC, c.course_code ASC, u.roll_number ASC';
    send_json(['records' => db_query_all($pdo, $sql, $params)]);
}

if ($method === 'POST') {
    require_role(['admin', 'teacher']);
    $body = read_json_body();
    $courseId = (int)($body['course_id'] ?? 0);
    $attDate  = (string)($body['date'] ?? '');
    $entries  = $body['entries'] ?? [];

    if ($courseId <= 0 || !is_valid_date($attDate) || !is_array($entries)) {
        send_json(['error' => 'Valid course_id, real calendar date (YYYY-MM-DD), and entries array are required.'], 400);
    }

    if ($user['role'] === 'teacher') {
        $own = db_query_all($pdo, 'SELECT id FROM rc_courses WHERE id = :cid AND teacher_id = :tid', [':cid' => $courseId, ':tid' => $user['id']]);
        if (count($own) === 0) send_json(['error' => 'You are not assigned to this course.'], 403);
    }

    $allowedStatus = ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'];
    $upsertSql = 'INSERT INTO rc_attendance (course_id, student_id, att_date, status, remarks, marked_by)
                  VALUES (:cid, :sid, :adate, :status, :remarks, :mby)
                  ON DUPLICATE KEY UPDATE
                    status = VALUES(status),
                    remarks = VALUES(remarks),
                    marked_by = VALUES(marked_by),
                    updated_at = CURRENT_TIMESTAMP';

    $pdo->beginTransaction();
    $saved = 0;
    try {
        foreach ($entries as $entry) {
            $sid = (int)($entry['student_id'] ?? 0);
            $status = strtoupper(trim((string)($entry['status'] ?? '')));
            $remarks = substr(trim((string)($entry['remarks'] ?? '')), 0, 240);
            if ($sid <= 0 || !in_array($status, $allowedStatus, true)) continue;
            db_exec($pdo, $upsertSql, [
                ':cid' => $courseId,
                ':sid' => $sid,
                ':adate' => $attDate,
                ':status' => $status,
                ':remarks' => $remarks !== '' ? $remarks : null,
                ':mby' => $user['id'],
            ]);
            $saved++;
        }
        $pdo->commit();
        send_json(['saved' => $saved]);
    } catch (Throwable $e) {
        $pdo->rollBack();
        send_json(['error' => 'Failed to save attendance records.'], 500);
    }
}

send_json(['error' => 'Method not allowed'], 405);
`;

  const apiExportPhp = `<?php
declare(strict_types=1);
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/auth.php';

function csv_safe(string $v): string {
    if (preg_match('/^[=+\\-@\\t\\r]/', $v)) {
        $v = "'" . $v;
    }
    return '"' . str_replace('"', '""', $v) . '"';
}

$user = require_auth();
$pdo = get_db_connection();

$courseId = isset($_GET['course_id']) && $_GET['course_id'] !== '' ? (int)$_GET['course_id'] : null;
$from     = isset($_GET['from']) && is_valid_date($_GET['from']) ? $_GET['from'] : null;
$to       = isset($_GET['to']) && is_valid_date($_GET['to']) ? $_GET['to'] : null;

if ($from !== null && $to !== null && $from > $to) {
    send_json(['error' => 'Start date cannot be later than end date.'], 400);
}

$sql = "SELECT DATE_FORMAT(a.att_date, '%Y-%m-%d') AS att_date,
               c.course_code, c.course_name, u.roll_number, u.full_name,
               a.status, COALESCE(a.remarks, '') AS remarks
        FROM rc_attendance a
        JOIN rc_courses c ON c.id = a.course_id
        JOIN rc_users u ON u.id = a.student_id
        WHERE 1 = 1";
$params = [];
if ($user['role'] === 'student') { $sql .= ' AND a.student_id = :sid'; $params[':sid'] = $user['id']; }
elseif ($user['role'] === 'teacher') { $sql .= ' AND c.teacher_id = :tid'; $params[':tid'] = $user['id']; }
if ($courseId !== null) { $sql .= ' AND a.course_id = :cid'; $params[':cid'] = $courseId; }
if ($from !== null)     { $sql .= ' AND a.att_date >= :dfrom'; $params[':dfrom'] = $from; }
if ($to !== null)       { $sql .= ' AND a.att_date <= :dto'; $params[':dto'] = $to; }
$sql .= ' ORDER BY a.att_date DESC, c.course_code ASC';

$rows = db_query_all($pdo, $sql, $params);
header('Content-Type: text/csv; charset=utf-8');
header('Content-Disposition: attachment; filename="rollcall-attendance.csv"');

echo implode(',', ['"Date"','"Course Code"','"Course Name"','"Roll Number"','"Student Name"','"Status"','"Remarks"']) . "\\r\\n";
foreach ($rows as $r) {
    echo implode(',', [
        csv_safe((string)$r['att_date']),
        csv_safe((string)$r['course_code']),
        csv_safe((string)$r['course_name']),
        csv_safe((string)($r['roll_number'] ?? '')),
        csv_safe((string)$r['full_name']),
        csv_safe((string)$r['status']),
        csv_safe((string)($r['remarks'] ?? '')),
    ]) . "\\r\\n";
}
`;

  const apiCoursesPhp = `<?php
declare(strict_types=1);
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/auth.php';

$user = require_auth();
$pdo = get_db_connection();
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    if ($user['role'] === 'student') {
        $rows = db_query_all($pdo,
            'SELECT c.id, c.course_code, c.course_name, c.department, c.semester, c.schedule_text, c.room, c.teacher_id, u.full_name AS teacher_name
             FROM rc_courses c JOIN rc_enrollments e ON e.course_id = c.id JOIN rc_users u ON u.id = c.teacher_id
             WHERE e.student_id = :sid ORDER BY c.course_code', [':sid' => $user['id']]);
    } elseif ($user['role'] === 'teacher') {
        $rows = db_query_all($pdo,
            'SELECT c.id, c.course_code, c.course_name, c.department, c.semester, c.schedule_text, c.room, c.teacher_id, u.full_name AS teacher_name
             FROM rc_courses c JOIN rc_users u ON u.id = c.teacher_id
             WHERE c.teacher_id = :tid ORDER BY c.course_code', [':tid' => $user['id']]);
    } else {
        $rows = db_query_all($pdo,
            'SELECT c.id, c.course_code, c.course_name, c.department, c.semester, c.schedule_text, c.room, c.teacher_id, u.full_name AS teacher_name
             FROM rc_courses c JOIN rc_users u ON u.id = c.teacher_id ORDER BY c.course_code');
    }
    if (!empty($_GET['include_students']) && $user['role'] !== 'student') {
        foreach ($rows as &$course) {
            $course['students'] = db_query_all($pdo,
                'SELECT u.id, u.full_name AS name, u.email, u.roll_number
                 FROM rc_enrollments e JOIN rc_users u ON u.id = e.student_id
                 WHERE e.course_id = :cid ORDER BY u.roll_number, u.full_name', [':cid' => $course['id']]);
        }
    }
    send_json(['courses' => $rows]);
}

if ($method === 'POST') {
    require_role(['admin']);
    $b = read_json_body();
    $code = strtoupper(trim((string)($b['course_code'] ?? '')));
    $name = trim((string)($b['course_name'] ?? ''));
    $dept = trim((string)($b['department'] ?? 'Computer Science'));
    $sem  = trim((string)($b['semester'] ?? 'Semester 4'));
    $sched = trim((string)($b['schedule_text'] ?? 'Mon / Wed · 10:00'));
    $room = trim((string)($b['room'] ?? 'Room 101'));
    $tid  = (int)($b['teacher_id'] ?? 0);
    if ($code === '' || $name === '' || $tid <= 0) send_json(['error' => 'Code, name, and teacher_id required.'], 400);

    try {
        db_exec($pdo,
            'INSERT INTO rc_courses (course_code, course_name, department, semester, schedule_text, room, teacher_id)
             VALUES (:code, :name, :dept, :sem, :sched, :room, :tid)',
            [':code' => $code, ':name' => $name, ':dept' => $dept, ':sem' => $sem, ':sched' => $sched, ':room' => $room, ':tid' => $tid]);
        $courseId = (int)$pdo->lastInsertId();
        db_exec($pdo, "INSERT IGNORE INTO rc_enrollments (course_id, student_id) SELECT :cid, id FROM rc_users WHERE role = 'STUDENT'", [':cid' => $courseId]);
        send_json(['created' => true, 'id' => $courseId], 201);
    } catch (PDOException $e) {
        send_json(['error' => 'Could not create course (code may already exist).'], 409);
    }
}

if ($method === 'DELETE') {
    require_role(['admin']);
    $cid = (int)($_GET['id'] ?? 0);
    if ($cid <= 0) send_json(['error' => 'Valid course id required.'], 400);
    db_exec($pdo, 'DELETE FROM rc_courses WHERE id = :id', [':id' => $cid]);
    send_json(['deleted' => true]);
}

send_json(['error' => 'Method not allowed'], 405);
`;

  const apiUsersPhp = `<?php
declare(strict_types=1);
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/auth.php';

$admin = require_role(['admin']);
$pdo = get_db_connection();
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $rows = db_query_all($pdo,
        "SELECT id, full_name AS name, email, LOWER(role) AS role, department, roll_number, semester,
                DATE_FORMAT(created_at, '%Y-%m-%d') AS created_at
         FROM rc_users ORDER BY role, full_name");
    send_json(['users' => $rows]);
}

if ($method === 'POST') {
    $b = read_json_body();
    $name = trim((string)($b['name'] ?? ''));
    $email = strtolower(trim((string)($b['email'] ?? '')));
    $password = (string)($b['password'] ?? '');
    $role = strtoupper(trim((string)($b['role'] ?? 'STUDENT')));
    $dept = trim((string)($b['department'] ?? 'Computer Science'));
    $roll = trim((string)($b['roll_number'] ?? ''));

    if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 4) {
        send_json(['error' => 'Valid name, email, and password (4+ chars) are required.'], 400);
    }
    if (!in_array($role, ['ADMIN', 'TEACHER', 'STUDENT'], true)) send_json(['error' => 'Invalid role.'], 400);

    $hash = password_hash($password, PASSWORD_BCRYPT);
    try {
        db_exec($pdo,
            'INSERT INTO rc_users (full_name, email, password_hash, role, department, roll_number)
             VALUES (:name, :email, :hash, :role, :dept, :roll)',
            [':name' => $name, ':email' => $email, ':hash' => $hash, ':role' => $role, ':dept' => $dept, ':roll' => $roll !== '' ? $roll : null]);
        if ($role === 'STUDENT') {
            $newId = (int)$pdo->lastInsertId();
            db_exec($pdo, 'INSERT IGNORE INTO rc_enrollments (course_id, student_id) SELECT id, :sid FROM rc_courses', [':sid' => $newId]);
        }
        send_json(['created' => true], 201);
    } catch (PDOException $e) {
        send_json(['error' => 'Could not create user (email may already exist).'], 409);
    }
}

if ($method === 'PATCH') {
    $b = read_json_body();
    $id = (int)($b['id'] ?? 0);
    if ($id <= 0) send_json(['error' => 'User id required.'], 400);
    if (array_key_exists('password', $b) && trim((string)$b['password']) !== '') {
        $pwd = (string)$b['password'];
        if (strlen($pwd) < 4) send_json(['error' => 'New password must be at least 4 characters.'], 400);
        $hash = password_hash($pwd, PASSWORD_BCRYPT);
        db_exec($pdo, 'UPDATE rc_users SET password_hash = :h WHERE id = :id', [':h' => $hash, ':id' => $id]);
    }
    if (isset($b['name']) && trim((string)$b['name']) !== '') {
        db_exec($pdo, 'UPDATE rc_users SET full_name = :n WHERE id = :id', [':n' => trim((string)$b['name']), ':id' => $id]);
    }
    if (isset($b['department']) && trim((string)$b['department']) !== '') {
        db_exec($pdo, 'UPDATE rc_users SET department = :d WHERE id = :id', [':d' => trim((string)$b['department']), ':id' => $id]);
    }
    if (array_key_exists('roll_number', $b)) {
        $roll = trim((string)$b['roll_number']);
        db_exec($pdo, 'UPDATE rc_users SET roll_number = :r WHERE id = :id', [':r' => $roll !== '' ? $roll : null, ':id' => $id]);
    }
    send_json(['updated' => true]);
}

if ($method === 'DELETE') {
    $id = (int)($_GET['id'] ?? 0);
    if ($id <= 0 || $id === (int)$admin['id']) send_json(['error' => 'Cannot delete this account.'], 400);
    $assigned = db_query_all($pdo, 'SELECT course_code FROM rc_courses WHERE teacher_id = :id', [':id' => $id]);
    if (count($assigned) > 0) {
        send_json(['error' => 'Reassign this teacher\\'s courses before deleting their account.'], 400);
    }
    $marked = db_query_all($pdo, 'SELECT COUNT(*) AS cnt FROM rc_attendance WHERE marked_by = :id', [':id' => $id]);
    if ((int)($marked[0]['cnt'] ?? 0) > 0) {
        send_json(['error' => 'This user has marked attendance records and cannot be deleted yet.'], 400);
    }
    try {
        db_exec($pdo, 'DELETE FROM rc_users WHERE id = :id', [':id' => $id]);
        send_json(['deleted' => true]);
    } catch (PDOException $e) {
        send_json(['error' => 'Cannot delete user because related records still reference this account.'], 409);
    }
}

send_json(['error' => 'Method not allowed'], 405);
`;

  const apiLeavesPhp = `<?php
declare(strict_types=1);
require_once __DIR__ . '/../config/db.php';
require_once __DIR__ . '/../config/auth.php';

$user = require_auth();
$pdo = get_db_connection();
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $sql = "SELECT l.id, l.student_id, u.full_name AS student_name, u.roll_number,
                   l.course_id, c.course_code, c.course_name,
                   DATE_FORMAT(l.start_date, '%Y-%m-%d') AS start_date,
                   DATE_FORMAT(l.end_date, '%Y-%m-%d') AS end_date,
                   l.reason, LOWER(l.status) AS status, l.review_note
            FROM rc_leaves l
            JOIN rc_users u ON u.id = l.student_id
            JOIN rc_courses c ON c.id = l.course_id
            WHERE 1 = 1";
    $params = [];
    if ($user['role'] === 'student') { $sql .= ' AND l.student_id = :sid'; $params[':sid'] = $user['id']; }
    elseif ($user['role'] === 'teacher') { $sql .= ' AND c.teacher_id = :tid'; $params[':tid'] = $user['id']; }
    $sql .= ' ORDER BY l.created_at DESC';
    send_json(['leaves' => db_query_all($pdo, $sql, $params)]);
}

if ($method === 'POST') {
    require_role(['student']);
    $body = read_json_body();
    $courseId = (int)($body['course_id'] ?? 0);
    $start = (string)($body['start_date'] ?? '');
    $end = (string)($body['end_date'] ?? '');
    $reason = substr(trim((string)($body['reason'] ?? '')), 0, 500);
    if ($courseId <= 0 || !is_valid_date($start) || !is_valid_date($end) || $reason === '' || $end < $start) {
        send_json(['error' => 'Course, valid date range, and reason are required.'], 400);
    }
    $enrolled = db_query_all($pdo, 'SELECT 1 FROM rc_enrollments WHERE course_id = :cid AND student_id = :sid', [':cid' => $courseId, ':sid' => $user['id']]);
    if (count($enrolled) === 0) {
        send_json(['error' => 'You can only request leave for courses you are enrolled in.'], 403);
    }
    db_exec($pdo,
        "INSERT INTO rc_leaves (student_id, course_id, start_date, end_date, reason, status)
         VALUES (:sid, :cid, :sd, :ed, :reason, 'PENDING')",
        [':sid' => $user['id'], ':cid' => $courseId, ':sd' => $start, ':ed' => $end, ':reason' => $reason]);
    send_json(['created' => true], 201);
}

if ($method === 'PATCH') {
    require_role(['admin', 'teacher']);
    $body = read_json_body();
    $leaveId = (int)($body['id'] ?? 0);
    $status = strtoupper(trim((string)($body['status'] ?? '')));
    $note = substr(trim((string)($body['review_note'] ?? '')), 0, 240);
    if ($leaveId <= 0 || !in_array($status, ['APPROVED', 'REJECTED'], true)) {
        send_json(['error' => 'Leave id and APPROVED/REJECTED status required.'], 400);
    }

    $found = db_query_all($pdo,
        "SELECT l.student_id, l.course_id, l.status, c.teacher_id,
                DATE_FORMAT(l.start_date, '%Y-%m-%d') AS sd,
                DATE_FORMAT(l.end_date, '%Y-%m-%d') AS ed,
                l.reason
         FROM rc_leaves l
         JOIN rc_courses c ON c.id = l.course_id
         WHERE l.id = :id", [':id' => $leaveId]);
    if (count($found) === 0) send_json(['error' => 'Leave not found.'], 404);
    $lv = $found[0];
    if ($user['role'] === 'teacher' && (int)$lv['teacher_id'] !== (int)$user['id']) {
        send_json(['error' => 'You can only review leave requests for your own courses.'], 403);
    }
    if ($lv['status'] !== 'PENDING') {
        send_json(['error' => 'This leave request has already been reviewed.'], 400);
    }

    $pdo->beginTransaction();
    $excusedDays = 0;
    try {
        db_exec($pdo,
            'UPDATE rc_leaves SET status = :st, reviewed_by = :rby, review_note = :note, updated_at = CURRENT_TIMESTAMP WHERE id = :id',
            [':st' => $status, ':rby' => $user['id'], ':note' => $note, ':id' => $leaveId]);

        if ($status === 'APPROVED') {
            $cur = new DateTimeImmutable($lv['sd']);
            $end = new DateTimeImmutable($lv['ed']);
            $upsertSql = 'INSERT INTO rc_attendance (course_id, student_id, att_date, status, remarks, marked_by)
                          VALUES (:cid, :sid, :adate, \'EXCUSED\', :rem, :mby)
                          ON DUPLICATE KEY UPDATE
                            status = \'EXCUSED\',
                            remarks = VALUES(remarks),
                            marked_by = VALUES(marked_by),
                            updated_at = CURRENT_TIMESTAMP';
            while ($cur <= $end && $excusedDays < 60) {
                $dow = (int)$cur->format('N');
                if ($dow < 6) {
                    db_exec($pdo, $upsertSql, [
                        ':cid'   => (int)$lv['course_id'],
                        ':sid'   => (int)$lv['student_id'],
                        ':adate' => $cur->format('Y-m-d'),
                        ':rem'   => substr('Approved leave: ' . $lv['reason'], 0, 200),
                        ':mby'   => $user['id'],
                    ]);
                    $excusedDays++;
                }
                $cur = $cur->modify('+1 day');
            }
        }
        $pdo->commit();
        send_json(['updated' => true, 'excused_days' => $excusedDays]);
    } catch (Throwable $e) {
        $pdo->rollBack();
        send_json(['error' => 'Could not update leave request.'], 500);
    }
}

send_json(['error' => 'Method not allowed'], 405);
`;

  const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>RollCall — Attendance Management System</title>
  <link rel="stylesheet" href="assets/styles.css" />
</head>
<body>
  <div id="login-view" class="login-page">
    <form id="login-form" class="login-card">
      <h1>RollCall</h1>
      <p class="subtitle">Attendance Management System · XAMPP + PHP (ams.sql)</p>
      <div id="login-error" class="error-box" hidden></div>
      <label for="email">Email Address</label>
      <input id="email" type="email" required placeholder="sanjay@gmail.com" />
      <label for="password">Password</label>
      <input id="password" type="password" required placeholder="Enter password" />
      <button type="submit" class="btn-primary">Sign In</button>
      <div class="hint-list">
        <button type="button" class="link-btn" data-fill="sanjay@gmail.com|sanjay">Admin: sanjay@gmail.com</button>
        <button type="button" class="link-btn" data-fill="prachi@gmail.com|prachi">Teacher: prachi@gmail.com</button>
        <button type="button" class="link-btn" data-fill="aysuh@gmail.com|ayush">Student: aysuh@gmail.com</button>
      </div>
    </form>
  </div>

  <div id="app-view" class="app-shell" hidden>
    <aside class="sidebar">
      <div>
        <div class="brand">RollCall</div>
        <nav id="sidebar-nav" class="nav-list"></nav>
      </div>
      <div class="profile-box">
        <div id="user-name" class="profile-name"></div>
        <div id="user-meta" class="profile-meta"></div>
        <button id="pwd-btn" class="btn-secondary full">Change Password</button>
        <button id="logout-btn" class="btn-secondary full">Sign Out</button>
      </div>
    </aside>
    <main class="main-area">
      <header class="topbar">
        <h2 id="page-title">Overview</h2>
        <span id="role-label" class="muted"></span>
      </header>
      <section id="content-root" class="content"></section>
    </main>
  </div>

  <script src="assets/app.js"></script>
</body>
</html>
`;

  const stylesCss = `:root {
  --bg: #f6f7f9;
  --surface: #ffffff;
  --border: #e4e7ec;
  --ink: #0f172a;
  --muted: #64748b;
  --accent: #1d4ed8;
  --present: #15803d;
  --absent: #b91c1c;
  --late: #b45309;
}
* { box-sizing: border-box; }
body { margin: 0; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; background: var(--bg); color: var(--ink); }
.login-page { min-height: 100vh; display: grid; place-items: center; padding: 24px; }
.login-card { width: 100%; max-width: 400px; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 32px; display: flex; flex-direction: column; gap: 12px; }
.login-card h1 { margin: 0; font-size: 26px; }
.subtitle { margin: 0 0 8px; color: var(--muted); font-size: 13px; }
label { font-size: 12.5px; font-weight: 600; color: #334155; }
input, select, textarea { width: 100%; padding: 9px 12px; border: 1px solid var(--border); border-radius: 6px; font-size: 14px; background: #fff; }
.btn-primary { background: var(--accent); color: #fff; border: none; border-radius: 6px; padding: 10px 16px; font-size: 13.5px; font-weight: 600; cursor: pointer; }
.btn-secondary { background: #fff; color: var(--ink); border: 1px solid var(--border); border-radius: 6px; padding: 8px 12px; font-size: 13px; cursor: pointer; }
.btn-danger { background: #fef2f2; color: var(--absent); border: 1px solid #fecaca; border-radius: 6px; padding: 6px 10px; font-size: 12px; cursor: pointer; }
.btn-ok { background: #f0fdf4; color: var(--present); border: 1px solid #bbf7d0; border-radius: 6px; padding: 6px 10px; font-size: 12px; cursor: pointer; }
.btn-secondary.full { width: 100%; margin-top: 8px; }
.link-btn { background: none; border: none; color: var(--accent); padding: 2px 0; text-align: left; font-size: 12.5px; cursor: pointer; }
.hint-list { display: flex; flex-direction: column; gap: 4px; margin-top: 8px; border-top: 1px solid var(--border); padding-top: 12px; }
.error-box { background: #fef2f2; color: var(--absent); border: 1px solid #fecaca; padding: 10px; border-radius: 6px; font-size: 13px; margin-bottom: 12px; }
.ok-box { background: #f0fdf4; color: var(--present); border: 1px solid #bbf7d0; padding: 10px; border-radius: 6px; font-size: 13px; margin-bottom: 12px; }
.app-shell { display: grid; grid-template-columns: 248px 1fr; min-height: 100vh; }
.sidebar { background: var(--surface); border-right: 1px solid var(--border); padding: 24px 16px; display: flex; flex-direction: column; justify-content: space-between; }
.brand { font-size: 20px; font-weight: 700; padding: 0 12px 20px; }
.nav-list { display: flex; flex-direction: column; gap: 4px; }
.nav-btn { background: transparent; border: none; text-align: left; padding: 10px 12px; border-radius: 6px; font-size: 14px; color: var(--muted); cursor: pointer; }
.nav-btn.active { background: #eff6ff; color: var(--accent); font-weight: 600; }
.profile-box { border-top: 1px solid var(--border); padding: 14px 12px 0; }
.profile-name { font-weight: 600; font-size: 14px; }
.profile-meta { font-size: 12px; color: var(--muted); margin-top: 2px; }
.main-area { display: flex; flex-direction: column; }
.topbar { background: var(--surface); border-bottom: 1px solid var(--border); padding: 16px 28px; display: flex; align-items: center; justify-content: space-between; }
.topbar h2 { margin: 0; font-size: 18px; }
.muted { color: var(--muted); font-size: 13px; }
.content { padding: 24px 28px; }
.panel { background: var(--surface); border: 1px solid var(--border); border-radius: 8px; padding: 20px; margin-bottom: 20px; }
.kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px; margin-bottom: 20px; }
.kpi-card { background: var(--surface); border: 1px solid var(--border); border-radius: 8px; padding: 16px 20px; }
.kpi-label { font-size: 12px; color: var(--muted); }
.kpi-value { font-size: 28px; font-weight: 700; margin-top: 6px; font-variant-numeric: tabular-nums; }
.form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin-bottom: 12px; }
table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
th, td { padding: 10px 12px; border-bottom: 1px solid var(--border); text-align: left; }
th { font-size: 12px; color: var(--muted); font-weight: 600; }
.status-present { color: var(--present); font-weight: 600; }
.status-absent { color: var(--absent); font-weight: 600; }
.status-late { color: var(--late); font-weight: 600; }
.status-excused { color: #475569; font-weight: 600; }
.row-actions { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
@media (max-width: 820px) { .app-shell { grid-template-columns: 1fr; } .sidebar { border-right: none; border-bottom: 1px solid var(--border); } }
`;

  const appJs = `let currentUser = null;
let currentTab = 'overview';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

async function api(path, options = {}) {
  const url = path.replace(/^\\/+/, '');
  const res = await fetch(url, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function showLogin() {
  document.getElementById('login-view').hidden = false;
  document.getElementById('app-view').hidden = true;
}

function showApp(user) {
  currentUser = user;
  document.getElementById('login-view').hidden = true;
  document.getElementById('app-view').hidden = false;
  document.getElementById('user-name').textContent = user.name;
  document.getElementById('user-meta').textContent = user.role + ' · ' + user.email;
  document.getElementById('role-label').textContent = 'Signed in as ' + user.role;

  const nav = document.getElementById('sidebar-nav');
  nav.replaceChildren();
  const tabs = [{ id: 'overview', label: 'Overview' }];
  if (user.role === 'admin' || user.role === 'teacher') tabs.push({ id: 'mark', label: 'Take Attendance' });
  tabs.push({ id: 'records', label: 'Attendance Records' });
  tabs.push({ id: 'courses', label: 'Courses' });
  tabs.push({ id: 'leaves', label: 'Leave Requests' });
  if (user.role === 'admin') tabs.push({ id: 'users', label: 'Users & Roles' });

  tabs.forEach((tab) => {
    const btn = el('button', 'nav-btn' + (currentTab === tab.id ? ' active' : ''), tab.label);
    btn.onclick = () => { currentTab = tab.id; showApp(currentUser); };
    nav.appendChild(btn);
  });
  document.getElementById('page-title').textContent = (tabs.find((t) => t.id === currentTab) || { label: 'Change Password' }).label;
  renderTab();
}

async function renderTab() {
  const root = document.getElementById('content-root');
  root.replaceChildren(el('p', 'muted', 'Loading...'));
  try {
    if (currentTab === 'overview') return await renderOverview(root);
    if (currentTab === 'mark') return await renderMarkAttendance(root);
    if (currentTab === 'records') return await renderRecords(root);
    if (currentTab === 'courses') return await renderCourses(root);
    if (currentTab === 'leaves') return await renderLeaves(root);
    if (currentTab === 'users') return await renderUsers(root);
    if (currentTab === 'password') return renderChangePassword(root);
  } catch (err) {
    root.replaceChildren(el('div', 'error-box', err.message));
  }
}

async function renderOverview(root) {
  const data = await api('/api/dashboard');
  root.replaceChildren();
  if (data.role === 'admin' && data.counts) {
    const grid = el('div', 'kpi-grid');
    [['Students', data.counts.students], ['Teachers', data.counts.teachers], ['Courses', data.counts.courses], ['Pending Leaves', data.counts.pending_leaves]].forEach(([l, v]) => {
      const card = el('div', 'kpi-card');
      card.append(el('div', 'kpi-label', l), el('div', 'kpi-value', v ?? 0));
      grid.appendChild(card);
    });
    root.appendChild(grid);
  }
  if (data.courses) {
    const panel = el('div', 'panel');
    panel.appendChild(el('h3', '', data.role === 'student' ? 'My Course Attendance' : 'Assigned Courses'));
    const table = el('table');
    const htr = el('tr');
    (data.role === 'student' ? ['Code', 'Course', 'Present', 'Absent', 'Excused', 'Rate'] : ['Code', 'Course', 'Schedule', 'Room', 'Students']).forEach((h) => htr.appendChild(el('th', '', h)));
    table.appendChild(el('thead')).appendChild(htr);
    const tbody = table.appendChild(el('tbody'));
    data.courses.forEach((c) => {
      const tr = el('tr');
      if (data.role === 'student') tr.append(el('td', '', c.course_code), el('td', '', c.course_name), el('td', '', c.present_count), el('td', '', c.absent_count), el('td', '', c.excused_count), el('td', '', (c.attendance_rate ?? 100) + '%'));
      else tr.append(el('td', '', c.course_code), el('td', '', c.course_name), el('td', '', c.schedule_text), el('td', '', c.room), el('td', '', c.student_count));
      tbody.appendChild(tr);
    });
    panel.appendChild(table);
    root.appendChild(panel);
  }
}

async function renderMarkAttendance(root) {
  const { courses } = await api('/api/courses?include_students=1');
  root.replaceChildren();
  const panel = el('div', 'panel');
  if (!courses.length) return root.appendChild(el('div', 'panel', 'No assigned courses found.'));

  const select = el('select');
  courses.forEach((c) => { const o = el('option', '', c.course_code + ' — ' + c.course_name); o.value = c.id; select.appendChild(o); });
  const dateInput = el('input'); dateInput.type = 'date'; dateInput.value = new Date().toISOString().slice(0, 10);
  const controls = el('div', 'form-grid');
  controls.append(select, dateInput);
  panel.appendChild(controls);

  const tableHost = el('div');
  const saveBtn = el('button', 'btn-primary', 'Save Attendance');
  const msg = el('p', 'muted');

  const buildRoster = () => {
    tableHost.replaceChildren();
    const course = courses.find((c) => String(c.id) === String(select.value)) || courses[0];
    const table = el('table');
    const tbody = table.appendChild(el('tbody'));
    const rows = (course.students || []).map((s) => {
      const tr = el('tr');
      const statusSel = el('select');
      ['present', 'absent', 'late', 'excused'].forEach((st) => {
        const o = el('option', '', st[0].toUpperCase() + st.slice(1)); o.value = st; statusSel.appendChild(o);
      });
      const note = el('input'); note.placeholder = 'Remarks...';
      tr.append(el('td', '', s.roll_number || '-'), el('td', '', s.name), el('td'), el('td'));
      tr.children[2].appendChild(statusSel);
      tr.children[3].appendChild(note);
      tbody.appendChild(tr);
      return { student_id: s.id, statusSel, note };
    });
    tableHost.appendChild(table);
    saveBtn.onclick = async () => {
      msg.textContent = 'Saving...';
      try {
        const res = await api('/api/attendance', { method: 'POST', body: JSON.stringify({ course_id: Number(course.id), date: dateInput.value, entries: rows.map((r) => ({ student_id: r.student_id, status: r.statusSel.value, remarks: r.note.value })) }) });
        msg.textContent = 'Saved ' + res.saved + ' records to MySQL (ams).';
      } catch (e) { msg.textContent = e.message; }
    };
  };
  select.onchange = buildRoster;
  buildRoster();
  const actionWrap = el('div', 'row-actions');
  actionWrap.style.marginTop = '12px';
  actionWrap.appendChild(saveBtn);
  panel.append(tableHost, actionWrap, msg);
  root.appendChild(panel);
}

async function renderRecords(root) {
  root.replaceChildren();
  const filterPanel = el('div', 'panel');
  const fromInput = el('input'); fromInput.type = 'date';
  const toInput = el('input'); toInput.type = 'date';
  const applyBtn = el('button', 'btn-primary', 'Filter Range');
  const csvBtn = el('a', 'btn-secondary', 'Download CSV');
  csvBtn.style.textDecoration = 'none';
  csvBtn.href = 'api/export';
  const row = el('div', 'row-actions');
  row.append(el('span', 'muted', 'From:'), fromInput, el('span', 'muted', 'To:'), toInput, applyBtn, csvBtn);
  filterPanel.appendChild(row);
  const tableHost = el('div', 'panel');
  root.append(filterPanel, tableHost);

  const load = async () => {
    const qs = new URLSearchParams();
    if (fromInput.value) qs.set('from', fromInput.value);
    if (toInput.value) qs.set('to', toInput.value);
    csvBtn.href = 'api/export' + (qs.toString() ? '?' + qs.toString() : '');
    try {
      const { records } = await api('api/attendance' + (qs.toString() ? '?' + qs.toString() : ''));
      const table = el('table');
      const htr = el('tr');
      ['Date', 'Course', 'Student', 'Roll No', 'Status', 'Remarks'].forEach((h) => htr.appendChild(el('th', '', h)));
      table.appendChild(el('thead')).appendChild(htr);
      const tbody = table.appendChild(el('tbody'));
      records.forEach((r) => {
        const tr = el('tr');
        tr.append(el('td', '', r.att_date), el('td', '', r.course_code), el('td', '', r.student_name), el('td', '', r.roll_number || '-'), el('td', 'status-' + r.status, r.status.toUpperCase()), el('td', '', r.remarks || '—'));
        tbody.appendChild(tr);
      });
      tableHost.replaceChildren(table);
    } catch (err) {
      tableHost.replaceChildren(el('div', 'error-box', err.message));
    }
  };
  applyBtn.onclick = load;
  await load();
}

async function renderCourses(root) {
  root.replaceChildren();
  const feedback = el('div');
  if (currentUser.role === 'admin') {
    const { users } = await api('api/users');
    const teachers = users.filter((u) => u.role === 'teacher');
    const form = el('form', 'panel');
    form.appendChild(el('h3', '', 'Add Course'));
    const code = el('input'); code.placeholder = 'Code (e.g. CS312)'; code.required = true;
    const name = el('input'); name.placeholder = 'Course Name'; name.required = true;
    const sched = el('input'); sched.placeholder = 'Schedule (e.g. Mon / Wed · 10:00)';
    const room = el('input'); room.placeholder = 'Room (e.g. Hall B-201)';
    const tSel = el('select');
    teachers.forEach((t) => { const o = el('option', '', t.name + ' (' + t.email + ')'); o.value = t.id; tSel.appendChild(o); });
    const grid = el('div', 'form-grid'); grid.append(code, name, sched, room, tSel);
    const btn = el('button', 'btn-primary', 'Create Course');
    form.append(grid, btn);
    form.onsubmit = async (e) => {
      e.preventDefault();
      try {
        await api('api/courses', {
          method: 'POST',
          body: JSON.stringify({ course_code: code.value.trim(), course_name: name.value.trim(), schedule_text: sched.value.trim() || 'Mon / Wed · 10:00', room: room.value.trim() || 'Room 101', teacher_id: Number(tSel.value) }),
        });
        renderCourses(root);
      } catch (err) {
        feedback.className = 'error-box'; feedback.textContent = err.message;
      }
    };
    root.append(feedback, form);
  }
  const { courses } = await api('api/courses');
  const panel = el('div', 'panel');
  const table = el('table');
  const htr = el('tr');
  const headers = ['Code', 'Course', 'Teacher', 'Schedule', 'Room'];
  if (currentUser.role === 'admin') headers.push('Action');
  headers.forEach((h) => htr.appendChild(el('th', '', h)));
  table.appendChild(el('thead')).appendChild(htr);
  const tbody = table.appendChild(el('tbody'));
  courses.forEach((c) => {
    const tr = el('tr');
    tr.append(el('td', '', c.course_code), el('td', '', c.course_name), el('td', '', c.teacher_name), el('td', '', c.schedule_text), el('td', '', c.room));
    if (currentUser.role === 'admin') {
      const td = el('td');
      const del = el('button', 'btn-danger', 'Delete');
      del.onclick = async () => { await api('api/courses?id=' + c.id, { method: 'DELETE' }); renderCourses(root); };
      td.appendChild(del); tr.appendChild(td);
    }
    tbody.appendChild(tr);
  });
  panel.appendChild(table);
  root.appendChild(panel);
}

async function renderLeaves(root) {
  root.replaceChildren();
  if (currentUser.role === 'student') {
    const { courses } = await api('/api/courses');
    const form = el('form', 'panel');
    form.appendChild(el('h3', '', 'Submit Leave Request'));
    const cSel = el('select'); courses.forEach((c) => { const o = el('option', '', c.course_code + ' — ' + c.course_name); o.value = c.id; cSel.appendChild(o); });
    const sDate = el('input'); sDate.type = 'date'; sDate.required = true;
    const eDate = el('input'); eDate.type = 'date'; eDate.required = true;
    const reason = el('input'); reason.placeholder = 'Reason for leave...'; reason.required = true;
    const grid = el('div', 'form-grid'); grid.append(cSel, sDate, eDate, reason);
    const submit = el('button', 'btn-primary', 'Submit Request');
    form.append(grid, submit);
    form.onsubmit = async (e) => {
      e.preventDefault();
      await api('/api/leaves', { method: 'POST', body: JSON.stringify({ course_id: Number(cSel.value), start_date: sDate.value, end_date: eDate.value, reason: reason.value }) });
      renderLeaves(root);
    };
    root.appendChild(form);
  }
  const { leaves } = await api('/api/leaves');
  const panel = el('div', 'panel');
  const table = el('table');
  const htr = el('tr');
  const headers = ['Student', 'Course', 'Dates', 'Reason', 'Status'];
  if (currentUser.role !== 'student') headers.push('Review');
  headers.forEach((h) => htr.appendChild(el('th', '', h)));
  table.appendChild(el('thead')).appendChild(htr);
  const tbody = table.appendChild(el('tbody'));
  leaves.forEach((l) => {
    const tr = el('tr');
    tr.append(el('td', '', l.student_name), el('td', '', l.course_code), el('td', '', l.start_date + ' to ' + l.end_date), el('td', '', l.reason), el('td', '', l.status.toUpperCase()));
    if (currentUser.role !== 'student') {
      const td = el('td', 'row-actions');
      if (l.status === 'pending') {
        const okBtn = el('button', 'btn-ok', 'Approve');
        const noBtn = el('button', 'btn-danger', 'Reject');
        okBtn.onclick = async () => { await api('/api/leaves', { method: 'PATCH', body: JSON.stringify({ id: Number(l.id), status: 'APPROVED' }) }); renderLeaves(root); };
        noBtn.onclick = async () => { await api('/api/leaves', { method: 'PATCH', body: JSON.stringify({ id: Number(l.id), status: 'REJECTED' }) }); renderLeaves(root); };
        td.append(okBtn, noBtn);
      } else { td.textContent = 'Reviewed'; }
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  });
  panel.appendChild(table);
  root.appendChild(panel);
}

async function renderUsers(root) {
  root.replaceChildren();
  const feedback = el('div');
  const form = el('form', 'panel');
  form.appendChild(el('h3', '', 'Create User Account'));
  const name = el('input'); name.placeholder = 'Full Name'; name.required = true;
  const email = el('input'); email.type = 'email'; email.placeholder = 'Email'; email.required = true;
  const pass = el('input'); pass.type = 'password'; pass.placeholder = 'Password'; pass.required = true;
  const role = el('select'); ['student', 'teacher', 'admin'].forEach((r) => { const o = el('option', '', r.toUpperCase()); o.value = r; role.appendChild(o); });
  const roll = el('input'); roll.placeholder = 'Roll No (students)';
  const grid = el('div', 'form-grid'); grid.append(name, email, pass, role, roll);
  const btn = el('button', 'btn-primary', 'Add User');
  form.append(grid, btn);
  form.onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api('/api/users', { method: 'POST', body: JSON.stringify({ name: name.value, email: email.value, password: pass.value, role: role.value, roll_number: roll.value }) });
      renderUsers(root);
    } catch (err) {
      feedback.className = 'error-box'; feedback.textContent = err.message;
    }
  };
  root.append(feedback, form);

  const editHost = el('div');
  root.appendChild(editHost);

  const { users } = await api('/api/users');
  const panel = el('div', 'panel');
  const table = el('table');
  const htr = el('tr');
  ['Name', 'Email', 'Role', 'Roll No', 'Action'].forEach((h) => htr.appendChild(el('th', '', h)));
  table.appendChild(el('thead')).appendChild(htr);
  const tbody = table.appendChild(el('tbody'));
  users.forEach((u) => {
    const tr = el('tr');
    tr.append(el('td', '', u.name), el('td', '', u.email), el('td', '', u.role.toUpperCase()), el('td', '', u.roll_number || '-'));
    const td = el('td', 'row-actions');
    const editBtn = el('button', 'btn-secondary', 'Edit');
    editBtn.onclick = () => {
      const eForm = el('form', 'panel');
      eForm.appendChild(el('h3', '', 'Edit ' + u.email));
      const eName = el('input'); eName.value = u.name; eName.required = true;
      const ePwd = el('input'); ePwd.type = 'password'; ePwd.placeholder = 'New password (optional)';
      const save = el('button', 'btn-primary', 'Save');
      const cancel = el('button', 'btn-secondary', 'Cancel'); cancel.type = 'button';
      cancel.onclick = () => editHost.replaceChildren();
      const row = el('div', 'form-grid'); row.append(eName, ePwd);
      const actions = el('div', 'row-actions'); actions.append(save, cancel);
      eForm.append(row, actions);
      eForm.onsubmit = async (ev) => {
        ev.preventDefault();
        try {
          const payload = { id: Number(u.id), name: eName.value.trim() };
          if (ePwd.value.trim() !== '') payload.password = ePwd.value.trim();
          await api('api/users', { method: 'PATCH', body: JSON.stringify(payload) });
          renderUsers(root);
        } catch (err) {
          feedback.className = 'error-box'; feedback.textContent = err.message;
        }
      };
      editHost.replaceChildren(eForm);
    };
    td.appendChild(editBtn);
    if (String(u.id) !== String(currentUser.id)) {
      const del = el('button', 'btn-danger', 'Delete');
      del.onclick = async () => {
        try {
          await api('/api/users?id=' + u.id, { method: 'DELETE' });
          renderUsers(root);
        } catch (err) {
          feedback.className = 'error-box'; feedback.textContent = err.message;
        }
      };
      td.appendChild(del);
    } else {
      td.appendChild(el('span', 'muted', 'Current'));
    }
    tr.appendChild(td);
    tbody.appendChild(tr);
  });
  panel.appendChild(table);
  root.appendChild(panel);
}

function renderChangePassword(root) {
  const form = el('form', 'panel');
  form.style.maxWidth = '420px';
  const cur = el('input'); cur.type = 'password'; cur.placeholder = 'Current password'; cur.required = true;
  const nxt = el('input'); nxt.type = 'password'; nxt.placeholder = 'New password (4+ chars)'; nxt.required = true;
  const msg = el('div');
  const btn = el('button', 'btn-primary', 'Update Password');
  form.append(el('h3', '', 'Change Password'), el('label', '', 'Current Password'), cur, el('label', '', 'New Password'), nxt, btn, msg);
  form.onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api('/api/password', { method: 'POST', body: JSON.stringify({ current_password: cur.value, new_password: nxt.value }) });
      msg.className = 'ok-box'; msg.textContent = 'Password updated.';
      cur.value = ''; nxt.value = '';
    } catch (err) { msg.className = 'error-box'; msg.textContent = err.message; }
  };
  root.replaceChildren(form);
}

document.querySelectorAll('[data-fill]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const [email, pass] = btn.dataset.fill.split('|');
    document.getElementById('email').value = email;
    document.getElementById('password').value = pass;
  });
});

document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errBox = document.getElementById('login-error'); errBox.hidden = true;
  try {
    const { user } = await api('/api/login', { method: 'POST', body: JSON.stringify({ email: document.getElementById('email').value.trim(), password: document.getElementById('password').value }) });
    showApp(user);
  } catch (err) { errBox.textContent = err.message; errBox.hidden = false; }
});

document.getElementById('pwd-btn').addEventListener('click', () => { currentTab = 'password'; showApp(currentUser); });
document.getElementById('logout-btn').addEventListener('click', async () => { await api('/api/logout', { method: 'POST' }).catch(() => {}); showLogin(); });
api('/api/me').then(({ user }) => showApp(user)).catch(showLogin);
`;

  return [
    { path: 'README.md', language: 'markdown', description: 'Complete XAMPP (Apache + MySQL/phpMyAdmin) + VS Code setup guide', content: readme },
    { path: 'sql/ams.sql', language: 'sql', description: 'XAMPP MySQL/MariaDB database file (ams) with tables, view, and seed data', content: amsSql },
    { path: 'config/db.php', language: 'php', description: 'PHP PDO MySQL connection helper and prepared statement wrappers', content: dbPhp },
    { path: 'config/auth.php', language: 'php', description: 'Secure PHP session initialization, JSON helpers, and role guards', content: authPhp },
    { path: 'setup_passwords.php', language: 'php', description: 'CLI script hashing initial passwords with PASSWORD_BCRYPT into MySQL', content: setupPasswordsPhp },
    { path: 'public/router.php', language: 'php', description: 'Router for PHP built-in localhost server (port 8000)', content: routerPhp },
    { path: '.htaccess', language: 'apache', description: 'Apache rewrite rules for running directly inside XAMPP htdocs', content: htaccess },
    { path: 'api/login.php', language: 'php', description: 'POST login verifying bcrypt password hashes', content: apiLoginPhp },
    { path: 'api/logout.php', language: 'php', description: 'POST logout destroying server session', content: apiLogoutPhp },
    { path: 'api/me.php', language: 'php', description: 'GET authenticated user profile', content: apiMePhp },
    { path: 'api/password.php', language: 'php', description: 'POST/PATCH self-service password change endpoint', content: apiPasswordPhp },
    { path: 'api/dashboard.php', language: 'php', description: 'GET role-scoped dashboard summary from MySQL (ams)', content: apiDashboardPhp },
    { path: 'api/attendance.php', language: 'php', description: 'GET date-range ledger & POST bulk ON DUPLICATE KEY upsert', content: apiAttendancePhp },
    { path: 'api/export.php', language: 'php', description: 'GET CSV attendance export with formula neutralization', content: apiExportPhp },
    { path: 'api/courses.php', language: 'php', description: 'GET, POST create, and DELETE courses in MySQL (ams)', content: apiCoursesPhp },
    { path: 'api/users.php', language: 'php', description: 'Admin CRUD & password reset for users in MySQL (ams)', content: apiUsersPhp },
    { path: 'api/leaves.php', language: 'php', description: 'Leave requests with auto-EXCUSED attendance sync on approval', content: apiLeavesPhp },
    { path: 'public/index.html', language: 'html', description: 'Standalone HTML5 dashboard and login page', content: indexHtml },
    { path: 'public/assets/styles.css', language: 'css', description: 'Clean institutional CSS stylesheet', content: stylesCss },
    { path: 'public/assets/app.js', language: 'javascript', description: 'Full vanilla JS client with inline edit, leave reviews, CSV & password change', content: appJs },
    { path: '.env.example', language: 'env', description: 'Environment template for XAMPP MySQL credentials', content: envExample },
    { path: '.vscode/tasks.json', language: 'json', description: 'VS Code task to launch PHP server on localhost:8000', content: vscodeTasks },
    { path: '.vscode/launch.json', language: 'json', description: 'VS Code launch config opening http://localhost:8000', content: vscodeLaunch },
  ];
}
