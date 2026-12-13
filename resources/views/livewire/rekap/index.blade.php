<div class="rekap-page">

    {{-- <div class="page-header">
        <div>
            <div class="eyebrow">
                <i class="bi bi-calendar2-check"></i>
                E-ABSENSI
            </div>
            <h1 class="page-title">Rekap Absensi</h1>
            <p class="page-description">
                Ringkasan dan riwayat kehadiran Anda.
            </p>
        </div>

        <div class="rekap-header-date">
            <i class="bi bi-calendar3"></i>
            {{ now()->translatedFormat('l, d F Y') }}
        </div>
    </div> --}}

    {{-- RINGKASAN --}}
    <div class="rekap-summary-grid">

        <div class="rekap-summary-card">
            <div class="rekap-summary-icon summary-blue">
                <i class="bi bi-calendar-check"></i>
            </div>
            <div>
                <span>Absensi Tahun Ini</span>
                <strong>{{ number_format($summary['total']) }}x</strong>
            </div>
        </div>

        <div class="rekap-summary-card">
            <div class="rekap-summary-icon summary-cyan">
                <i class="bi bi-calendar-month"></i>
            </div>
            <div>
                <span>Absensi Bulan Ini</span>
                <strong>{{ number_format($summary['thisMonth']) }}x</strong>
            </div>
        </div>

    </div>

    {{-- GRAFIK --}}
    <section class="rekap-panel mb-4">
        <div class="rekap-panel-header">
            <div>
                <span class="section-eyebrow">STATISTIK KEHADIRAN</span>
                <h3>Grafik Absensi</h3>
                <p>Perbandingan kehadiran berdasarkan periode 21–20.</p>
            </div>

            <span class="rekap-period-badge">
                <i class="bi bi-bar-chart"></i>
                3 Periode Terakhir
            </span>
        </div>

        <div
            class="rekap-chart-wrapper"
            wire:ignore
            id="rekapChartWrapper"
        >
            <canvas
                id="rekapAttendanceChart"
                data-chart="{{ json_encode(
                    $chart,
                    JSON_HEX_APOS |
                    JSON_HEX_QUOT |
                    JSON_HEX_AMP |
                    JSON_HEX_TAG
                ) }}"
            ></canvas>
        </div>
    </section>

    {{-- FILTER --}}
    <section class="rekap-panel mb-4">
        <div class="rekap-panel-header rekap-filter-header">
            <div>
                <span class="section-eyebrow">PENCARIAN</span>
                <h3>Filter Data Absensi</h3>
                <p>Pilih periode untuk menampilkan riwayat absensi.</p>
            </div>

            <div class="rekap-filter-icon">
                <i class="bi bi-funnel"></i>
            </div>
        </div>

        <div class="rekap-filter-control">
            <label for="rekapFilter">Periode Absensi</label>

            <select
                id="rekapFilter"
                class="form-select"
                wire:model.live="filter"
            >
                @foreach ($filterOptions as $value => $label)
                    <option value="{{ $value }}">{{ $label }}</option>
                @endforeach
            </select>
        </div>
    </section>

    {{-- STATISTIK PER FILTER --}}
    <div class="rekap-stat-grid">

        <div class="rekap-stat-card stat-on-time">
            <div class="rekap-stat-top">
                <span>Tepat Waktu</span>
                <i class="bi bi-check-circle"></i>
            </div>
            <strong>{{ number_format($result['tepatWaktu']) }}<small>x</small></strong>
        </div>

        <div class="rekap-stat-card stat-late">
            <div class="rekap-stat-top">
                <span>Terlambat</span>
                <i class="bi bi-clock-history"></i>
            </div>
            <strong>{{ number_format($result['terlambat']) }}<small>x</small></strong>
        </div>

        <div class="rekap-stat-card stat-incomplete">
            <div class="rekap-stat-top">
                <span>Absen 1x</span>
                <i class="bi bi-exclamation-circle"></i>
            </div>
            <strong>{{ number_format($result['absenOne']) }}<small>x</small></strong>
        </div>

    </div>

    {{-- DAFTAR ABSENSI --}}
    <section class="rekap-panel rekap-history-panel">

        <div class="rekap-panel-header">
            <div>
                <span class="section-eyebrow">RIWAYAT</span>
                <h3>Riwayat Absensi</h3>
                <p>
                    {{ $result['startDate']->translatedFormat('d M Y') }}
                    –
                    {{ $result['endDate']->translatedFormat('d M Y') }}
                </p>
            </div>

            <span class="rekap-count-badge">
                {{ $result['show']->count() }} Data
            </span>
        </div>

        <div wire:loading.flex wire:target="filter" class="rekap-loading">
            <span class="spinner-border spinner-border-sm"></span>
            Memuat data absensi...
        </div>

        <div wire:loading.remove wire:target="filter">

            @forelse ($result['show'] as $item)
                @php
                    $jenisLabel = 'Jaga OnCall';
                    $statusLabel = null;
                    $statusClass = 'status-info';
                    $statusIcon = 'bi-telephone';

                    if ((int) $item->jenis === 1) {
                        if ($item->tgl_out !== null) {
                            if ((int) $item->terlambat === 1) {
                                $jenisLabel = 'Shift ' . ($item->nm_shift ?? '-');
                                $statusLabel = 'Terlambat';
                                $statusClass = 'status-danger';
                                $statusIcon = 'bi-clock-history';
                            } else {
                                $jenisLabel = 'Shift ' . ($item->nm_shift ?? '-');
                                $statusLabel = 'Tepat Waktu';
                                $statusClass = 'status-success';
                                $statusIcon = 'bi-check-circle';
                            }
                        } else {
                            $jenisLabel = 'Shift ' . ($item->nm_shift ?? '-');
                            $statusLabel = 'Absen 1x';
                            $statusClass = 'status-warning';
                            $statusIcon = 'bi-exclamation-circle';
                        }
                    } elseif ((int) $item->jenis === 3) {
                        $jenisLabel = 'Ijin / Tidak Masuk';
                        $statusLabel = 'Ijin';
                        $statusClass = 'status-warning';
                        $statusIcon = 'bi-clipboard-check';
                    }

                    $tanggal = $item->tgl_in
                        ? \Carbon\Carbon::parse($item->tgl_in)->translatedFormat('l, d F Y H:i') . ' WIB'
                        : '-';
                @endphp

                <a
                    href="{{ route('rekap.detail', $item->id) }}"
                    class="rekap-history-item"
                    wire:navigate
                >
                    <div class="rekap-history-icon {{ $statusClass }}">
                        <i class="bi {{ $statusIcon }}"></i>
                    </div>

                    <div class="rekap-history-content">
                        <strong>{{ $jenisLabel }}</strong>
                        <span>
                            <i class="bi bi-calendar3"></i>
                            {{ $tanggal }}
                        </span>
                    </div>

                    <div class="rekap-history-status">
                        @if ($statusLabel)
                            <span class="rekap-status {{ $statusClass }}">
                                {{ $statusLabel }}
                            </span>
                        @endif
                        <i class="bi bi-chevron-right rekap-history-arrow"></i>
                    </div>
                </a>

            @empty
                <div class="rekap-empty-state">
                    <div class="rekap-empty-icon">
                        <i class="bi bi-calendar-x"></i>
                    </div>
                    <strong>Data Absensi Tidak Ditemukan</strong>
                    <p>Belum ada data absensi pada periode yang dipilih.</p>
                </div>
            @endforelse

        </div>

    </section>

</div>

@push('scripts')
    <script
        src="{{ asset('livewire/js/pages/rekap.js') }}"
    ></script>
@endpush
