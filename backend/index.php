<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, device-id, app-version, user-agent, device-key, platform, platform-version, brand-model, X-Forwarded-For, mac-address, push-token, notifications-enabled');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// ─── Veritabanı Bağlantınız (Kendi ayarlarınıza göre güncelleyin) ───
$host = 'localhost';
$dbName = 'untiltime_db';
$username = 'root'; // Kendi cpanel / db kullanıcınız
$password = '';     // Kendi şifreniz
$charset = 'utf8mb4';

try {
    $db = new PDO("mysql:host={$host};dbname={$dbName};charset={$charset}", $username, $password);
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $db->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
} catch (PDOException $e) {
    die(json_encode(['error' => 'Veritabanı bağlantısı kurulamadı.']));
}

// ─── Header'dan Cihaz Verilerini Al ───
$headers = function_exists('getallheaders') ? getallheaders() : [];
$normalizedHeaders = [];
foreach ($headers as $key => $value) {
    $normalizedHeaders[strtolower($key)] = $value;
}

$deviceId = $normalizedHeaders['device-id'] ?? '';
$appVersion = $normalizedHeaders['app-version'] ?? '';
$userAgent = $normalizedHeaders['user-agent'] ?? '';
$platform = $normalizedHeaders['platform'] ?? '';
$platformVersion = $normalizedHeaders['platform-version'] ?? '';
$brandModel = $normalizedHeaders['brand-model'] ?? '';
$ip = $_SERVER['REMOTE_ADDR'] ?? '';
$macAddress = $normalizedHeaders['mac-address'] ?? '';
$pushToken = $normalizedHeaders['push-token'] ?? null;
$notificationsEnabled = isset($normalizedHeaders['notifications-enabled']) ? (int) $normalizedHeaders['notifications-enabled'] : 1;

// ─── JSON POST / GET İsteğini Oku ───
$json_data = file_get_contents('php://input');
$requestData = json_decode($json_data, true);

// Body'de (veya GET'de) method varsa oku
$method = $requestData['method'] ?? $_GET['method'] ?? null;

// ==========================================
// YÖNLENDİRMELER (Includes)
// ==========================================

// 1. Cihaz İşlemleri (deviceControl)
if ($method == "deviceControl") {
    require_once 'devices/index.php';
    exit();
}

// 2. Diğer tüm işlemler için Cihazın Veritabanı ID'sine ihtiyacımız var:
function getDeviceDbId($db, $deviceId) {
    if (empty($deviceId)) return 0;
    $stmt = $db->prepare("SELECT id FROM devices WHERE deviceId = :deviceId LIMIT 1");
    $stmt->execute(['deviceId' => $deviceId]);
    $res = $stmt->fetch();
    return $res ? $res['id'] : 0;
}
$deviceDbId = getDeviceDbId($db, $deviceId);

// 3. Rutin ve Süre İşlemleri
$routineMethods = [
    "saveRoutines", "getRoutines", "getRoutinesMainPage", "getRoutineId",
    "updateRoutine", "updateRoutineMainPage", "deleteRoutine", "startRoutineTimes",
    "finishRoutineTimes", "getRoutineTimes", "getRoutineStats", "updateDailyGoal"
];

if (in_array($method, $routineMethods)) {
    require_once 'routines/index.php';
    exit();
}

// ──────────────────────────────────────────
// Method bulunamazsa dönecek cevap
// ──────────────────────────────────────────
echo json_encode(['error' => 'Geçersiz method belirtildi veya method bulunamadı.']);
?>
