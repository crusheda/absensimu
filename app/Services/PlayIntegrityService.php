<?php

namespace App\Services;

use Google\Client as GoogleClient;
use Google_Service_Playintegrity;
use Google_Service_Playintegrity_GooglePlayIntegrityV1DecodeIntegrityTokenRequest;
use RuntimeException;

class PlayIntegrityService
{
    protected ?GoogleClient $client = null;

    protected ?Google_Service_Playintegrity $service = null;

    /**
     * Inisialisasi Google Play Integrity hanya ketika diperlukan.
     */
    protected function initialize(): void
    {
        if ($this->service !== null) {
            return;
        }

        $credentialsPath = storage_path(
            'app/keys/fcmabsensi-11e43a71d377.json'
        );

        if (!is_file($credentialsPath)) {
            throw new RuntimeException(
                'File kredensial Google Play Integrity tidak ditemukan: '
                . $credentialsPath
            );
        }

        $projectNumber = config('services.play_integrity.project_number');

        if (empty($projectNumber)) {
            throw new RuntimeException(
                'PLAY_PROJECT_NUMBER belum dikonfigurasi.'
            );
        }

        $this->client = new GoogleClient();

        $this->client->setAuthConfig($credentialsPath);

        $this->client->addScope(
            'https://www.googleapis.com/auth/playintegrity'
        );

        $this->service = new Google_Service_Playintegrity(
            $this->client
        );
    }

    /**
     * Verifikasi Play Integrity token dari aplikasi.
     */
    public function verifyToken(string $token): array
    {
        if (trim($token) === '') {
            throw new RuntimeException(
                'Play Integrity token tidak boleh kosong.'
            );
        }

        $this->initialize();

        $requestBody =
            new Google_Service_Playintegrity_GooglePlayIntegrityV1DecodeIntegrityTokenRequest();

        $requestBody->setIntegrityToken($token);

        $projectNumber = config('services.play_integrity.project_number');

        $response = $this->service->v1->decodeIntegrityToken(
            'projects/' . $projectNumber,
            $requestBody
        );

        return (array) $response->getTokenPayloadExternal();
    }
}
