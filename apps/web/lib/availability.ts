import type { Availability } from "@tikdd/contracts";

export function blocksSubmission(state: Availability) {
  return state === "planned" || state === "paused" || state === "unavailable";
}

export const fallbackCopy = {
  en:"Trying another download method…", "zh-CN":"正在尝试备用下载线路…",
  es:"Probando otra forma de descarga…",fr:"Essai d’une autre méthode de téléchargement…",
  de:"Andere Downloadmethode wird versucht…",it:"Prova di un altro metodo di download…",
  tr:"Başka bir indirme yöntemi deneniyor…",pl:"Próba pobrania inną metodą…",
  ja:"別のダウンロード方法を試しています…"
};
export const availabilityCopy = {
  en:["Downloads are not open yet.","Temporarily unavailable. Try again later.","Available platforms","Preparing video. This may take up to 120 seconds."],
  "zh-CN":["暂未开放下载。","暂时不可用，请稍后重试。","当前可用平台","正在准备视频，最多等待 120 秒。"],
  es:["Descargas aún no disponibles.","No disponible temporalmente. Inténtalo más tarde.","Plataformas disponibles","Preparando el vídeo. Puede tardar hasta 120 segundos."],
  fr:["Téléchargements pas encore ouverts.","Service temporairement indisponible. Réessayez plus tard.","Plateformes disponibles","Préparation de la vidéo, jusqu’à 120 secondes."],
  de:["Downloads sind noch nicht verfügbar.","Vorübergehend nicht verfügbar. Bitte später erneut versuchen.","Verfügbare Plattformen","Video wird vorbereitet. Das kann bis zu 120 Sekunden dauern."],
  it:["Download non ancora disponibili.","Servizio temporaneamente non disponibile. Riprova più tardi.","Piattaforme disponibili","Preparazione del video, fino a 120 secondi."],
  tr:["İndirmeler henüz açılmadı.","Geçici olarak kullanılamıyor. Daha sonra tekrar deneyin.","Kullanılabilir platformlar","Video hazırlanıyor. Bu işlem 120 saniye sürebilir."],
  pl:["Pobieranie nie jest jeszcze dostępne.","Usługa chwilowo niedostępna. Spróbuj później.","Dostępne platformy","Przygotowywanie filmu może potrwać do 120 sekund."],
  ja:["ダウンロードはまだ利用できません。","一時的に利用できません。後でもう一度お試しください。","利用可能なサービス","動画を準備中です。最大120秒かかります。"]
} as const;
