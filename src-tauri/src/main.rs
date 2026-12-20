// KPlayer — partie Windows (Tauri). L'interface est dans ../app (la même que la maquette).
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::Serialize;
use std::{
    fs,
    path::{Path, PathBuf},
    sync::Mutex,
    time::{Duration, UNIX_EPOCH},
};
use tauri::{Emitter, Manager};

// sons et vidéos que le lecteur sait ouvrir (les vidéos s'affichent dans l'écran au-dessus de la cassette)
const AUDIO: &[&str] = &["mp3", "m4a", "aac", "flac", "wav", "ogg", "oga", "opus", "webm", "mp4", "m4v", "mov", "mkv"];

#[derive(Serialize)]
struct Piste {
    chemin: String,
    nom: String,
    taille: u64,
    modif: u64,
    relatif: String,
}

#[derive(Serialize, Default)]
struct Lot {
    dossier: Option<String>,
    playlist: Option<String>,
    pistes: Vec<Piste>,
}

fn ext(p: &Path) -> String {
    p.extension().and_then(|e| e.to_str()).unwrap_or("").to_ascii_lowercase()
}
fn nom(p: &Path) -> String {
    p.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default()
}

fn piste(app: &tauri::AppHandle, p: &Path, relatif: String) -> Option<Piste> {
    let m = fs::metadata(p).ok()?;
    if !m.is_file() {
        return None;
    }
    // le lecteur n'a le droit de lire que les fichiers qu'on lui donne
    let _ = app.asset_protocol_scope().allow_file(p);
    Some(Piste {
        chemin: p.to_string_lossy().into_owned(),
        nom: nom(p),
        taille: m.len(),
        modif: m
            .modified()
            .ok()
            .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0),
        relatif,
    })
}

// un dossier : tous les sons, sous-dossiers compris
fn parcourir(app: &tauri::AppHandle, dir: &Path, prefixe: &str, out: &mut Vec<Piste>, niveau: u32) {
    if niveau > 16 {
        return;
    }
    let Ok(rd) = fs::read_dir(dir) else { return };
    let mut entrees: Vec<PathBuf> = rd.filter_map(|e| e.ok().map(|e| e.path())).collect();
    entrees.sort();
    for p in entrees {
        let n = nom(&p);
        if p.is_dir() {
            parcourir(app, &p, &format!("{prefixe}{n}/"), out, niveau + 1);
        } else if AUDIO.contains(&ext(&p).as_str()) {
            if let Some(x) = piste(app, &p, format!("{prefixe}{n}")) {
                out.push(x);
            }
        }
    }
}

// un caractère d'un fichier texte « ANSI » de Windows (Windows-1252 : comme le latin-1, plus ’ œ € … entre 0x80 et 0x9F)
fn cp1252(c: u8) -> char {
    const H: [char; 32] = ['€', '\u{81}', '‚', 'ƒ', '„', '…', '†', '‡', 'ˆ', '‰', 'Š', '‹', 'Œ', '\u{8d}', 'Ž', '\u{8f}',
        '\u{90}', '‘', '’', '“', '”', '•', '–', '—', '˜', '™', 'š', '›', 'œ', '\u{9d}', 'ž', 'Ÿ'];
    if (0x80..0xa0).contains(&c) { H[(c - 0x80) as usize] } else { c as char }
}

// une ligne « file:///… » d'une playlist : en chemin normal, %20 et accents encodés décodés
fn depuis_url_fichier(l: &str) -> String {
    let Some(reste) = l.get(..7).filter(|d| d.eq_ignore_ascii_case("file://")).map(|_| &l[7..]) else {
        return l.to_string();
    };
    let o = reste.as_bytes();
    let mut v = Vec::with_capacity(o.len());
    let mut i = 0;
    while i < o.len() {
        if o[i] == b'%' && i + 2 < o.len() {
            let hex = |c: u8| (c as char).to_digit(16);
            if let (Some(h), Some(l)) = (hex(o[i + 1]), hex(o[i + 2])) {
                let x = (h * 16 + l) as u8;
                v.push(x);
                i += 3;
                continue;
            }
        }
        v.push(o[i]);
        i += 1;
    }
    let ch = String::from_utf8_lossy(&v).into_owned();
    let b = ch.as_bytes();
    if b.len() > 2 && b[0] == b'/' && b[2] == b':' {
        ch[1..].to_string()   // /C:/… → C:/… (Windows)
    } else if !ch.starts_with('/') {
        format!("//{ch}")   // file://serveur/partage/… → //serveur/partage/…
    } else {
        ch   // /Users/… (Mac)
    }
}

// une playlist .m3u / .m3u8 : chemins absolus ou relatifs au fichier
fn lire_m3u(app: &tauri::AppHandle, p: &Path, out: &mut Vec<Piste>) {
    let Ok(b) = fs::read(p) else { return };
    let txt = match String::from_utf8(b.clone()) {
        Ok(s) => s,
        Err(_) => b.iter().map(|&c| cp1252(c)).collect(), // ancien .m3u « ANSI » de Windows (’ œ € … compris)
    };
    let base = p.parent().unwrap_or(Path::new(""));
    for l in txt.lines() {
        let l = l.trim().trim_start_matches('\u{feff}');
        if l.is_empty() || l.starts_with('#') {
            continue;
        }
        let l = depuis_url_fichier(l);   // file:///C:/Mes%20sons/… (VLC, foobar)
        let q = PathBuf::from(l);
        let q = if q.is_absolute() { q } else { base.join(q) };
        if AUDIO.contains(&ext(&q).as_str()) {
            if let Some(x) = piste(app, &q, nom(&q)) {
                out.push(x);
            }
        }
    }
}

// lire les dossiers et les fichiers peut être long (gros dossier, disque réseau ou clé USB débranchés) :
// ces commandes travaillent sur un fil à part, la fenêtre ne se fige plus (« Ne répond pas »)
#[tauri::command]
async fn lister(app: tauri::AppHandle, chemins: Vec<String>) -> Lot {
    tauri::async_runtime::spawn_blocking(move || lister_bloquant(&app, chemins)).await.unwrap_or_default()
}
fn lister_bloquant(app: &tauri::AppHandle, chemins: Vec<String>) -> Lot {
    let app = app.clone();
    let mut lot = Lot::default();
    for c in chemins {
        let p = PathBuf::from(&c);
        if p.is_dir() {
            let n = nom(&p);
            if lot.dossier.is_none() {
                lot.dossier = Some(n.clone());
            }
            parcourir(&app, &p, &format!("{n}/"), &mut lot.pistes, 0);
        } else {
            match ext(&p).as_str() {
                "m3u" | "m3u8" => {
                    if lot.playlist.is_none() {
                        lot.playlist = p.file_stem().map(|s| s.to_string_lossy().into_owned());
                    }
                    lire_m3u(&app, &p, &mut lot.pistes);
                }
                e if AUDIO.contains(&e) => {
                    let n = nom(&p);
                    if let Some(x) = piste(&app, &p, n) {
                        lot.pistes.push(x);
                    }
                }
                _ => {}
            }
        }
    }
    lot
}

// un fichier de sous-titres lâché sur le lecteur : seulement .srt / .vtt, et pas plus de 5 Mo
#[tauri::command]
fn lire_sous_titres(chemin: String) -> Result<Vec<u8>, String> {
    let p = PathBuf::from(&chemin);
    if !matches!(ext(&p).as_str(), "srt" | "vtt") {
        return Err("pas un fichier de sous-titres".into());
    }
    if fs::metadata(&p).map(|m| m.len()).unwrap_or(u64::MAX) > 5_000_000 {
        return Err("fichier trop gros".into());
    }
    fs::read(&p).map_err(|e| e.to_string())
}

// enregistre la playlist : c'est KPlayer qui ouvre la fenêtre « Enregistrer » et écrit le fichier choisi par l'utilisateur.
// La page ne donne jamais de chemin : un design importé (skin.js) ne peut donc rien écrire ailleurs sur le disque.
// (remplace l’ancienne commande d’écriture libre, qui acceptait n’importe quel chemin)
#[tauri::command]
async fn enregistrer_playlist(app: tauri::AppHandle, window: tauri::WebviewWindow, nom: String, titre: String, texte: String) -> Result<bool, String> {
    use tauri_plugin_dialog::DialogExt;
    let nom: String = nom.chars().filter(|c| !"\\/:*?\"<>|".contains(*c) && !c.is_control()).collect();   // « AC/DC » : pas de faux sous-dossier
    let nom = if nom.trim().is_empty() { "mixtape".to_string() } else { nom.trim().to_string() };
    let Some(f) = app.dialog().file().set_parent(&window).set_title(titre).set_file_name(format!("{nom}.m3u")).add_filter("Playlist", &["m3u", "m3u8"]).blocking_save_file() else {
        return Ok(false);   // fenêtre fermée sans choisir
    };
    let mut p = f.into_path().map_err(|e| e.to_string())?;
    if !matches!(ext(&p).as_str(), "m3u" | "m3u8") {
        p.set_extension("m3u");   // toujours une playlist, jamais un autre type de fichier
    }
    fs::write(&p, texte).map_err(|e| e.to_string())?;
    Ok(true)
}

// fichiers passés au démarrage (double-clic sur un MP3, « Ouvrir avec KPlayer »)
// Mac : ils n'arrivent pas dans argv mais par RunEvent::Opened, parfois avant que la page soit prête : on les garde ici
#[derive(Default)]
struct Depart {
    fichiers: Mutex<Vec<String>>,
    page_prete: std::sync::atomic::AtomicBool,
}

#[tauri::command]
fn args_depart(etat: tauri::State<Depart>) -> Vec<String> {
    let mut v: Vec<String> = std::env::args_os().skip(1).map(|a| a.to_string_lossy().into_owned()).filter(|a| !a.starts_with('-')).collect();   // args_os : un nom de fichier étrange ne fait plus planter l'appli
    // le verrou couvre aussi le passage à « page prête » : un fichier reçu pendant ce temps n'est ni perdu ni envoyé deux fois
    if let Ok(mut f) = etat.fichiers.lock() {
        v.append(&mut f);
        etat.page_prete.store(true, std::sync::atomic::Ordering::SeqCst);
    }
    v
}

// Mac : fichiers ouverts par le Finder (double-clic, « Ouvrir avec », glissé sur l'icône du Dock)
#[cfg(target_os = "macos")]
fn ouvrir_depuis_finder(app: &tauri::AppHandle, urls: Vec<tauri::Url>) {
    let chemins: Vec<String> = urls.iter().filter_map(|u| u.to_file_path().ok()).map(|p| p.to_string_lossy().into_owned()).collect();
    if chemins.is_empty() {
        return;
    }
    let etat = app.state::<Depart>();
    if let Ok(mut f) = etat.fichiers.lock() {
        if !etat.page_prete.load(std::sync::atomic::Ordering::SeqCst) {
            f.extend(chemins);   // la page les reprendra par args_depart
            return;
        }
    }
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
    let _ = app.emit("kplayer-ouvrir", chemins);
}

// zones visibles de la fenêtre (cassette, tiroirs, menu), en pixels de la page
struct Zones(Mutex<Vec<[f64; 4]>>);

#[tauri::command]
fn zones(etat: tauri::State<Zones>, z: Vec<[f64; 4]>) {
    if let Ok(mut v) = etat.0.lock() {
        *v = z;
    }
}

/// Position de la souris sur tout le bureau (pixels physiques) : la page déplace la fenêtre elle-même, sans le glissé de Windows qui la ramène dans l'écran
#[tauri::command]
fn curseur(window: tauri::WebviewWindow) -> Option<(i32, i32)> {
    window.cursor_position().ok().map(|p| (p.x.round() as i32, p.y.round() as i32))
}

// Mac : macOS empêche une fenêtre de monter au-dessus de la barre de menus de son écran.
// La fenêtre transparente de KPlayer est plus haute que le lecteur : sans ceci, on ne peut ni la monter en haut de l'écran
// ni la passer sur un écran placé au-dessus. On remplace la règle de macOS par « la fenêtre va où on la pose ».
#[cfg(target_os = "macos")]
mod mac_fenetre_libre {
    use std::ffi::{c_char, c_void};
    #[repr(C)]
    #[derive(Clone, Copy)]
    pub struct Rect { x: f64, y: f64, l: f64, h: f64 }
    #[link(name = "objc")]
    extern "C" {
        fn objc_getClass(nom: *const c_char) -> *mut c_void;
        fn sel_registerName(nom: *const c_char) -> *const c_void;
        fn class_addMethod(cls: *mut c_void, sel: *const c_void, imp: *const c_void, types: *const c_char) -> bool;
    }
    extern "C" fn sans_contrainte(_moi: *mut c_void, _sel: *const c_void, cadre: Rect, _ecran: *mut c_void) -> Rect {
        cadre
    }
    pub fn activer() {
        unsafe {
            let cls = objc_getClass(c"TaoWindow".as_ptr());   // la classe de fenêtre de Tauri (tao), créée avec la fenêtre
            if cls.is_null() {
                return;
            }
            let sel = sel_registerName(c"constrainFrameRect:toScreen:".as_ptr());
            class_addMethod(cls, sel, sans_contrainte as *const c_void, c"{CGRect={CGPoint=dd}{CGSize=dd}}@:{CGRect={CGPoint=dd}{CGSize=dd}}@".as_ptr());
        }
    }
}

// la fenêtre est grande et transparente : hors des zones visibles, les clics traversent vers le bureau
fn clics_traversants(app: tauri::AppHandle) {
    std::thread::spawn(move || {
        let mut traverse = false;
        loop {
            std::thread::sleep(Duration::from_millis(30));
            let Some(w) = app.get_webview_window("main") else { continue };
            if w.is_minimized().unwrap_or(false) {
                continue;
            }
            let (Ok(c), Ok(p), Ok(sf)) = (w.cursor_position(), w.inner_position(), w.scale_factor()) else { continue };
            let (x, y) = ((c.x - p.x as f64) / sf, (c.y - p.y as f64) / sf);
            let dedans = app
                .state::<Zones>()
                .0
                .lock()
                .map(|z| z.is_empty() || z.iter().any(|r| x >= r[0] && y >= r[1] && x <= r[0] + r[2] && y <= r[1] + r[3]))
                .unwrap_or(true);
            if std::env::var("KPLAYER_DEBUG").is_ok() {
                let n = app.state::<Zones>().0.lock().map(|z| z.len()).unwrap_or(0);
                let _ = std::fs::OpenOptions::new().create(true).append(true).open(std::env::temp_dir().join("kplayer-zones.log")).and_then(|mut f| {
                    use std::io::Write;
                    writeln!(f, "curseur {:.0},{:.0} fenetre {},{} sf {} -> page {:.0},{:.0} zones {} dedans {} traverse {}", c.x, c.y, p.x, p.y, sf, x, y, n, dedans, traverse)
                });
            }
            if dedans == traverse {
                traverse = !dedans;
                let _ = w.set_ignore_cursor_events(traverse);
            }
        }
    });
}

// designs et langues ajoutés par l'utilisateur : Documents\KPlayer2\skins\<nom>\skin.css et Documents\KPlayer2\langues\\<code>.json
#[derive(Serialize)]
struct SkinPerso {
    id: String,
    dossier: String,
    css: String,
    meta: Option<String>,
    js: Option<String>,
    pochette: Option<String>,
    decor: Option<String>,
    polices: Vec<String>,   // fichiers de police (.ttf .otf .woff .woff2) du dossier du design
}
#[derive(Serialize)]
struct LanguePerso {
    code: String,
    json: String,
}
#[derive(Serialize, Default)]
struct Perso {
    racine: String,
    pochette: Option<String>,
    skins: Vec<SkinPerso>,
    langues: Vec<LanguePerso>,
}

#[cfg(not(target_os = "macos"))]
const LISEZMOI: &str = "KPlayer 2 — designs et langues\r\n\r\n\
skins\\<nom>\\skin.css   : un design (copier un dossier de skin existant et changer les couleurs).\r\n\
skins\\<nom>\\skin.json  : facultatif, {\"nom\": \"Mon design\", \"auteur\": \"...\"}.\r\n\
Les images (url(\"bois.png\")) se mettent dans le dossier du design.\r\n\r\n\
langues\\<code>.json     : une langue, {\"nom\": \"Español\", \"textes\": {\"texte français\": \"traduction\"}}.\r\n\
Le bouton FR passe d'une langue à l'autre.\r\n\r\n\
skins\\<nom>\\pochette.svg : facultatif, la pochette affichée quand un morceau n'a pas d'image.\r\n\
skins\\<nom>\\skin.js      : facultatif, des animations propres au design (GSAP disponible).\r\n\
skins\\<nom>\\skin.svg     : facultatif, un décor posé derrière la cassette ; \"disposition\" dans skin.json déplace les commandes.\r\n\
skins\\<nom>\\*.ttf *.otf *.woff *.woff2 : facultatif, des polices chargées avec le design (nom de la police = nom du fichier sans extension).\r\n\
images\\pochette.svg        : la pochette par défaut, pour tous les designs.\r\n\r\n\
Relancer KPlayer pour voir les changements. Rien à recompiler.\r\n";

// Mac : mêmes textes, avec des / et des fins de ligne Unix
#[cfg(target_os = "macos")]
const LISEZMOI: &str = "KPlayer 2 — designs et langues\n\n\
skins/<nom>/skin.css   : un design (copier un dossier de skin existant et changer les couleurs).\n\
skins/<nom>/skin.json  : facultatif, {\"nom\": \"Mon design\", \"auteur\": \"...\"}.\n\
Les images (url(\"bois.png\")) se mettent dans le dossier du design.\n\n\
langues/<code>.json     : une langue, {\"nom\": \"Español\", \"textes\": {\"texte français\": \"traduction\"}}.\n\
Le bouton FR passe d'une langue à l'autre.\n\n\
skins/<nom>/pochette.svg : facultatif, la pochette affichée quand un morceau n'a pas d'image.\n\
skins/<nom>/skin.js      : facultatif, des animations propres au design (GSAP disponible).\n\
skins/<nom>/skin.svg     : facultatif, un décor posé derrière la cassette ; \"disposition\" dans skin.json déplace les commandes.\n\
skins/<nom>/*.ttf *.otf *.woff *.woff2 : facultatif, des polices chargées avec le design (nom de la police = nom du fichier sans extension).\n\
images/pochette.svg        : la pochette par défaut, pour tous les designs.\n\n\
Relancer KPlayer pour voir les changements. Rien à recompiler.\n";

fn lire(p: &Path) -> Option<String> {
    fs::read_to_string(p).ok().map(|s| s.trim_start_matches('\u{feff}').to_string())
}

#[tauri::command]
async fn perso(app: tauri::AppHandle) -> Perso {
    tauri::async_runtime::spawn_blocking(move || perso_bloquant(app)).await.unwrap_or_default()
}
fn perso_bloquant(app: tauri::AppHandle) -> Perso {
    let mut out = Perso::default();
    let Ok(doc) = app.path().document_dir() else { return out };
    let racine = doc.join("KPlayer2");
    let (ds, dl, di) = (racine.join("skins"), racine.join("langues"), racine.join("images"));
    let _ = fs::create_dir_all(&ds);
    let _ = fs::create_dir_all(&dl);
    let _ = fs::create_dir_all(&di);
    let _ = app.asset_protocol_scope().allow_directory(&di, true);
    out.pochette = lire(&di.join("pochette.svg"));
    let lisez = racine.join("LISEZMOI.txt");
    if !lisez.exists() {
        let _ = fs::write(&lisez, LISEZMOI);
    }
    out.racine = racine.to_string_lossy().into_owned();
    let trier = |d: &Path| -> Vec<PathBuf> {
        let mut v: Vec<PathBuf> = fs::read_dir(d).map(|rd| rd.filter_map(|e| e.ok().map(|e| e.path())).collect()).unwrap_or_default();
        v.sort();
        v
    };
    for d in trier(&ds) {
        if !d.is_dir() {
            continue;
        }
        let Some(css) = lire(&d.join("skin.css")) else { continue };
        // les images du design sont lisibles par la page
        let _ = app.asset_protocol_scope().allow_directory(&d, true);
        out.skins.push(SkinPerso { id: nom(&d), dossier: d.to_string_lossy().into_owned(), css, meta: lire(&d.join("skin.json")), js: lire(&d.join("skin.js")), pochette: lire(&d.join("pochette.svg")), decor: lire(&d.join("skin.svg")), polices: polices(&d) });
    }
    for f in trier(&dl) {
        if ext(&f) != "json" || nom(&f).eq_ignore_ascii_case("index.json") {
            continue;
        }
        if let Some(json) = lire(&f) {
            let code = f.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_default();
            out.langues.push(LanguePerso { code, json });
        }
    }
    out
}

// copie le dossier d'un design (skin.css obligatoire) dans Documents\KPlayer2\skins et renvoie son identifiant
#[tauri::command]
async fn importer_skin(app: tauri::AppHandle, chemin: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || importer_skin_bloquant(app, chemin)).await.map_err(|e| e.to_string())?
}
fn importer_skin_bloquant(app: tauri::AppHandle, chemin: String) -> Result<String, String> {
    let src = PathBuf::from(&chemin);
    let doc = app.path().document_dir().map_err(|e| e.to_string())?;
    let skins = doc.join("KPlayer2").join("skins");
    if src.is_file() { return importer_zip(&src, &skins); }   // un seul fichier : le design compressé (.zip)
    if !src.join("skin.css").is_file() { return Err("skin.css manquant".into()); }
    let id = nom(&src);
    let dst = skins.join(&id);
    if fs::canonicalize(&src).ok() == fs::canonicalize(&dst).ok() && dst.exists() { return Ok(id); }   // déjà à sa place : rien à copier (et surtout rien à effacer)
    let _ = fs::remove_dir_all(&dst);   // réimport : l'ancienne version part entièrement (sinon un vieux skin.js pourrait rester actif)
    copier(&src, &dst).map_err(|e| e.to_string())?;
    Ok(id)
}
// un design en .zip : ses fichiers à la racine, ou dans un seul dossier ; le nom du design = celui du fichier (ou de ce dossier)
fn importer_zip(src: &Path, skins: &Path) -> Result<String, String> {
    let f = fs::File::open(src).map_err(|e| e.to_string())?;
    let mut z = zip::ZipArchive::new(f).map_err(|_| "fichier .zip illisible".to_string())?;
    let mut noms: Vec<PathBuf> = Vec::new();
    for i in 0..z.len() { if let Some(p) = z.by_index(i).map_err(|e| e.to_string())?.enclosed_name() { noms.push(p); } }   // enclosed_name : refuse les chemins qui sortiraient du dossier
    let est_css = |p: &PathBuf| p.file_name().map_or(false, |n| n == "skin.css");
    let racine = noms.iter().any(|p| est_css(p) && p.components().count() == 1);
    let prefixe: Option<PathBuf> = if racine { None } else {
        noms.iter().find(|p| est_css(p) && p.components().count() == 2).and_then(|p| p.parent().map(|d| d.to_path_buf()))
    };
    if !racine && prefixe.is_none() { return Err("skin.css manquant".into()); }
    let id_brut = match &prefixe { Some(d) => nom(d), None => src.file_stem().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default() };
    let id: String = id_brut.chars().map(|c| if c.is_alphanumeric() || c == '-' || c == '_' || c == '.' { c } else { '-' }).collect();
    if id.is_empty() || id.starts_with('.') { return Err("nom de design invalide".into()); }
    let dst = skins.join(&id);
    let _ = fs::remove_dir_all(&dst);   // réimport : l'ancienne version part entièrement
    fs::create_dir_all(&dst).map_err(|e| e.to_string())?;
    for i in 0..z.len() {
        let mut e = z.by_index(i).map_err(|e| e.to_string())?;
        let p = match e.enclosed_name() { Some(p) => p, None => continue };
        let rel = match &prefixe { Some(d) => match p.strip_prefix(d) { Ok(r) => r.to_path_buf(), Err(_) => continue }, None => p };
        if rel.as_os_str().is_empty() { continue; }
        let cible = dst.join(&rel);
        if e.is_dir() { fs::create_dir_all(&cible).map_err(|e| e.to_string())?; continue; }
        if let Some(d) = cible.parent() { fs::create_dir_all(d).map_err(|e| e.to_string())?; }
        let mut out = fs::File::create(&cible).map_err(|e| e.to_string())?;
        std::io::copy(&mut e, &mut out).map_err(|e| e.to_string())?;
    }
    Ok(id)
}
fn polices(d: &Path) -> Vec<String> {
    let mut v = Vec::new();
    if let Ok(rd) = fs::read_dir(d) {
        for e in rd.flatten() {
            let n = e.file_name().to_string_lossy().into_owned(); let m = n.to_lowercase();
            if e.path().is_file() && (m.ends_with(".ttf") || m.ends_with(".otf") || m.ends_with(".woff") || m.ends_with(".woff2")) { v.push(n); }
        }
    }
    v
}
fn copier(de: &Path, vers: &Path) -> std::io::Result<()> {
    fs::create_dir_all(vers)?;
    for e in fs::read_dir(de)? {
        let e = e?; let (p, d) = (e.path(), vers.join(e.file_name()));
        if p.is_dir() { copier(&p, &d)?; } else { fs::copy(&p, &d)?; }
    }
    Ok(())
}

// ---- connexion Spotify dans l'appli : le navigateur du système ouvre la page d'autorisation, puis revient sur 127.0.0.1:8791 ----
static ECOUTE: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);

// écoute un instant l'adresse de retour de Spotify et renvoie la partie « code=…&state=… » (une nouvelle demande annule la précédente)
#[tauri::command]
async fn ecouter_spotify() -> Result<String, String> {
    use std::io::{ErrorKind, Read, Write};
    use std::net::TcpListener;
    use std::sync::atomic::Ordering;
    let moi = ECOUTE.fetch_add(1, Ordering::SeqCst) + 1;
    tauri::async_runtime::spawn_blocking(move || -> Result<String, String> {
        let mut essais = 0;
        let ecoute = loop {
            match TcpListener::bind("127.0.0.1:8791") {
                Ok(l) => break l,
                Err(_) if essais < 15 => { essais += 1; std::thread::sleep(Duration::from_millis(100)); }
                Err(_) => return Err("Le port 8791 est déjà utilisé par un autre programme.".into()),
            }
        };
        ecoute.set_nonblocking(true).map_err(|e| e.to_string())?;
        let debut = std::time::Instant::now();
        loop {
            if ECOUTE.load(Ordering::SeqCst) != moi { return Err("Connexion annulée.".into()); }
            match ecoute.accept() {
                Ok((mut flux, _)) => {
                    let _ = flux.set_nonblocking(false);
                    let _ = flux.set_read_timeout(Some(Duration::from_secs(5)));
                    let mut tampon = [0u8; 4096];
                    let n = flux.read(&mut tampon).unwrap_or(0);
                    let requete = String::from_utf8_lossy(&tampon[..n]).into_owned();
                    // première ligne : « GET /?code=…&state=… HTTP/1.1 »
                    let cible = requete.lines().next().unwrap_or("").split_whitespace().nth(1).unwrap_or("").to_string();
                    let q = cible.split_once('?').map(|(_, q)| q.to_string()).unwrap_or_default();
                    let ok = q.contains("code=");
                    let corps = format!("<!doctype html><meta charset=utf-8><title>KPlayer</title><body style=\"margin:0;display:grid;place-items:center;height:100vh;background:#17120e;color:#f4efe3;font:20px system-ui\"><div style=\"text-align:center\"><div style=\"font-size:42px;margin-bottom:10px\">{}</div>{}</div>",
                        if ok { "&#10003;" } else { "&#10005;" },
                        if ok { "KPlayer est connecté à Spotify.<br><small style=\"opacity:.7\">Tu peux fermer cet onglet et revenir à la cassette.</small>" } else { "L'autorisation n'a pas abouti.<br><small style=\"opacity:.7\">Tu peux fermer cet onglet et réessayer dans KPlayer.</small>" });
                    let _ = write!(flux, "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nConnection: close\r\nContent-Length: {}\r\n\r\n{}", corps.len(), corps);
                    let _ = flux.flush();
                    if q.contains("code=") || q.contains("error=") { return Ok(q); }
                    // autre requête (icône de l'onglet…) : on continue d'attendre
                }
                Err(e) if e.kind() == ErrorKind::WouldBlock => {
                    if debut.elapsed() > Duration::from_secs(180) { return Err("Délai dépassé : l'autorisation n'est pas revenue.".into()); }
                    std::thread::sleep(Duration::from_millis(100));
                }
                Err(e) => return Err(e.to_string()),
            }
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

// ouvre une page de Spotify dans le navigateur du système (seules ces adresses sont permises)
#[tauri::command]
fn ouvrir_lien(url: String) -> Result<(), String> {
    const OK: &[&str] = &["https://accounts.spotify.com/", "https://developer.spotify.com/", "https://www.spotify.com/", "https://open.spotify.com/"];
    if !OK.iter().any(|p| url.starts_with(p)) { return Err("adresse non permise".into()); }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        std::process::Command::new("rundll32").args(["url.dll,FileProtocolHandler", &url]).creation_flags(0x0800_0000).spawn().map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "macos")]
    { std::process::Command::new("open").arg(&url).spawn().map_err(|e| e.to_string())?; }
    #[cfg(all(unix, not(target_os = "macos")))]
    { std::process::Command::new("xdg-open").arg(&url).spawn().map_err(|e| e.to_string())?; }
    Ok(())
}

fn main() {
    tauri::Builder::default()
        // une seule fenêtre : un 2e lancement envoie ses fichiers à la cassette déjà ouverte
        .plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.show();
                let _ = w.set_focus();
            }
            let fichiers: Vec<String> = argv.into_iter().skip(1).filter(|a| !a.starts_with('-')).collect();
            if !fichiers.is_empty() {
                let _ = app.emit("kplayer-ouvrir", fichiers);
            }
        }))
        // retrouve sa place à l'écran (le plugin la recentre si l'écran a disparu)
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(tauri_plugin_window_state::StateFlags::POSITION)
                .build(),
        )
        .plugin(tauri_plugin_dialog::init())
        .manage(Zones(Mutex::new(Vec::new())))
        .manage(Depart::default())
        .setup(|app| {
            #[cfg(target_os = "macos")]
            {
                mac_fenetre_libre::activer();
                // la place mémorisée a été remise à la création de la fenêtre, avant ce déblocage : macOS l'a peut-être recollée sous la barre de menus.
                // On la remet nous-mêmes : le module refuse une place dont le coin haut-gauche dépasse de l'écran, ce qui arrive souvent avec cette grande fenêtre transparente.
                // Si le lecteur se retrouve hors de l'écran (écran débranché), la page le recentre (voir app.js).
                if let (Some(w), Ok(dir)) = (app.get_webview_window("main"), app.path().app_config_dir()) {
                    let place = std::fs::read_to_string(dir.join(".window-state.json")).ok()
                        .and_then(|t| serde_json::from_str::<serde_json::Value>(&t).ok())
                        .and_then(|v| Some((v["main"]["x"].as_f64()?, v["main"]["y"].as_f64()?)));
                    if let Some((x, y)) = place {
                        let _ = w.set_position(tauri::PhysicalPosition::new(x as i32, y as i32));
                    }
                }
            }
            clics_traversants(app.handle().clone());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![lister, lire_sous_titres, enregistrer_playlist, args_depart, zones, perso, importer_skin, ecouter_spotify, ouvrir_lien, curseur])
        .build(tauri::generate_context!())
        .expect("KPlayer n'a pas pu démarrer")
        .run(|_app, _event| {
            // Mac : double-clic sur un fichier dans le Finder (ou glissé sur l'icône du Dock)
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Opened { urls } = _event {
                ouvrir_depuis_finder(_app, urls);
            }
        });
}

