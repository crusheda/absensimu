<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>E-Absensi - Offline</title>
    <style>
        body {
            margin: 0;
            min-height: 100vh;
            display: grid;
            place-items: center;
            padding: 24px;
            font-family: Arial, sans-serif;
            background: #f4f6fb;
            color: #263247;
            text-align: center;
        }

        .offline-card {
            max-width: 360px;
            padding: 32px;
            background: white;
            border-radius: 20px;
        }

        .offline-icon {
            font-size: 52px;
            margin-bottom: 18px;
        }

        h2 {
            margin-bottom: 8px;
        }

        p {
            color: #64748b;
            line-height: 1.6;
        }
    </style>
</head>
<body>
    <div class="offline-card">
        <div class="offline-icon">📡</div>
        <h2>Koneksi Terputus</h2>
        <p>
            E-Absensi membutuhkan koneksi internet untuk memuat
            data absensi. Silakan periksa koneksi Anda.
        </p>
        <button onclick="location.reload()">Coba Lagi</button>
    </div>
</body>
</html>
