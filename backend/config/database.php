<?php
/**
 * UntilTime API - Database Configuration
 *
 * PDO bağlantı yapılandırması
 */

class Database {
    private static $instance = null;
    private $connection;

    // Veritabanı bilgileri - kendi sunucunuza göre düzenleyin
    private $host = 'localhost';
    private $dbName = 'untiltime_db';
    private $username = 'root';
    private $password = '';
    private $charset = 'utf8mb4';

    private function __construct() {
        try {
            $dsn = "mysql:host={$this->host};dbname={$this->dbName};charset={$this->charset}";

            $options = [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
                PDO::MYSQL_ATTR_INIT_COMMAND => "SET NAMES {$this->charset}",
            ];

            $this->connection = new PDO($dsn, $this->username, $this->password, $options);
        } catch (PDOException $e) {
            error_log("Database connection failed: " . $e->getMessage());
            throw new Exception("Veritabanı bağlantısı kurulamadı.");
        }
    }

    /**
     * Singleton pattern - tek bir bağlantı nesnesi
     */
    public static function getInstance(): self {
        if (self::$instance === null) {
            self::$instance = new self();
        }
        return self::$instance;
    }

    /**
     * PDO bağlantısını döndür
     */
    public function getConnection(): PDO {
        return $this->connection;
    }

    // Klonlamayı engelle
    private function __clone() {}
}

