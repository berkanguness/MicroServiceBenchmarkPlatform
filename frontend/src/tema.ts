export type Tema = 'koyu' | 'yuksek-kontrast';

const ANAHTAR = 'ym491-tema';

/** Kaydedilmiş tema; tarayıcı depolaması kapalıysa ya da kayıt yoksa koyu tema. */
export function kayitliTema(): Tema {
    try {
        return localStorage.getItem(ANAHTAR) === 'yuksek-kontrast' ? 'yuksek-kontrast' : 'koyu';
    } catch {
        return 'koyu';
    }
}

/** Temayı bütün uygulamaya uygular (<html data-tema="...">) ve kaydeder. */
export function temaUygula(tema: Tema): void {
    document.documentElement.dataset.tema = tema;
    try {
        localStorage.setItem(ANAHTAR, tema);
    } catch {
        // Depolama kapalı olabilir (gizli pencere vb.); tema yine bu oturumda uygulanır.
    }
}