<?php
/**
 * UntilTime API - Ana Giriş Noktası (Router)
 *
 * Tüm API istekleri bu dosyadan yönlendirilir.
 * İstekler JSON POST body içindeki "method" alanına göre yönlendirilir.
 */

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, device-id, app-version, user-agent, device-key, platform, platform-version, brand-model, X-Forwarded-For, mac-address');

// OPTIONS isteğini hemen yanıtla (CORS preflight)
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Hata yönetimi
set_error_handler(function ($severity, $message, $file, $line) {
    throw new ErrorException($message, 0, $severity, $file, $line);
});

try {
    // Autoload
    require_once __DIR__ . '/config/database.php';
    require_once __DIR__ . '/middleware/DeviceAuth.php';
    require_once __DIR__ . '/controllers/DeviceController.php';
    require_once __DIR__ . '/controllers/RoutineController.php';
    require_once __DIR__ . '/controllers/RoutineTimesController.php';

    // JSON body'yi oku
    $rawInput = file_get_contents('php://input');
    $requestData = json_decode($rawInput, true);

    if (!$requestData || !isset($requestData['method'])) {
        sendResponse(['error' => 'Geçersiz istek. "method" alanı gereklidir.'], 400);
    }

    $method = $requestData['method'];

    // Device bilgilerini al (header'dan)
    $deviceAuth = new DeviceAuth();
    $deviceHeaders = $deviceAuth->getDeviceHeaders();

    // Controller'ları oluştur
    $db = Database::getInstance()->getConnection();
    $deviceController = new DeviceController($db);
    $routineController = new RoutineController($db);
    $routineTimesController = new RoutineTimesController($db);

    // Method yönlendirme
    switch ($method) {
        // ─── Cihaz İşlemleri ───
        case 'deviceControl':
            $result = $deviceController->deviceControl($deviceHeaders);
            sendResponse($result);
            break;

        // ─── Rutin İşlemleri ───
        case 'saveRoutines':
            $deviceInfo = $deviceController->deviceControl($deviceHeaders);
            $result = $routineController->saveRoutine(
                $deviceInfo['id'],
                $requestData['title'] ?? '',
                $requestData['isMainPage'] ?? 1
            );
            sendResponse($result);
            break;

        case 'getRoutines':
            $result = $routineController->getRoutines(
                $requestData['deviceId'] ?? 0
            );
            sendResponse($result);
            break;

        case 'getRoutinesMainPage':
            $result = $routineController->getRoutinesMainPage(
                $requestData['deviceId'] ?? 0
            );
            sendResponse($result);
            break;

        case 'getRoutineId':
            $result = $routineController->getRoutineById(
                $requestData['routineId'] ?? 0
            );
            sendResponse($result);
            break;

        case 'updateRoutine':
            $result = $routineController->updateRoutine(
                $requestData['routineId'] ?? 0,
                $requestData['title'] ?? '',
                $requestData['isMainPage'] ?? 1
            );
            sendResponse($result);
            break;

        case 'updateRoutineMainPage':
            $result = $routineController->updateRoutineMainPage(
                $requestData['routineId'] ?? 0
            );
            sendResponse($result);
            break;

        case 'deleteRoutine':
            $result = $routineController->deleteRoutine(
                $requestData['routineId'] ?? 0,
                $requestData['deviceId'] ?? 0
            );
            sendResponse($result);
            break;

        // ─── Rutin Zaman İşlemleri ───
        case 'startRoutineTimes':
            $result = $routineTimesController->startRoutineTimes(
                $requestData['routineId'] ?? 0,
                $requestData['deviceId'] ?? 0
            );
            sendResponse($result);
            break;

        case 'finishRoutineTimes':
            $result = $routineTimesController->finishRoutineTimes(
                $requestData['routineId'] ?? 0,
                $requestData['deviceId'] ?? 0,
                $requestData['routineTimesId'] ?? 0
            );
            sendResponse($result);
            break;

        case 'getRoutineTimes':
            $result = $routineTimesController->getRoutineTimes(
                $requestData['routineId'] ?? 0,
                $requestData['timeType'] ?? 'DAILY'
            );
            sendResponse($result);
            break;

        default:
            sendResponse(['error' => "Bilinmeyen method: {$method}"], 404);
            break;
    }

} catch (Exception $e) {
    error_log("API Error: " . $e->getMessage());
    sendResponse([
        'error' => 'Sunucu hatası oluştu.',
        'message' => $e->getMessage()
    ], 500);
}

/**
 * JSON yanıt gönder
 */
function sendResponse($data, int $statusCode = 200): void {
    http_response_code($statusCode);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    exit();
}

