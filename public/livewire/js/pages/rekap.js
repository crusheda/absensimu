
(function () {
    'use strict';

    // Hindari pemasangan event listener berulang.
    if (window.RekapChartInitialized) {
        return;
    }

    window.RekapChartInitialized = true;

    /**
     * Menjadwalkan inisialisasi setelah DOM selesai diperbarui.
     */
    function scheduleRekapChart() {
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                window.initRekapChart();
            });
        });
    }

    /**
     * Inisialisasi grafik absensi.
     */
    window.initRekapChart = function () {
        const canvas = document.getElementById('rekapAttendanceChart');

        // Halaman bukan Rekap.
        if (!canvas) {
            return;
        }

        // Pastikan Chart.js tersedia.
        if (typeof window.Chart === 'undefined') {
            console.error('Chart.js belum berhasil dimuat.');
            return;
        }

        let chartData;

        try {
            chartData = JSON.parse(canvas.dataset.chart);
        } catch (error) {
            console.error('Data grafik tidak valid:', error);
            return;
        }

        if (
            !chartData ||
            !Array.isArray(chartData.labels) ||
            !Array.isArray(chartData.dataPerMonth)
        ) {
            console.error('Struktur data grafik tidak sesuai.');
            return;
        }

        // Hapus instance sebelumnya agar tidak bertumpuk.
        const oldChart = Chart.getChart(canvas);

        if (oldChart) {
            oldChart.destroy();
        }

        const css = getComputedStyle(document.documentElement);

        const getColor = (name, fallback) => {
            return css.getPropertyValue(name).trim() || fallback;
        };

        const primary = getColor('--primary', '#536dfe');
        const danger = getColor('--danger', '#e45d72');
        const success = getColor('--success', '#16a779');
        const warning = getColor('--warning', '#e9a23b');
        const textColor = getColor('--text-secondary', '#64748b');
        const borderColor = getColor('--border-color', '#e5e7eb');

        new Chart(canvas, {
            type: 'bar',

            data: {
                labels: chartData.labels,

                datasets: [
                    {
                        label: 'Tepat Waktu',
                        data: chartData.dataPerMonth.map(item => item.data1),
                        backgroundColor: primary,
                        borderRadius: 6,
                    },
                    {
                        label: 'Terlambat',
                        data: chartData.dataPerMonth.map(item => item.data2),
                        backgroundColor: danger,
                        borderRadius: 6,
                    },
                    {
                        label: 'Absen 1x',
                        data: chartData.dataPerMonth.map(item => item.data3),
                        backgroundColor: success,
                        borderRadius: 6,
                    },
                    {
                        label: 'Ijin',
                        data: chartData.dataPerMonth.map(item => item.data4),
                        backgroundColor: warning,
                        borderRadius: 6,
                    },
                ],
            },

            options: {
                responsive: true,
                maintainAspectRatio: false,

                interaction: {
                    intersect: false,
                    mode: 'index',
                },

                plugins: {
                    legend: {
                        position: 'bottom',

                        labels: {
                            color: textColor,
                            usePointStyle: true,
                            pointStyle: 'circle',
                            padding: 18,
                            boxWidth: 8,

                            font: {
                                family: 'Poppins',
                                size: 10,
                            },
                        },
                    },

                    tooltip: {
                        backgroundColor: '#17243b',
                        padding: 12,

                        titleFont: {
                            family: 'Poppins',
                            size: 11,
                        },

                        bodyFont: {
                            family: 'Poppins',
                            size: 10,
                        },
                    },
                },

                scales: {
                    x: {
                        grid: {
                            display: false,
                        },

                        ticks: {
                            color: textColor,

                            font: {
                                family: 'Poppins',
                                size: 9,
                            },
                        },
                    },

                    y: {
                        beginAtZero: true,

                        ticks: {
                            precision: 0,
                            color: textColor,

                            font: {
                                family: 'Poppins',
                                size: 9,
                            },
                        },

                        grid: {
                            color: borderColor,
                        },
                    },
                },
            },
        });
    };

    /**
     * Pertama kali halaman dibuka.
     * Tetap bekerja meskipun DOMContentLoaded sudah terjadi.
     */
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', scheduleRekapChart, {
            once: true,
        });
    } else {
        scheduleRekapChart();
    }

    /**
     * Setiap selesai navigasi menggunakan wire:navigate.
     */
    document.addEventListener('livewire:navigated', function () {
        scheduleRekapChart();
    });

})();
