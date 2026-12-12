
(() => {
    'use strict';

    function initializeJadwalDinas() {
        window.JadwalDinas = {
            print() {
                window.print();
            }
        };
    }

    initializeJadwalDinas();

    document.addEventListener('livewire:navigated', () => {
        initializeJadwalDinas();
    });

})();
