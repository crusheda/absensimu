<!DOCTYPE html>
<html lang="id" data-theme="light">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    <meta name="csrf-token" content="{{ csrf_token() }}">
    <meta name="theme-color" content="#f4f7fb">

    <title>E-Absensi by Sakudewa</title>

    <link rel="icon" href="{{ asset('icons/icon_light.svg') }}" type="image/svg+xml">

    {{-- Terapkan tema sebelum stylesheet dimuat --}}
    <script>
        (() => {
            const savedTheme = localStorage.getItem('eabsensi-theme');
            const theme = savedTheme === 'dark' ? 'dark' : 'light';

            document.documentElement.setAttribute('data-theme', theme);
        })();
    </script>

    {{-- Font --}}
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap"
        rel="stylesheet">

    {{-- Bootstrap --}}
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css"
        rel="stylesheet">

    {{-- Bootstrap Icons --}}
    <link href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css"
        rel="stylesheet">

    {{-- Global E-Absensi CSS --}}
    <link rel="stylesheet" href="{{ asset('livewire/css/app.css') }}">

    {{-- Login CSS --}}
    <link rel="stylesheet" href="{{ asset('livewire/css/pages/login.css') }}">

    @livewireStyles
</head>

<body class="login-body">

    {{ $slot }}

    @livewireScripts

    <script src="{{ asset('livewire/js/pages/login.js') }}"></script>

</body>
</html>
