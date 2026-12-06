//! `agents-tui handler install` (#576): registers this binary as the Linux
//! desktop handler for the `agents-ui://` scheme, via a `.desktop` file
//! (`xdg-mime default ... x-scheme-handler/agents-ui`). The macOS handler
//! is `macos.rs` (#582); Windows is a future subtask of laird/agents-ui#549.

use std::io::Write;
use std::path::{Path, PathBuf};

pub const DESKTOP_FILE_NAME: &str = "agents-tui-open.desktop";

/// The `.desktop` file's text. `Exec` names `exe` (this running binary's own
/// path), not bare `agents-tui`, so the installed entry keeps working
/// however `PATH` changes later.
pub fn desktop_file(exe: &Path) -> String {
    format!(
        "[Desktop Entry]\n\
Type=Application\n\
Name=agents-tui link handler\n\
Comment=Open an agents-ui:// link from the village\n\
Exec={} open %u\n\
NoDisplay=true\n\
MimeType=x-scheme-handler/agents-ui;\n",
        exe.display()
    )
}

/// `<data_local_dir>/applications/agents-tui-open.desktop`
/// (`~/.local/share/applications/...` under XDG defaults).
pub fn desktop_file_path(data_local_dir: &Path) -> PathBuf {
    data_local_dir.join("applications").join(DESKTOP_FILE_NAME)
}

/// Write the desktop entry and register it with `xdg-mime`, or just report
/// what that would do under `--dry-run`. `run` executes `xdg-mime` so the
/// tests can record instead of running it for real.
pub fn install(
    exe: &Path,
    data_local_dir: &Path,
    dry_run: bool,
    mut run: impl FnMut(&str, &[&str]) -> Result<(), String>,
    out: &mut dyn Write,
) -> Result<(), String> {
    let path = desktop_file_path(data_local_dir);
    let contents = desktop_file(exe);
    if dry_run {
        writeln!(out, "would write {}:", path.display()).ok();
        writeln!(out, "{contents}").ok();
        writeln!(out, "would run: xdg-mime default {DESKTOP_FILE_NAME} x-scheme-handler/agents-ui").ok();
        return Ok(());
    }
    let dir = path.parent().ok_or("no parent directory for the desktop file")?;
    std::fs::create_dir_all(dir).map_err(|e| format!("could not create {}: {e}", dir.display()))?;
    std::fs::write(&path, &contents).map_err(|e| format!("could not write {}: {e}", path.display()))?;
    writeln!(out, "wrote {}", path.display()).ok();
    run("xdg-mime", &["default", DESKTOP_FILE_NAME, "x-scheme-handler/agents-ui"])?;
    writeln!(out, "registered agents-ui:// with xdg-mime").ok();
    Ok(())
}

/// Whether `mimeapps.list` text names [`DESKTOP_FILE_NAME`] as a handler of
/// `x-scheme-handler/agents-ui` under `[Default Applications]` or `[Added
/// Associations]` (not `[Removed Associations]`). Pure, for [`needs_repair`].
pub fn registered_in(mimeapps: &str) -> bool {
    let mut in_scope = false;
    mimeapps.lines().any(|line| {
        let line = line.trim();
        if line.starts_with('[') {
            in_scope = matches!(line, "[Default Applications]" | "[Added Associations]");
            return false;
        }
        in_scope
            && line
                .strip_prefix("x-scheme-handler/agents-ui")
                .and_then(|rest| rest.trim_start().strip_prefix('='))
                .is_some_and(|apps| apps.split(';').any(|a| a.trim() == DESKTOP_FILE_NAME))
    })
}

/// A binary fit to be the handler: not a cargo build inside a checkout
/// (`.../target/debug/agents-tui`, gone with its worktree) and not one
/// replaced while it ran (Linux's ` (deleted)` suffix).
pub fn installed_binary(exe: &Path) -> bool {
    let text = exe.to_string_lossy();
    !text.ends_with(" (deleted)") && !text.contains("/target/debug/") && !text.contains("/target/release/")
}

/// The registration made by [`install`] is still in `mimeapps.list` but its
/// `.desktop` file is gone, or names a binary that no longer exists (#617).
/// The browser then hands `agents-ui://` links to an app it can't find. Only
/// a registration this binary made is repaired: a desktop that never ran
/// `handler install` is left alone.
pub fn needs_repair(mimeapps: &str, desktop_file: Option<&str>, exe_exists: impl Fn(&Path) -> bool) -> bool {
    if !registered_in(mimeapps) {
        return false;
    }
    let Some(text) = desktop_file else { return true };
    let exec = text.lines().find_map(|l| l.strip_prefix("Exec="));
    match exec.and_then(|e| e.strip_suffix(" open %u")) {
        Some(bin) => !exe_exists(Path::new(bin)),
        None => false, // someone else's Exec line: theirs to keep
    }
}

/// Rewrite the `.desktop` file when [`needs_repair`] says so. Returns whether
/// it did. `xdg-mime` is not run again: `mimeapps.list` already names the file.
pub fn repair(exe: &Path, data_local_dir: &Path, mimeapps: &str) -> Result<bool, String> {
    let path = desktop_file_path(data_local_dir);
    let current = std::fs::read_to_string(&path).ok();
    if !installed_binary(exe) || !needs_repair(mimeapps, current.as_deref(), |p| p.is_file()) {
        return Ok(false);
    }
    let dir = path.parent().ok_or("no parent directory for the desktop file")?;
    std::fs::create_dir_all(dir).map_err(|e| format!("could not create {}: {e}", dir.display()))?;
    std::fs::write(&path, desktop_file(exe)).map_err(|e| format!("could not write {}: {e}", path.display()))?;
    Ok(true)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn desktop_file_points_exec_at_the_given_binary() {
        let text = desktop_file(Path::new("/opt/agents-tui/agents-tui"));
        assert!(text.contains("Exec=/opt/agents-tui/agents-tui open %u"));
        assert!(text.contains("MimeType=x-scheme-handler/agents-ui;"));
    }

    #[test]
    fn desktop_file_path_is_under_applications() {
        assert_eq!(desktop_file_path(Path::new("/home/x/.local/share")), PathBuf::from("/home/x/.local/share/applications/agents-tui-open.desktop"));
    }

    #[test]
    fn dry_run_writes_nothing_and_runs_nothing() {
        let dir = std::env::temp_dir().join(format!("agents-ui-handler-install-dryrun-{}", std::process::id()));
        let mut out = Vec::new();
        let mut ran = false;
        install(Path::new("/opt/agents-tui"), &dir, true, |_, _| {
            ran = true;
            Ok(())
        }, &mut out)
        .unwrap();
        assert!(!ran);
        assert!(!dir.exists());
        let printed = String::from_utf8(out).unwrap();
        assert!(printed.contains("would write"));
        assert!(printed.contains("would run: xdg-mime"));
    }

    #[test]
    fn install_writes_the_file_and_registers_it() {
        let dir = std::env::temp_dir().join(format!("agents-ui-handler-install-{}", std::process::id()));
        let mut out = Vec::new();
        let mut recorded = Vec::new();
        install(
            Path::new("/opt/agents-tui"),
            &dir,
            false,
            |program, args| {
                recorded.push((program.to_string(), args.iter().map(|a| a.to_string()).collect::<Vec<_>>()));
                Ok(())
            },
            &mut out,
        )
        .unwrap();
        let path = desktop_file_path(&dir);
        assert!(path.exists());
        assert!(std::fs::read_to_string(&path).unwrap().contains("Exec=/opt/agents-tui open %u"));
        assert_eq!(recorded, vec![("xdg-mime".to_string(), vec!["default".to_string(), DESKTOP_FILE_NAME.to_string(), "x-scheme-handler/agents-ui".to_string()])]);
        std::fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn a_failed_xdg_mime_call_is_reported() {
        let dir = std::env::temp_dir().join(format!("agents-ui-handler-install-fail-{}", std::process::id()));
        let mut out = Vec::new();
        let err = install(Path::new("/opt/agents-tui"), &dir, false, |_, _| Err("no xdg-mime on this system".to_string()), &mut out).unwrap_err();
        assert_eq!(err, "no xdg-mime on this system");
        // The file is still written: a human can register it by hand.
        assert!(desktop_file_path(&dir).exists());
        std::fs::remove_dir_all(&dir).ok();
    }

    const REGISTERED: &str = "[Default Applications]\nx-scheme-handler/agents-ui=agents-tui-open.desktop\ntext/html=firefox.desktop\n";

    #[test]
    fn registered_in_reads_any_section_and_lists() {
        assert!(registered_in(REGISTERED));
        assert!(registered_in("[Added Associations]\nx-scheme-handler/agents-ui = other.desktop;agents-tui-open.desktop;\n"));
        assert!(!registered_in("[Default Applications]\nx-scheme-handler/agents-ui=other.desktop\n"));
        assert!(!registered_in("x-scheme-handler/agents-uix=agents-tui-open.desktop\n"));
        assert!(!registered_in(""));
        assert!(!registered_in("[Removed Associations]\nx-scheme-handler/agents-ui=agents-tui-open.desktop\n"));
        assert!(!registered_in("x-scheme-handler/agents-ui=agents-tui-open.desktop\n"), "outside any section");
    }

    #[test]
    fn a_build_inside_a_checkout_is_not_installed_as_the_handler() {
        assert!(installed_binary(Path::new("/home/x/.cargo/bin/agents-tui")));
        assert!(!installed_binary(Path::new("/home/x/src/agents-ui-wt-4/target/debug/agents-tui")));
        assert!(!installed_binary(Path::new("/home/x/src/agents-ui/target/release/agents-tui")));
        assert!(!installed_binary(Path::new("/home/x/.cargo/bin/agents-tui (deleted)")));
    }

    #[test]
    fn a_registration_whose_desktop_file_is_gone_needs_repair() {
        assert!(needs_repair(REGISTERED, None, |_| true));
    }

    #[test]
    fn a_desktop_file_naming_a_missing_binary_needs_repair() {
        let text = desktop_file(Path::new("/gone/agents-tui"));
        assert!(needs_repair(REGISTERED, Some(&text), |p| p != Path::new("/gone/agents-tui")));
        assert!(!needs_repair(REGISTERED, Some(&text), |_| true));
    }

    #[test]
    fn no_registration_or_someone_elses_file_is_left_alone() {
        assert!(!needs_repair("", None, |_| true), "never registered: not ours to add");
        assert!(!needs_repair(REGISTERED, Some("[Desktop Entry]\nExec=/usr/bin/other %u\n"), |_| false));
    }

    #[test]
    fn repair_puts_a_missing_desktop_file_back_once() {
        let dir = std::env::temp_dir().join(format!("agents-ui-handler-repair-{}", std::process::id()));
        // A file this test creates, not `/usr/bin/sh`. The second `repair` calls
        // `is_file` on the Exec path it just wrote. Linux has `/usr/bin/sh`
        // (`/bin` is `usr/bin`); macOS does not — its shell is `/bin/sh` — so
        // there the path is missing, `needs_repair` stays true, and repair
        // rewrites a file the test expected to leave alone. The stand-in also
        // has to sit outside a checkout's `target/`, which `installed_binary`
        // refuses to point a handler at.
        let exe = dir.join("bin").join("agents-tui");
        std::fs::create_dir_all(exe.parent().unwrap()).unwrap();
        std::fs::write(&exe, b"").unwrap();
        assert_eq!(repair(&exe, &dir, REGISTERED), Ok(true));
        assert!(std::fs::read_to_string(desktop_file_path(&dir)).unwrap().contains(&format!("Exec={} open %u", exe.display())));
        assert_eq!(repair(&exe, &dir, REGISTERED), Ok(false), "a working file is not rewritten");
        std::fs::remove_dir_all(&dir).ok();
    }

    #[test]
    fn repair_never_points_the_handler_at_a_checkouts_build() {
        let dir = std::env::temp_dir().join(format!("agents-ui-handler-repair-dev-{}", std::process::id()));
        assert_eq!(repair(Path::new("/src/agents-ui/target/debug/agents-tui"), &dir, REGISTERED), Ok(false));
        assert!(!dir.exists());
    }

    #[test]
    fn repair_writes_nothing_without_a_registration() {
        let dir = std::env::temp_dir().join(format!("agents-ui-handler-repair-none-{}", std::process::id()));
        assert_eq!(repair(Path::new("/opt/agents-tui"), &dir, ""), Ok(false));
        assert!(!dir.exists());
    }
}
