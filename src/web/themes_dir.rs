//! Themes from outside the repo (`--themes-dir DIR`, #606). Every
//! `DIR/<id>/index.js` is a theme, served under `/village/themes/ext/<id>/`
//! and imported by the page (`village/extthemes.js`) after the built-in
//! themes, so a theme can be added without forking or rebuilding agents-tui.
//! The default is `~/.agents-ui/themes/`; a missing directory means no
//! outside themes. `/village/themes/ext/list.js` names them. Only files
//! under DIR are served: no `..`, no dotfiles, and no symlink out of it.
use std::path::{Path, PathBuf};
use std::sync::OnceLock;

use axum::http::{StatusCode, header};
use axum::response::{IntoResponse, Response};

static DIR: OnceLock<Option<PathBuf>> = OnceLock::new();

/// Where the outside themes are, for this process: `--themes-dir`, else
/// `~/.agents-ui/themes/`. Set once, at startup; later calls change nothing.
pub fn set(dir: Option<PathBuf>) {
    if let Some(d) = dir.as_ref().filter(|d| !d.is_dir()) {
        eprintln!("agents-tui: warning: --themes-dir {} is not a directory; no outside themes are loaded", d.display());
    }
    let dir = dir.or_else(|| std::env::var_os("HOME").map(|h| PathBuf::from(h).join(".agents-ui/themes")));
    let _ = DIR.set(dir);
}

fn dir() -> Option<&'static Path> {
    DIR.get_or_init(|| None).as_deref()
}

/// A theme id as a folder name may give it: what `?theme=` and the picker
/// can carry, so no quoting is ever needed.
fn is_id(s: &str) -> bool {
    !s.is_empty() && s.len() <= 64 && s.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-' || b == b'_')
}

/// The themes in `dir`: each folder whose name is an id and which has an
/// `index.js`, sorted.
pub fn theme_ids(dir: &Path) -> Vec<String> {
    let mut ids: Vec<String> = std::fs::read_dir(dir)
        .into_iter()
        .flatten()
        .flatten()
        .filter_map(|e| e.file_name().into_string().ok())
        .filter(|id| is_id(id) && dir.join(id).join("index.js").is_file())
        .collect();
    ids.sort();
    ids
}

/// `list.js`: the ids, as the module `extthemes.js` imports.
pub fn list_js(ids: &[String]) -> String {
    format!("export default {};\n", serde_json::to_string(ids).unwrap_or_else(|_| "[]".into()))
}

/// The file `rel` (`<id>/<path>`) names under `dir`, if it is one this may
/// serve: no part empty, `.`-led or `..`, and still inside its theme's
/// folder once symlinks are resolved. The folder itself may be a symlink
/// (a theme being worked on elsewhere, linked in); nothing in it may lead out.
pub fn resolve(dir: &Path, rel: &str) -> Option<PathBuf> {
    let parts: Vec<&str> = rel.split('/').collect();
    if parts.len() < 2 || !is_id(parts[0]) || parts.iter().any(|p| p.is_empty() || p.starts_with('.') || p.contains('\\')) {
        return None;
    }
    let theme = dir.join(parts[0]).canonicalize().ok()?;
    let file = theme.join(parts[1..].iter().collect::<PathBuf>()).canonicalize().ok()?;
    (file.starts_with(&theme) && file.is_file()).then_some(file)
}

/// What a theme's file is served as; any other kind is not served.
fn content_type(path: &Path) -> Option<&'static str> {
    Some(match path.extension()?.to_str()? {
        "js" | "mjs" => "text/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "json" => "application/json",
        "png" => "image/png",
        "svg" => "image/svg+xml",
        _ => return None,
    })
}

/// `GET /village/themes/ext/<rel>`: `list.js`, or a theme's file.
pub async fn serve(rel: &str) -> Response {
    serve_from(dir(), rel).await
}

pub(crate) async fn serve_from(dir: Option<&Path>, rel: &str) -> Response {
    const JS: &str = "text/javascript; charset=utf-8";
    if rel == "list.js" {
        let ids = dir.map(theme_ids).unwrap_or_default();
        return ([(header::CONTENT_TYPE, JS), (header::CACHE_CONTROL, "no-store")], list_js(&ids)).into_response();
    }
    let Some((file, ty)) = dir.and_then(|d| resolve(d, rel)).and_then(|f| content_type(&f).map(|t| (f, t))) else {
        return StatusCode::NOT_FOUND.into_response();
    };
    match tokio::fs::read(&file).await {
        Ok(body) => ([(header::CONTENT_TYPE, ty), (header::CACHE_CONTROL, "no-cache")], body).into_response(),
        Err(_) => StatusCode::NOT_FOUND.into_response(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fixture(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("agents-ui-themes-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        for (path, body) in [
            ("dusk/index.js", "registerTheme({ id: 'dusk' });"),
            ("dusk/art/roof.js", "export const R = 1;"),
            ("dusk/.secret.js", "x"),
            ("dusk/notes.txt", "x"),
            ("no-index/readme.js", "x"),
            ("Bad Name/index.js", "x"),
        ] {
            let p = d.join("themes").join(path);
            std::fs::create_dir_all(p.parent().unwrap()).unwrap();
            std::fs::write(p, body).unwrap();
        }
        std::fs::write(d.join("outside.js"), "secret").unwrap();
        d
    }

    async fn body(r: Response) -> (StatusCode, String) {
        let status = r.status();
        let b = axum::body::to_bytes(r.into_body(), 1 << 20).await.unwrap();
        (status, String::from_utf8_lossy(&b).into_owned())
    }

    #[test]
    fn each_folder_with_an_index_js_and_an_id_for_a_name_is_a_theme() {
        let d = fixture("ids");
        assert_eq!(theme_ids(&d.join("themes")), vec!["dusk"]);
        assert_eq!(theme_ids(&d.join("missing")), Vec::<String>::new());
        assert_eq!(list_js(&["a".into(), "b-2".into()]), "export default [\"a\",\"b-2\"];\n");
    }

    #[tokio::test]
    async fn a_themes_files_are_served_and_nothing_outside_it() {
        let d = fixture("serve");
        let root = d.join("themes");
        let (s, b) = body(serve_from(Some(&root), "dusk/index.js").await).await;
        assert_eq!((s, b.as_str()), (StatusCode::OK, "registerTheme({ id: 'dusk' });"));
        assert_eq!(body(serve_from(Some(&root), "dusk/art/roof.js").await).await.0, StatusCode::OK);
        assert_eq!(body(serve_from(Some(&root), "list.js").await).await.1, "export default [\"dusk\"];\n");
        assert_eq!(body(serve_from(None, "list.js").await).await.1, "export default [];\n");
        for bad in ["dusk/../../outside.js", "../outside.js", "dusk/.secret.js", "dusk/notes.txt", "dusk//index.js", "dusk", "dusk/missing.js", "Bad Name/index.js", "dusk\\..\\x.js"] {
            assert_eq!(serve_from(Some(&root), bad).await.status(), StatusCode::NOT_FOUND, "{bad}");
        }
        assert_eq!(serve_from(None, "dusk/index.js").await.status(), StatusCode::NOT_FOUND);
    }

    #[cfg(unix)]
    #[tokio::test]
    async fn a_symlink_out_of_the_theme_is_not_followed() {
        let d = fixture("link");
        std::os::unix::fs::symlink(d.join("outside.js"), d.join("themes/dusk/leak.js")).unwrap();
        assert_eq!(serve_from(Some(&d.join("themes")), "dusk/leak.js").await.status(), StatusCode::NOT_FOUND);
        // A theme folder linked in from elsewhere is served.
        std::os::unix::fs::symlink(d.join("themes/dusk"), d.join("themes/linked")).unwrap();
        assert_eq!(serve_from(Some(&d.join("themes")), "linked/index.js").await.status(), StatusCode::OK);
    }
}
