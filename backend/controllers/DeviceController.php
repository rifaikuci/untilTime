<?php
/**
 * Device Controller
 *
 * Cihaz kayıt ve doğrulama işlemlerini yönetir.
 */

class DeviceController {
    private PDO $db;

    public function __construct(PDO $db) {
        $this->db = $db;
    }

    /**
     * Cihazı kontrol et / kayıt et
     * Cihaz yoksa oluştur, varsa bilgilerini güncelle ve döndür.
     */
    public function deviceControl(array $deviceHeaders): array {
        $deviceId = $deviceHeaders['deviceId'];

        if (empty($deviceId)) {
            return ['error' => 'Device ID gereklidir.'];
        }

        // Cihaz var mı kontrol et
        $stmt = $this->db->prepare("
            SELECT id, device_id, app_version, platform, platform_version,
                   brand_model, ip_address, mac_address, created_at, updated_at
            FROM devices
            WHERE device_id = :deviceId
            LIMIT 1
        ");
        $stmt->execute(['deviceId' => $deviceId]);
        $device = $stmt->fetch();

        if ($device) {
            // Mevcut cihaz - bilgileri güncelle
            $updateStmt = $this->db->prepare("
                UPDATE devices SET
                    app_version = :appVersion,
                    user_agent = :userAgent,
                    platform = :platform,
                    platform_version = :platformVersion,
                    brand_model = :brandModel,
                    ip_address = :ip,
                    mac_address = :macAddress,
                    last_login_at = NOW(),
                    updated_at = NOW()
                WHERE device_id = :deviceId
            ");
            $updateStmt->execute([
                'appVersion'      => $deviceHeaders['appVersion'],
                'userAgent'       => $deviceHeaders['userAgent'],
                'platform'        => $deviceHeaders['platform'],
                'platformVersion' => $deviceHeaders['platformVersion'],
                'brandModel'      => $deviceHeaders['brandModel'],
                'ip'              => $deviceHeaders['ip'],
                'macAddress'      => $deviceHeaders['macAddress'],
                'deviceId'        => $deviceId,
            ]);

            return [
                'id'       => $device['id'],
                'deviceId' => $device['device_id'],
                'platform' => $device['platform'],
                'isNew'    => false,
            ];
        } else {
            // Yeni cihaz - kayıt et
            $insertStmt = $this->db->prepare("
                INSERT INTO devices (
                    device_id, app_version, user_agent, platform,
                    platform_version, brand_model, ip_address, mac_address,
                    created_at, updated_at, last_login_at
                ) VALUES (
                    :deviceId, :appVersion, :userAgent, :platform,
                    :platformVersion, :brandModel, :ip, :macAddress,
                    NOW(), NOW(), NOW()
                )
            ");
            $insertStmt->execute([
                'deviceId'        => $deviceId,
                'appVersion'      => $deviceHeaders['appVersion'],
                'userAgent'       => $deviceHeaders['userAgent'],
                'platform'        => $deviceHeaders['platform'],
                'platformVersion' => $deviceHeaders['platformVersion'],
                'brandModel'      => $deviceHeaders['brandModel'],
                'ip'              => $deviceHeaders['ip'],
                'macAddress'      => $deviceHeaders['macAddress'],
            ]);

            $newId = $this->db->lastInsertId();

            return [
                'id'       => $newId,
                'deviceId' => $deviceId,
                'platform' => $deviceHeaders['platform'],
                'isNew'    => true,
            ];
        }
    }
}

