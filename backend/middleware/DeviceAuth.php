<?php
/**
 * Device Authentication Middleware
 *
 * HTTP header'lardan cihaz bilgilerini çıkarır ve doğrular.
 */

class DeviceAuth {

    /**
     * Header'lardan cihaz bilgilerini al
     */
    public function getDeviceHeaders(): array {
        $headers = $this->getAllHeaders();

        return [
            'deviceId'        => $headers['device-id'] ?? $headers['Device-Id'] ?? '',
            'appVersion'      => $headers['app-version'] ?? $headers['App-Version'] ?? '',
            'userAgent'       => $headers['user-agent'] ?? $headers['User-Agent'] ?? '',
            'deviceKey'       => $headers['device-key'] ?? $headers['Device-Key'] ?? '',
            'platform'        => $headers['platform'] ?? $headers['Platform'] ?? '',
            'platformVersion' => $headers['platform-version'] ?? $headers['Platform-Version'] ?? '',
            'brandModel'      => $headers['brand-model'] ?? $headers['Brand-Model'] ?? '',
            'ip'              => $this->getClientIp($headers),
            'macAddress'      => $headers['mac-address'] ?? $headers['Mac-Address'] ?? '',
        ];
    }

    /**
     * Cihaz bilgilerinin geçerliliğini kontrol et
     */
    public function validateDevice(): bool {
        $headers = $this->getDeviceHeaders();
        return !empty($headers['deviceId']);
    }

    /**
     * İstemci IP adresini al
     */
    private function getClientIp(array $headers): string {
        if (!empty($headers['X-Forwarded-For'])) {
            $ips = explode(',', $headers['X-Forwarded-For']);
            return trim($ips[0]);
        }

        if (!empty($headers['x-forwarded-for'])) {
            $ips = explode(',', $headers['x-forwarded-for']);
            return trim($ips[0]);
        }

        return $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    }

    /**
     * Tüm HTTP header'larını al (Apache/Nginx uyumlu)
     */
    private function getAllHeaders(): array {
        if (function_exists('getallheaders')) {
            $headers = getallheaders();
            // Küçük harfli anahtarlar da ekle
            $normalized = [];
            foreach ($headers as $key => $value) {
                $normalized[$key] = $value;
                $normalized[strtolower($key)] = $value;
            }
            return $normalized;
        }

        // getallheaders yoksa $_SERVER'dan çıkar
        $headers = [];
        foreach ($_SERVER as $key => $value) {
            if (strpos($key, 'HTTP_') === 0) {
                $headerKey = str_replace('_', '-', strtolower(substr($key, 5)));
                $headers[$headerKey] = $value;
            }
        }
        return $headers;
    }
}

