<div class="jd-page">

    {{-- HEADER --}}
    {{-- <div class="jd-heading">
        <div>
            <div class="eyebrow">
                <i class="bi bi-calendar2-check"></i>
                E-ABSENSI
            </div>
            <h1 class="page-title">Jadwal Dinas</h1>
            <p class="page-description">
                Informasi jadwal kerja dan pembagian shift pegawai.
            </p>
        </div>

        <button type="button"
                class="jd-btn jd-btn-outline"
                onclick="window.JadwalDinas.print()">
            <span>⎙</span>
            Cetak Jadwal
        </button>
    </div> --}}

    {{-- FILTER --}}
    <section class="jd-card jd-filter-card">
        <div class="jd-filter-heading">
            <div class="jd-section-icon">⌕</div>

            <div>
                <h3>Filter Jadwal</h3>
                <p>Pilih periode jadwal dinas yang ingin ditampilkan.</p>
            </div>
        </div>

        <div class="jd-filter-fields">
            <div class="jd-field">
                <label for="jd-bulan">Bulan</label>

                <select id="jd-bulan" wire:model.live="bulan">
                    @foreach([
                        1 => 'Januari',
                        2 => 'Februari',
                        3 => 'Maret',
                        4 => 'April',
                        5 => 'Mei',
                        6 => 'Juni',
                        7 => 'Juli',
                        8 => 'Agustus',
                        9 => 'September',
                        10 => 'Oktober',
                        11 => 'November',
                        12 => 'Desember',
                    ] as $key => $nama)
                        <option value="{{ $key }}">{{ $nama }}</option>
                    @endforeach
                </select>
            </div>

            <div class="jd-field">
                <label for="jd-tahun">Tahun</label>

                <select id="jd-tahun" wire:model.live="tahun">
                    @foreach($tahunOptions as $year)
                        <option value="{{ $year }}">{{ $year }}</option>
                    @endforeach
                </select>
            </div>

            <button type="button"
                    class="jd-btn jd-btn-light"
                    wire:click="resetFilter">
                ↺ Reset
            </button>
        </div>

        <div class="jd-loading" wire:loading wire:target="bulan,tahun,resetFilter">
            <span class="jd-spinner"></span>
            Memuat jadwal...
        </div>
    </section>

    {{-- NOT FOUND --}}
    @if(!$data['found'])
        <section class="jd-empty">
            <div class="jd-empty-icon">▦</div>
            <h3>Jadwal Belum Tersedia</h3>

            <p>
                Jadwal dinas unit untuk
                <strong>{{ $data['bulanLabel'] }} {{ $tahun }}</strong>
                belum ditemukan.
            </p>

            <small>
                Silakan hubungi Admin Jadwal untuk melengkapi jadwal unit.
            </small>
        </section>
    @else

        {{-- IDENTITAS JADWAL --}}
        <section class="jd-hero">
            <div class="jd-hero-content">
                <div class="jd-hero-label">JADWAL DINAS UNIT</div>

                <h2>{{ $data['unit'] ?: 'Unit Tidak Teridentifikasi' }}</h2>

                <div class="jd-hero-period">
                    <span>▦</span>
                    {{ $data['bulanLabel'] }} {{ $tahun }}
                </div>
            </div>

            <div class="jd-hero-decoration">▦</div>
        </section>

        {{-- STATISTICS --}}
        <div class="jd-stats">
            <div class="jd-stat-card">
                <div class="jd-stat-icon jd-stat-blue">♙</div>
                <div>
                    <span>Total Pegawai</span>
                    <strong>{{ number_format($data['stats']['pegawai']) }}</strong>
                </div>
            </div>

            <div class="jd-stat-card">
                <div class="jd-stat-icon jd-stat-green">▦</div>
                <div>
                    <span>Total Penugasan</span>
                    <strong>{{ number_format($data['stats']['penugasan']) }}</strong>
                </div>
            </div>

            <div class="jd-stat-card">
                <div class="jd-stat-icon jd-stat-orange">◷</div>
                <div>
                    <span>Jumlah Hari</span>
                    <strong>{{ $data['stats']['hari'] }} Hari</strong>
                </div>
            </div>
        </div>

        {{-- TABLE --}}
        <section class="jd-card jd-schedule-card">

            <div class="jd-table-heading">
                <div>
                    <h3>Kalender Jadwal Pegawai</h3>
                    <p>
                        Jadwal seluruh staf unit selama
                        {{ $data['bulanLabel'] }} {{ $tahun }}.
                    </p>
                </div>

                <div class="jd-search">
                    <span>⌕</span>
                    <input type="search"
                           wire:model.live.debounce.300ms="search"
                           placeholder="Cari nama atau jabatan...">
                </div>
            </div>

            @if(count($data['details']) === 0)
                <div class="jd-no-result">
                    @if(trim($search) !== '')
                        Pegawai dengan nama atau jabatan tersebut tidak ditemukan.
                    @else
                        Detail jadwal pegawai belum tersedia.
                    @endif
                </div>
            @else

                @php
                    $shiftColorMap = collect($data['shifts'])
                        ->mapWithKeys(fn($item) => [
                            $item['kode'] => $item['warna']
                        ]);
                @endphp

                <div class="jd-table-scroll">
                    <table class="jd-table">
                        <thead>
                            <tr>
                                <th class="jd-sticky-no" rowspan="2">NO</th>
                                <th class="jd-sticky-name" rowspan="2">NAMA PEGAWAI</th>
                                <th class="jd-date-heading" colspan="{{ $data['totalDay'] }}">
                                    TANGGAL
                                </th>
                            </tr>

                            <tr>
                                @foreach($data['days'] as $day)
                                    <th class="jd-day-heading {{ $day['isSunday'] ? 'is-sunday' : '' }}">
                                        <span>{{ $day['label'] }}</span>
                                        <small>{{ $day['dayName'] }}</small>
                                    </th>
                                @endforeach
                            </tr>
                        </thead>

                        <tbody>
                            @foreach($data['details'] as $index => $row)
                                <tr wire:key="jd-row-{{ $row['id'] ?? $index }}">
                                    <td class="jd-sticky-no jd-row-number">
                                        {{ $index + 1 }}
                                    </td>

                                    <td class="jd-sticky-name jd-employee"
                                        style="--employee-color: {{ $row['warna'] }}">
                                        <strong>{{ $row['pegawai_nama'] ?? '-' }}</strong>

                                        <small>
                                            {{ $row['nama_jabatan'] ?: 'Pegawai' }}
                                        </small>
                                    </td>

                                    @foreach($data['days'] as $day)
                                        @php
                                            $code = trim((string) (
                                                $row['jadwal_harian'][$day['number']] ?? ''
                                            ));

                                            $shiftColor = $shiftColorMap[$code] ?? null;
                                        @endphp

                                        <td class="jd-shift-cell
                                            {{ $day['isSunday'] ? 'is-sunday' : '' }}
                                            {{ $code !== '' ? 'has-shift' : '' }}"
                                            @if($shiftColor)
                                                style="--shift-color: {{ $shiftColor }}"
                                            @endif
                                            title="{{ $code ?: 'Belum ada jadwal' }}">

                                            @if($code !== '')
                                                <span class="jd-shift-badge">
                                                    {{ $code }}
                                                </span>
                                            @else
                                                <span class="jd-empty-cell">-</span>
                                            @endif
                                        </td>
                                    @endforeach
                                </tr>
                            @endforeach
                        </tbody>
                    </table>
                </div>

                <div class="jd-table-footer">
                    Menampilkan
                    <strong>{{ count($data['details']) }}</strong>
                    pegawai
                </div>
            @endif
        </section>

        {{-- LEGEND --}}
        <div class="jd-bottom-grid">

            <section class="jd-card jd-legend-card">
                <div class="jd-card-heading">
                    <div class="jd-section-icon">◷</div>
                    <div>
                        <h3>Referensi Shift</h3>
                        <p>Keterangan kode dan jam kerja.</p>
                    </div>
                </div>

                <div class="jd-legend-list">
                    @foreach($data['shifts'] as $shift)
                        <div class="jd-legend-item">
                            <span class="jd-legend-code"
                                  style="--shift-color: {{ $shift['warna'] }}">
                                {{ $shift['kode'] }}
                            </span>

                            <div class="jd-legend-description">
                                <strong>{{ $shift['nama'] }}</strong>

                                @if($shift['jam'])
                                    <small>{{ $shift['jam'] }} WIB</small>
                                @endif
                            </div>
                        </div>
                    @endforeach
                </div>

                <div class="jd-sunday-note">
                    <span></span>
                    Hari Minggu
                </div>
            </section>

            {{-- WORKFLOW --}}
            <section class="jd-card jd-flow-card">
                <div class="jd-card-heading">
                    <div class="jd-section-icon">✓</div>
                    <div>
                        <h3>Informasi Jadwal</h3>
                        <p>Riwayat pembuatan dan validasi jadwal.</p>
                    </div>
                </div>

                <div class="jd-flow-list">
                    @foreach($data['flow'] as $item)
                        <div class="jd-flow-item">
                            <span>{{ $item['label'] }}</span>
                            <strong>{{ $item['value'] }}</strong>
                        </div>
                    @endforeach
                </div>

                <div class="jd-staff-list">
                    <h4>Daftar Staf Unit</h4>

                    @forelse($data['staffList'] ?? [] as $staff)
                        <div class="jd-staff-item">
                            <span class="jd-staff-avatar">
                                {{ mb_strtoupper(mb_substr($staff['nama'], 0, 1)) }}
                            </span>

                            <div>
                                <strong>{{ $staff['nama'] }}</strong>
                                <small>{{ $staff['jabatan'] ?: 'Pegawai' }}</small>
                            </div>
                        </div>
                    @empty
                        <p class="jd-muted">Daftar staf tidak tersedia.</p>
                    @endforelse
                </div>
            </section>

        </div>
    @endif

</div>
{{--
@once
    @push('styles')
        <link rel="stylesheet" href="{{ asset('livewire/css/pages/jadwal.css') }}">
    @endpush
    @push('scripts')
        <script src="{{ asset('livewire/js/pages/jadwal.js') }}" defer></script>
    @endpush
@endonce --}}
