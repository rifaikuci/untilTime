<?php
/**
 * Database Configuration
 * Veritabanı bağlantı ayarları
 */

// PDO Bağlantısı (Önerilen)
define('DB_HOST', 'localhost');
define('DB_USER', 'root');
define('DB_PASS', '');
define('DB_NAME', 'untiltime');
define('DB_PORT', 3306);

try {
    // PDO ile bağlantı
    $dsn = "mysql:host=" . DB_HOST . ";port=" . DB_PORT . ";dbname=" . DB_NAME . ";charset=utf8mb4";
    $db = new PDO($dsn, DB_USER, DB_PASS, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
} catch (PDOException $e) {
    die(json_encode([
        'success' => false,
        'error' => 'Veritabanı bağlantı hatası: ' . $e->getMessage()
    ]));
}

// API Response helper
function apiResponse($success, $data = null, $message = null) {
    $response = [
        'success' => (bool)$success,
    ];

    if ($message) $response['message'] = $message;
    if ($data) $response['data'] = $data;

    return json_encode($response);
}

// Validation helper
function validateRequired($fields, $data) {
    $errors = [];
    foreach ($fields as $field) {
        if (!isset($data[$field]) || empty(trim((string)$data[$field]))) {
            $errors[] = ucfirst(str_replace('_', ' ', $field)) . " zorunludur.";
        }
    }
    return $errors;
}

?>

