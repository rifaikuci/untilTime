<?php
/**
 * RoutineTimes Controller
 *
 * Rutin zamanlama işlemlerini yönetir (başlat, durdur, raporla).
 */

class RoutineTimesController {
    private PDO $db;

    public function __construct(PDO $db) {
        $this->db = $db;
    }

    /**
     * Rutin zamanlayıcısını başlat
     */
    public function startRoutineTimes(int $routineId, int $deviceId): array {
        try {
            // Zaten aktif bir zamanlayıcı var mı kontrol et
            $checkStmt = $this->db->prepare("
                SELECT id FROM routine_times
                WHERE routine_id = :routineId AND end_date IS NULL
                LIMIT 1
            ");
            $checkStmt->execute(['routineId' => $routineId]);
            $existing = $checkStmt->fetch();

            if ($existing) {
                return [
                    'success'        => true,
                    'routineTimesId' => $existing['id'],
                    'message'        => 'Zaten aktif bir zamanlayıcı var.',
                ];
            }

            $stmt = $this->db->prepare("
                INSERT INTO routine_times (routine_id, device_id, start_date, created_at)
                VALUES (:routineId, :deviceId, NOW(), NOW())
            ");
            $stmt->execute([
                'routineId' => $routineId,
                'deviceId'  => $deviceId,
            ]);

            return [
                'success'        => true,
                'routineTimesId' => $this->db->lastInsertId(),
                'message'        => 'Zamanlayıcı başlatıldı.',
            ];
        } catch (Exception $e) {
            error_log("startRoutineTimes Error: " . $e->getMessage());
            return ['success' => false, 'message' => 'Zamanlayıcı başlatılırken hata oluştu.'];
        }
    }

    /**
     * Rutin zamanlayıcısını bitir
     */
    public function finishRoutineTimes(int $routineId, int $deviceId, int $routineTimesId): array {
        try {
            $stmt = $this->db->prepare("
                UPDATE routine_times
                SET end_date = NOW(),
                    total_seconds = TIMESTAMPDIFF(SECOND, start_date, NOW()),
                    updated_at = NOW()
                WHERE id = :routineTimesId
                  AND routine_id = :routineId
                  AND end_date IS NULL
            ");
            $stmt->execute([
                'routineTimesId' => $routineTimesId,
                'routineId'      => $routineId,
            ]);

            return [
                'success' => true,
                'message' => 'Zamanlayıcı durduruldu.',
            ];
        } catch (Exception $e) {
            error_log("finishRoutineTimes Error: " . $e->getMessage());
            return ['success' => false, 'message' => 'Zamanlayıcı durdurulurken hata oluştu.'];
        }
    }

    /**
     * Rutin zaman kayıtlarını getir (filtrelenmiş)
     */
    public function getRoutineTimes(int $routineId, string $timeType): array {
        try {
            // Tarih filtresi
            $dateFilter = $this->getDateFilter($timeType);

            // Aktif zamanlayıcı var mı?
            $activeStmt = $this->db->prepare("
                SELECT id, TIMESTAMPDIFF(SECOND, start_date, NOW()) as totalSeconds
                FROM routine_times
                WHERE routine_id = :routineId AND end_date IS NULL
                ORDER BY id DESC LIMIT 1
            ");
            $activeStmt->execute(['routineId' => $routineId]);
            $activeTimer = $activeStmt->fetch();

            // Toplam süre (tamamlanmış + aktif)
            $totalStmt = $this->db->prepare("
                SELECT COALESCE(SUM(
                    CASE
                        WHEN end_date IS NOT NULL THEN total_seconds
                        ELSE TIMESTAMPDIFF(SECOND, start_date, NOW())
                    END
                ), 0) as totalSeconds
                FROM routine_times
                WHERE routine_id = :routineId
                {$dateFilter}
            ");
            $totalStmt->execute(['routineId' => $routineId]);
            $totalResult = $totalStmt->fetch();

            // Tarihe göre gruplu kayıtlar
            $recordsStmt = $this->db->prepare("
                SELECT
                    DATE(start_date) as date,
                    SUM(
                        CASE
                            WHEN end_date IS NOT NULL THEN total_seconds
                            ELSE TIMESTAMPDIFF(SECOND, start_date, NOW())
                        END
                    ) as totalSeconds
                FROM routine_times
                WHERE routine_id = :routineId
                {$dateFilter}
                GROUP BY DATE(start_date)
                ORDER BY DATE(start_date) DESC
            ");
            $recordsStmt->execute(['routineId' => $routineId]);
            $records = $recordsStmt->fetchAll();

            // Her gün için detaylı kayıtlar
            foreach ($records as &$record) {
                $itemsStmt = $this->db->prepare("
                    SELECT
                        id,
                        DATE_FORMAT(start_date, '%H:%i:%s') as startDate,
                        CASE
                            WHEN end_date IS NOT NULL THEN total_seconds
                            ELSE TIMESTAMPDIFF(SECOND, start_date, NOW())
                        END as totalSeconds,
                        CASE WHEN end_date IS NULL THEN 1 ELSE 0 END as active
                    FROM routine_times
                    WHERE routine_id = :routineId
                      AND DATE(start_date) = :date
                    ORDER BY start_date DESC
                ");
                $itemsStmt->execute([
                    'routineId' => $routineId,
                    'date'      => $record['date'],
                ]);
                $record['items'] = $itemsStmt->fetchAll();
            }

            return [
                'totalSeconds' => (int) ($totalResult['totalSeconds'] ?? 0),
                'active'       => $activeTimer ? 1 : 0,
                'records'      => $records,
            ];

        } catch (Exception $e) {
            error_log("getRoutineTimes Error: " . $e->getMessage());
            return [
                'totalSeconds' => 0,
                'active'       => 0,
                'records'      => [],
            ];
        }
    }

    /**
     * Zaman tipine göre SQL tarih filtresi oluştur
     */
    private function getDateFilter(string $timeType): string {
        switch ($timeType) {
            case 'DAILY':
                return "AND DATE(start_date) = CURDATE()";
            case 'LAST_SEVEN_DAY':
                return "AND start_date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)";
            case 'LAST_THIRTY_DAY':
                return "AND start_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)";
            case 'ALL':
            default:
                return "";
        }
    }
}

