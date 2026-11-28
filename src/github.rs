use anyhow::{Context, Result};
use std::path::Path;
use std::time::Duration;
use tokio::sync::mpsc;

use crate::model::featurebatch::{BATCH, FeatureParents, Parent, batch_args, batch_links_from_json, quiet_for};
use crate::model::issue::{FEATURE_PARENTS_QUERY, FeatureLink, GhIssueJson, GitHubIssue};
use crate::project_management::ProjectManagementClient;
use crate::transport::ServerTransport;

/// Classified GitHub CLI errors.
#[derive(Debug, Clone)]
pub enum GhError {
    /// gh binary not installed
    NotInstalled,
    /// Authentication required (expired token, not logged in)
    AuthRequired(String),
    /// Repository not found on GitHub
    RepoNotFound(String),
    /// Transient error (network, timeout, etc.)
    Transient(String),
}

impl std::fmt::Display for GhError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            GhError::NotInstalled => {
                let hint = if cfg!(target_os = "macos") {
                    "Install with: brew install gh"
                } else {
                    "Install from: https://cli.github.com/"
                };
                write!(f, "gh CLI not installed. {hint}")
            }
            GhError::AuthRequired(msg) => {
                write!(f, "GitHub auth required. Run: gh auth login ({msg})")
            }
            GhError::RepoNotFound(msg) => write!(f, "GitHub repo not found: {msg}"),
            GhError::Transient(msg) => write!(f, "GitHub error: {msg}"),
        }
    }
}

/// Classify a gh CLI stderr message into a GhError variant.
fn classify_gh_error(stderr: &str) -> GhError {
    let lower = stderr.to_lowercase();
    if lower.contains("not logged in")
        || lower.contains("token expired")
        || lower.contains("authentication")
        || lower.contains("auth login")
        || lower.contains("401")
    {
        GhError::AuthRequired(stderr.trim().to_string())
    } else if lower.contains("could not resolve to a repository")
        || lower.contains("repository not found")
    {
        GhError::RepoNotFound(stderr.trim().to_string())
    } else {
        GhError::Transient(stderr.trim().to_string())
    }
}

/// Check if gh is installed and authenticated.
/// Returns `None` if everything is OK, or `Some(GhError)` describing the problem.
pub async fn check_gh_auth(transport: &ServerTransport) -> Option<GhError> {
    if !transport.command_exists("gh").await {
        return Some(GhError::NotInstalled);
    }

    let output = transport
        .read("gh", &["auth".to_string(), "status".to_string()], None)
        .await;

    match output {
        Ok(o) if o.status.success() => None,
        Ok(o) => {
            let stderr = String::from_utf8_lossy(&o.stderr);
            Some(GhError::AuthRequired(stderr.trim().to_string()))
        }
        Err(e) => Some(GhError::Transient(e.to_string())),
    }
}

fn repo_owner_from_remote(remote: &str) -> Option<String> {
    if let Some(rest) = remote.trim().strip_prefix("https://github.com/") {
        return rest
            .split('/')
            .next()
            .filter(|s| !s.is_empty())
            .map(ToString::to_string);
    }
    if let Some(rest) = remote.trim().strip_prefix("git@github.com:") {
        return rest
            .split('/')
            .next()
            .filter(|s| !s.is_empty())
            .map(ToString::to_string);
    }
    None
}

/// The `https://github.com/<owner>/<repo>` page for a git remote URL, in any
/// of the forms git accepts for GitHub (`https://…(.git)`, `git@github.com:…`,
/// `ssh://git@github.com/…`). `None` for remotes that aren't on GitHub.
pub fn repo_web_url(remote: &str) -> Option<String> {
    let remote = remote.trim();
    let path = ["https://github.com/", "http://github.com/", "git@github.com:", "ssh://git@github.com/"]
        .iter()
        .find_map(|prefix| remote.strip_prefix(prefix))?;
    let path = path.trim_end_matches('/');
    let path = path.strip_suffix(".git").unwrap_or(path);
    let mut parts = path.split('/');
    match (parts.next(), parts.next(), parts.next()) {
        (Some(owner), Some(repo), None) if !owner.is_empty() && !repo.is_empty() => {
            Some(format!("https://github.com/{owner}/{repo}"))
        }
        _ => None,
    }
}

/// The GitHub page of the repo at `repo_path`, from its `origin` remote.
/// `None` when there is no origin or it isn't on GitHub.
pub async fn origin_web_url(transport: &ServerTransport, repo_path: &Path) -> Option<String> {
    let args = ["remote", "get-url", "origin"].map(String::from);
    let output = transport.read("git", &args, Some(repo_path)).await.ok()?;
    output
        .status
        .success()
        .then(|| repo_web_url(&String::from_utf8_lossy(&output.stdout)))
        .flatten()
}

/// Return the list of logged-in gh usernames (one per line from `gh auth status`).
async fn list_gh_users(transport: &ServerTransport) -> Vec<String> {
    let Ok(o) = transport
        .read(
            "gh",
            &["auth".to_string(), "status".to_string()],
            None,
        )
        .await
    else {
        return vec![];
    };
    // `gh auth status` prints to stderr; lines like "✓ Logged in to github.com account foo (keyring)"
    let text = String::from_utf8_lossy(&o.stderr);
    text.lines()
        .filter_map(|line| {
            let line = line.trim();
            // Match "Logged in to github.com account <username>"
            let marker = "account ";
            let pos = line.find(marker)?;
            let rest = &line[pos + marker.len()..];
            let user = rest.split_whitespace().next()?;
            if user.is_empty() { None } else { Some(user.to_string()) }
        })
        .collect()
}

/// Return the currently active gh username, or None on failure.
async fn current_gh_user(transport: &ServerTransport, repo_path: &Path) -> Option<String> {
    let o = transport
        .read(
            "gh",
            &[
                "api".to_string(),
                "user".to_string(),
                "--jq".to_string(),
                ".login".to_string(),
            ],
            Some(repo_path),
        )
        .await
        .ok()?;
    if o.status.success() {
        Some(String::from_utf8_lossy(&o.stdout).trim().to_string())
    } else {
        None
    }
}

/// Switch gh to `user` and return true on success.
async fn switch_gh_user(transport: &ServerTransport, user: &str) -> bool {
    transport
        .output(
            "gh",
            &[
                "auth".to_string(),
                "switch".to_string(),
                "--user".to_string(),
                user.to_string(),
            ],
            None,
        )
        .await
        .map(|o| o.status.success())
        .unwrap_or(false)
}

/// Return true if the current active gh account can reach `repo_path`'s origin repo.
async fn gh_can_access_repo(transport: &ServerTransport, repo_path: &Path) -> bool {
    transport
        .read(
            "gh",
            &[
                "repo".to_string(),
                "view".to_string(),
                "--json".to_string(),
                "name".to_string(),
            ],
            Some(repo_path),
        )
        .await
        .map(|o| o.status.success())
        .unwrap_or(false)
}

/// Ensure `gh` is using a profile that can access the repo.
///
/// Strategy:
/// 1. If the current profile already works, do nothing.
/// 2. Try the profile whose username matches the repo owner.
/// 3. If that fails (org repo, member account, etc.), try every other configured profile.
/// 4. Log a warning only if no profile works.
pub async fn ensure_gh_auth_for_repo(transport: &ServerTransport, repo_path: &Path) {
    // Fast path: current profile already has access.
    if gh_can_access_repo(transport, repo_path).await {
        return;
    }

    let remote = match transport
        .read(
            "git",
            &[
                "remote".to_string(),
                "get-url".to_string(),
                "origin".to_string(),
            ],
            Some(repo_path),
        )
        .await
    {
        Ok(o) if o.status.success() => String::from_utf8_lossy(&o.stdout).trim().to_string(),
        _ => return,
    };

    let owner = repo_owner_from_remote(&remote);
    let current = current_gh_user(transport, repo_path).await;
    let all_users = list_gh_users(transport).await;

    // Build candidate list: owner-matching account first, then all others.
    let mut candidates: Vec<String> = Vec::new();
    if let Some(ref o) = owner {
        if all_users.iter().any(|u| u == o) {
            candidates.push(o.clone());
        }
    }
    for u in &all_users {
        if Some(u) != current.as_ref() && !candidates.contains(u) {
            candidates.push(u.clone());
        }
    }

    for user in &candidates {
        tracing::info!(
            "Trying gh profile '{user}' for repo at {}",
            repo_path.display()
        );
        if switch_gh_user(transport, user).await && gh_can_access_repo(transport, repo_path).await {
            tracing::info!("Switched gh auth to '{user}' for repo at {}", repo_path.display());
            return;
        }
    }

    tracing::warn!(
        "No configured gh profile can access repo at {} (tried: {})",
        repo_path.display(),
        candidates.join(", ")
    );
}

/// Run a repo-scoped `gh` command after ensuring the matching GitHub profile is active.
/// Not timed out: use it for a command that changes something (a comment, a
/// label, an approval), which must not be killed partway, and
/// [`gh_repo_read`] for one that only reads.
pub async fn gh_repo_output(
    transport: &ServerTransport,
    repo_path: &Path,
    args: &[String],
) -> Result<std::process::Output> {
    ensure_gh_auth_for_repo(transport, repo_path).await;
    transport.output("gh", args, Some(repo_path)).await
}

/// [`gh_repo_output`] for a `gh` command that only reads: it gives up after
/// [`crate::transport::READ_TIMEOUT`] instead of holding the board when `gh`
/// hangs on a host that still answers ssh (#590). The profile check before it
/// bounds its own reads, but a `gh auth switch` it makes is not timed out:
/// that changes the active account and must not be killed partway.
pub async fn gh_repo_read(
    transport: &ServerTransport,
    repo_path: &Path,
    args: &[String],
) -> Result<std::process::Output> {
    ensure_gh_auth_for_repo(transport, repo_path).await;
    transport.read("gh", args, Some(repo_path)).await
}

/// Fetch open issues for the repo at the given path using `gh`.
pub async fn fetch_issues(
    transport: &ServerTransport,
    repo_path: &Path,
) -> std::result::Result<Vec<GitHubIssue>, GhError> {
    let output = gh_repo_read(
        transport,
        repo_path,
        &[
            "issue".to_string(),
            "list".to_string(),
            "--state".to_string(),
            "open".to_string(),
            "--limit".to_string(),
            "100".to_string(),
            "--json".to_string(),
            // `body` for the dependency lines (see `parse_dependencies`).
            "number,title,state,labels,url,body".to_string(),
        ],
    )
    .await
    .map_err(|e| GhError::Transient(e.to_string()))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(classify_gh_error(&stderr));
    }

    parse_issues_json(&output.stdout).map_err(|e| GhError::Transient(e.to_string()))
}

/// Recently closed issues: what landed work was, once its issue closed.
pub async fn fetch_closed_issues(transport: &ServerTransport, repo_path: &Path) -> std::result::Result<Vec<GitHubIssue>, GhError> {
    let args: Vec<String> = ["issue", "list", "--state", "closed", "--limit", "200", "--json", "number,title,state,labels,url"]
        .iter()
        .map(|s| s.to_string())
        .collect();
    let output = gh_repo_read(transport, repo_path, &args).await.map_err(|e| GhError::Transient(e.to_string()))?;
    if !output.status.success() {
        return Err(classify_gh_error(&String::from_utf8_lossy(&output.stderr)));
    }
    parse_issues_json(&output.stdout).map_err(|e| GhError::Transient(e.to_string()))
}

/// The merge job's comments on issues updated in the last two days, as
/// `(issue, createdAt, body)`: where the gate handed work back (#431). One
/// search, not a call per issue; only comments that look like the job's.
pub async fn fetch_merge_comments(transport: &ServerTransport, repo_path: &Path) -> std::result::Result<Vec<(u32, String, String)>, GhError> {
    let since = (chrono::Utc::now() - chrono::Duration::days(2)).format("%Y-%m-%d").to_string();
    let search = format!("\"Auto-merge to\" in:comments updated:>={since}");
    let args: Vec<String> = ["issue", "list", "--state", "all", "--limit", "50", "--search", &search, "--json", "number,comments"]
        .iter()
        .map(|s| s.to_string())
        .collect();
    let output = gh_repo_read(transport, repo_path, &args).await.map_err(|e| GhError::Transient(e.to_string()))?;
    if !output.status.success() {
        return Err(classify_gh_error(&String::from_utf8_lossy(&output.stderr)));
    }
    Ok(parse_merge_comments(&output.stdout))
}

/// `gh issue list --json number,comments` → the comments that start like the merge job's.
pub fn parse_merge_comments(bytes: &[u8]) -> Vec<(u32, String, String)> {
    #[derive(serde::Deserialize)]
    struct Comment {
        #[serde(default)]
        body: String,
        #[serde(default, rename = "createdAt")]
        created_at: String,
    }
    #[derive(serde::Deserialize)]
    struct Issue {
        number: u32,
        #[serde(default)]
        comments: Vec<Comment>,
    }
    let issues: Vec<Issue> = serde_json::from_slice(bytes).unwrap_or_default();
    issues
        .into_iter()
        .flat_map(|i| {
            i.comments
                .into_iter()
                .filter(|c| c.body.contains("**Auto-merge to "))
                .map(move |c| (i.number, c.created_at, c.body))
        })
        .collect()
}

/// Spawn a background task that periodically fetches issues.
/// Stops retrying on permanent errors (auth, repo not found) and sends a warning event.
pub fn spawn_issue_fetcher(
    transport: ServerTransport,
    repo_path: std::path::PathBuf,
    project_name: String,
    tx: mpsc::UnboundedSender<crate::event::Event>,
    interval: Duration,
) -> tokio::task::JoinHandle<()> {
    tokio::spawn(async move {
        let mut ticker = tokio::time::interval(interval);
        loop {
            ticker.tick().await;
            match fetch_issues(&transport, &repo_path).await {
                Ok(issues) => {
                    if tx
                        .send(crate::event::Event::IssuesUpdated {
                            project_name: project_name.clone(),
                            issues,
                        })
                        .is_err()
                    {
                        tracing::debug!(
                            "Issue fetcher channel closed for {}, stopping watcher",
                            project_name
                        );
                        break;
                    }
                }
                Err(
                    ref e @ (GhError::AuthRequired(_)
                    | GhError::RepoNotFound(_)
                    | GhError::NotInstalled),
                ) => {
                    let message = e.to_string();
                    tracing::warn!("Stopping issue fetch for {project_name}: {message}");
                    if let Err(send_err) = tx.send(crate::event::Event::GhWarning {
                        project_name: project_name.clone(),
                        message,
                    }) {
                        tracing::debug!(
                            "Failed to send gh warning event for {}: {}",
                            project_name,
                            send_err
                        );
                    }
                    break; // Don't retry permanent errors
                }
                Err(GhError::Transient(msg)) => {
                    tracing::warn!("Failed to fetch issues for {project_name}: {msg}");
                }
            }
        }
    })
}

/// The repository's feature parents, open and recently closed, and the
/// GraphQL budget left: one round trip. `None` when `gh` fails.
pub async fn fetch_feature_parents(transport: &ServerTransport, repo_path: &Path) -> Option<FeatureParents> {
    let args: Vec<String> = ["api", "graphql", "-F", "owner={owner}", "-F", "name={repo}", "-f"]
        .iter()
        .map(|s| s.to_string())
        .chain(std::iter::once(format!("query={FEATURE_PARENTS_QUERY}")))
        .collect();
    match gh_repo_read(transport, repo_path, &args).await {
        Ok(o) if o.status.success() => FeatureParents::from_json(&o.stdout),
        Ok(o) => {
            tracing::debug!("feature parents: {}", String::from_utf8_lossy(&o.stderr).trim());
            None
        }
        Err(e) => {
            tracing::debug!("feature parents: {e}");
            None
        }
    }
}

/// One batch of parents' feature links (`featurebatch.rs`): one round trip.
/// The parents GitHub answered, even when `gh` exits non-zero for an error in
/// another's part; `None` when nothing could be read.
pub async fn fetch_feature_batch(transport: &ServerTransport, repo_path: &Path, parents: Vec<Parent>) -> Option<Vec<(u32, Option<FeatureLink>)>> {
    let output = gh_repo_read(transport, repo_path, &batch_args(&parents))
        .await
        .map_err(|e| tracing::debug!("feature links: {e}"))
        .ok()?;
    // `gh` exits non-zero when any alias has an error (one parent gone, one
    // search refused), and still prints the rest: keep what was answered.
    if !output.status.success() {
        tracing::debug!("feature links: {}", String::from_utf8_lossy(&output.stderr).trim());
    }
    batch_links_from_json(&output.stdout, &parents)
}

/// Below this much GraphQL budget the village stops reading feature links
/// and leaves the rest to the swarm's claims and merges (#611).
pub const LOW_BUDGET: u64 = 1000;
/// A closed parent's link is read again after this long, or when it changes.
pub const CLOSED_TTL: Duration = Duration::from_secs(3600);
/// An open parent with no sub-issues is linked by a `Sub-task of #N` search,
/// and GitHub's search budget is far smaller than the rest: its link is
/// reused at least this long.
pub const SEARCH_TTL: Duration = Duration::from_secs(600);
/// A parent GitHub didn't answer is asked for again after this long (after
/// [`SEARCH_TTL`] when it needs a search), not on every refresh.
pub const RETRY: Duration = Duration::from_secs(120);

struct Cached {
    at: std::time::Instant,
    updated: String,
    link: Option<FeatureLink>,
    /// The last ask went unanswered: due again after [`RETRY`], whatever
    /// changed. `link` is what was read before, if anything.
    retry: bool,
}

/// Feature links, read a batch at a time and reused (#611): an open parent's
/// for a TTL ([`SEARCH_TTL`] at least for one found by search), a closed
/// one's for [`CLOSED_TTL`] or until its `updatedAt` changes. A refresh costs
/// the parents query and one query per [`BATCH`] parents that are due,
/// however many there are; the parents that need a search are batched apart,
/// so a refused search costs only their links. While the budget is below
/// [`LOW_BUDGET`] nothing is asked until it resets: the last links are shown.
pub struct FeatureLinks {
    ttl: Duration,
    cache: std::sync::Mutex<std::collections::HashMap<(std::path::PathBuf, u32), Cached>>,
    /// Per repo: the parents last listed, and until when to hold back.
    last: std::sync::Mutex<std::collections::HashMap<std::path::PathBuf, FeatureParents>>,
    quiet: std::sync::Mutex<std::collections::HashMap<std::path::PathBuf, std::time::Instant>>,
}

impl FeatureLinks {
    pub fn new(ttl: Duration) -> Self {
        Self { ttl, cache: Default::default(), last: Default::default(), quiet: Default::default() }
    }

    /// The repository's feature links, open then closed (`closed: true`).
    pub async fn features(&self, transport: &ServerTransport, repo_path: &Path) -> Vec<FeatureLink> {
        self.features_with(repo_path, || fetch_feature_parents(transport, repo_path), |b| fetch_feature_batch(transport, repo_path, b)).await
    }

    /// [`Self::features`], asking `parents` for the parent list and `batch`
    /// for each batch of links (tests count the calls).
    pub async fn features_with<P, B, PF, BF>(&self, repo: &Path, parents: P, batch: B) -> Vec<FeatureLink>
    where
        P: FnOnce() -> PF,
        PF: std::future::Future<Output = Option<FeatureParents>>,
        B: Fn(Vec<Parent>) -> BF,
        BF: std::future::Future<Output = Option<Vec<(u32, Option<FeatureLink>)>>>,
    {
        let quiet = self.quiet.lock().ok().and_then(|q| q.get(repo).copied()).is_some_and(|until| std::time::Instant::now() < until);
        if quiet {
            return self.shown(repo);
        }
        let Some(listed) = parents().await else {
            return self.shown(repo);
        };
        if let Some(rate) = listed.rate.as_ref().filter(|r| r.remaining < LOW_BUDGET) {
            let hold = quiet_for(rate.reset_at, chrono::Utc::now());
            tracing::warn!(
                "{}: GitHub's GraphQL budget is low ({} left): the village holds its feature links for {}s, until it resets, so the swarm's claims and merges keep theirs",
                repo.display(),
                rate.remaining,
                hold.as_secs()
            );
            if let Ok(mut q) = self.quiet.lock() {
                q.insert(repo.to_path_buf(), std::time::Instant::now() + hold);
            }
            self.remember(repo, listed);
            return self.shown(repo);
        }
        let due = |p: &Parent, ttl: Duration, closed: bool| {
            self.cache.lock().ok().is_none_or(|c| match c.get(&(repo.to_path_buf(), p.number)) {
                None => true,
                Some(e) if e.retry => e.at.elapsed() >= if p.subs { RETRY.min(ttl) } else { SEARCH_TTL },
                Some(e) => e.at.elapsed() >= ttl || (closed && e.updated != p.updated),
            })
        };
        let stale: Vec<Parent> = listed
            .open
            .iter()
            .filter(|p| due(p, if p.subs { self.ttl } else { self.ttl.max(SEARCH_TTL) }, false))
            .chain(listed.closed.iter().filter(|p| due(p, CLOSED_TTL, true)))
            .cloned()
            .collect();
        let (linked, searched): (Vec<Parent>, Vec<Parent>) = stale.into_iter().partition(|p| p.subs);
        for chunk in linked.chunks(BATCH).chain(searched.chunks(BATCH)) {
            let got = batch(chunk.to_vec()).await;
            let Ok(mut c) = self.cache.lock() else { continue };
            for p in chunk {
                let key = (repo.to_path_buf(), p.number);
                match got.as_ref().and_then(|links| links.iter().find(|(n, _)| *n == p.number)) {
                    Some((_, link)) => {
                        c.insert(key, Cached { at: std::time::Instant::now(), updated: p.updated.clone(), link: link.clone(), retry: false });
                    }
                    // Not answered (the batch failed, or this parent's part
                    // of it): what was read before stands, and it is asked
                    // for again after RETRY, not on every refresh. A failed
                    // read never hides a link already shown.
                    None => {
                        let link = c.get(&key).and_then(|e| e.link.clone());
                        let updated = c.get(&key).map(|e| e.updated.clone()).unwrap_or_default();
                        c.insert(key, Cached { at: std::time::Instant::now(), updated, link, retry: true });
                    }
                }
            }
        }
        // Parents no longer listed are let go.
        if let Ok(mut c) = self.cache.lock() {
            let listed_now = |n: u32| listed.open.iter().chain(&listed.closed).any(|p| p.number == n);
            c.retain(|(r, n), _| r != repo || listed_now(*n));
        }
        self.remember(repo, listed);
        self.shown(repo)
    }

    fn remember(&self, repo: &Path, listed: FeatureParents) {
        if let Ok(mut l) = self.last.lock() {
            l.insert(repo.to_path_buf(), listed);
        }
    }

    /// Make `parent`'s entry `by` older (tests).
    #[cfg(test)]
    pub(crate) fn age(&self, repo: &Path, parent: u32, by: Duration) {
        if let Some(e) = self.cache.lock().unwrap().get_mut(&(repo.to_path_buf(), parent)) {
            e.at = e.at.checked_sub(by).unwrap_or(e.at);
        }
    }

    /// The links of the parents last listed, as last read.
    fn shown(&self, repo: &Path) -> Vec<FeatureLink> {
        let (Ok(last), Ok(cache)) = (self.last.lock(), self.cache.lock()) else { return Vec::new() };
        let Some(listed) = last.get(repo) else { return Vec::new() };
        let link = |p: &Parent| cache.get(&(repo.to_path_buf(), p.number)).and_then(|e| e.link.clone());
        let open = listed.open.iter().filter_map(link);
        let closed = listed.closed.iter().filter_map(link).map(|l| FeatureLink { closed: true, ..l });
        open.chain(closed).collect()
    }
}

fn parse_issues_json(bytes: &[u8]) -> Result<Vec<GitHubIssue>> {
    let raw: Vec<GhIssueJson> =
        serde_json::from_slice(bytes).context("Failed to parse gh issue list JSON")?;

    Ok(raw.into_iter().map(GitHubIssue::from).collect())
}

#[cfg(test)]
mod tests {
    #[test]
    fn merge_comments_are_the_jobs_own_with_their_times() {
        let json = br#"[
            {"number": 405, "comments": [
                {"body": "\u2699 claim", "createdAt": "2026-11-10T01:36:52Z"},
                {"body": "\u26a0\ufe0f **Auto-merge to `master` hit a conflict** on branch `feature/issue-405`", "createdAt": "2026-11-10T01:46:14Z"}
            ]},
            {"number": 12, "comments": []}
        ]"#;
        let got = crate::github::parse_merge_comments(json);
        assert_eq!(got.len(), 1);
        assert_eq!((got[0].0, got[0].1.as_str()), (405, "2026-11-10T01:46:14Z"));
        assert!(got[0].2.contains("hit a conflict"));
        assert!(crate::github::parse_merge_comments(b"not json").is_empty());
    }

    /// These web pages' `gh` calls only read, so they give up after the read
    /// timeout instead of holding a page when `gh` hangs (#592). A guard, not
    /// a proof: it checks which helper each file names.
    #[test]
    fn web_pages_read_gh_with_a_timeout() {
        for (name, src) in [
            ("crossrepo.rs", include_str!("web/crossrepo.rs")),
            ("github.rs", include_str!("web/github.rs")),
            ("travel.rs", include_str!("web/travel.rs")),
            ("issue.rs", include_str!("web/issue.rs")),
        ] {
            assert!(src.contains("gh_repo_read("), "src/web/{name} reads gh with gh_repo_read");
            assert!(!src.contains("gh_repo_output("), "src/web/{name}: use gh_repo_read for a read, not the unbounded gh_repo_output");
        }
        // Deployments, releases, tags and the build page's check runs come
        // from each file's own `gh api` GET helper.
        for (name, src) in [("deployments.rs", include_str!("web/deployments.rs")), ("build.rs", include_str!("web/build.rs"))] {
            let gh_api = &src[src.find("async fn gh_api(").unwrap_or_else(|| panic!("src/web/{name} has gh_api"))..];
            let gh_api = &gh_api[..gh_api.find("\n}\n").expect("gh_api ends")];
            assert!(gh_api.contains("transport.read(\"gh\""), "src/web/{name}'s gh_api reads with transport.read");
        }
        assert!(!include_str!("web/since.rs").contains("output(\"gh\""), "src/web/since.rs lists with transport.read");
        // #594: the decision dialogs check the issue's labels, flaky searches
        // and reads before it writes, and breakage reads job logs.
        for (name, src) in [("decisions.rs", include_str!("web/decisions.rs")), ("proposals.rs", include_str!("web/proposals.rs"))] {
            assert!(src.contains(".read(view.program") && !src.contains(".output(view.program"), "src/web/{name} views the issue with transport.read");
        }
        let flaky = include_str!("web/flaky.rs");
        assert!(flaky.contains("ask(read(client.search_open_issues(") && flaky.contains("ask(read(client.view_issue_json("), "src/web/flaky.rs searches and views with transport.read");
        let breakage = include_str!("web/breakage.rs");
        assert!(breakage.contains("read_within(READ_LIMIT") && !breakage.contains("timeout(READ_LIMIT, transport.output"), "src/web/breakage.rs kills a job-log read that runs out of time");
    }

    use super::{
        GhError, classify_gh_error, parse_issues_json, repo_owner_from_remote,
        repo_web_url,
    };
    use crate::model::issue::IssueState;

    #[test]
    fn parses_gh_issue_json_into_issue_models() {
        let issues = parse_issues_json(
            br#"[{
                "number": 12,
                "title": "Fix reconnect bootstrap",
                "state": "OPEN",
                "labels": [{"name":"P1"},{"name":"working"}]
            }]"#,
        )
        .unwrap();

        assert_eq!(issues.len(), 1);
        assert_eq!(issues[0].number, 12);
        assert_eq!(issues[0].state, IssueState::Open);
        assert!(issues[0].labels.contains(&"P1".to_string()));
    }

    #[test]
    fn parses_updated_at_from_gh_json() {
        let issues = parse_issues_json(
            br#"[{
                "number": 5,
                "title": "Recent issue",
                "state": "OPEN",
                "labels": [],
                "updatedAt": "2024-01-15T10:30:00Z"
            }]"#,
        )
        .unwrap();
        assert!(issues[0].updated_at.is_some());
    }

    #[test]
    fn parses_missing_updated_at_as_none() {
        let issues = parse_issues_json(
            br#"[{
                "number": 6,
                "title": "Old format issue",
                "state": "OPEN",
                "labels": []
            }]"#,
        )
        .unwrap();
        assert!(issues[0].updated_at.is_none());
    }

    #[test]
    fn rejects_invalid_issue_json() {
        assert!(parse_issues_json(br#"{"not":"an array"}"#).is_err());
    }

    #[test]
    fn classifies_auth_errors() {
        assert!(matches!(
            classify_gh_error("To get started with GitHub CLI, please run:  gh auth login"),
            GhError::AuthRequired(_)
        ));
        assert!(matches!(
            classify_gh_error("token expired"),
            GhError::AuthRequired(_)
        ));
        assert!(matches!(
            classify_gh_error("HTTP 401: Bad credentials"),
            GhError::AuthRequired(_)
        ));
    }

    #[test]
    fn classifies_repo_not_found() {
        assert!(matches!(
            classify_gh_error(
                "GraphQL: Could not resolve to a Repository with the name 'org/repo'. (repository)"
            ),
            GhError::RepoNotFound(_)
        ));
    }

    #[test]
    fn classifies_transient_errors() {
        assert!(matches!(
            classify_gh_error("error connecting to api.github.com"),
            GhError::Transient(_)
        ));
    }

    #[test]
    fn extracts_repo_owner_from_supported_remote_urls() {
        assert_eq!(
            repo_owner_from_remote("https://github.com/acme/widgets.git"),
            Some("acme".to_string())
        );
        assert_eq!(
            repo_owner_from_remote("git@github.com:acme/widgets.git"),
            Some("acme".to_string())
        );
        assert_eq!(
            repo_owner_from_remote("ssh://git.example.com/acme/widgets"),
            None
        );
    }

    #[test]
    fn repo_web_url_handles_https_and_ssh_remotes() {
        let want = Some("https://github.com/laird/agents-ui".to_string());
        assert_eq!(repo_web_url("https://github.com/laird/agents-ui.git\n"), want);
        assert_eq!(repo_web_url("https://github.com/laird/agents-ui"), want);
        assert_eq!(repo_web_url("https://github.com/laird/agents-ui/"), want);
        assert_eq!(repo_web_url("git@github.com:laird/agents-ui.git"), want);
        assert_eq!(repo_web_url("git@github.com:laird/agents-ui"), want);
        assert_eq!(repo_web_url("ssh://git@github.com/laird/agents-ui.git"), want);
    }

    #[test]
    fn repo_web_url_is_none_off_github_or_without_a_repo() {
        assert_eq!(repo_web_url(""), None);
        assert_eq!(repo_web_url("/home/me/src/shop"), None);
        assert_eq!(repo_web_url("git@gitlab.com:acme/shop.git"), None);
        assert_eq!(repo_web_url("https://github.com/acme"), None);
        assert_eq!(repo_web_url("https://github.com/acme/shop/issues/3"), None);
    }

    #[test]
    fn parsed_issues_keep_the_url_gh_reports() {
        let issues = parse_issues_json(
            br#"[{"number": 358, "title": "t", "state": "OPEN", "labels": [],
                  "url": "https://github.com/laird/agents-ui/issues/358"},
                 {"number": 2, "title": "u", "state": "OPEN", "labels": []}]"#,
        )
        .unwrap();
        assert_eq!(issues[0].url.as_deref(), Some("https://github.com/laird/agents-ui/issues/358"));
        assert_eq!(issues[1].url, None);
    }


    /// #611: a refresh over K feature parents asks GitHub O(1) times, not
    /// once a parent; closed parents are asked about again only when they
    /// change; a low budget stops the asking until it resets.
    mod feature_links {
        use crate::github::{FeatureLinks, LOW_BUDGET};
        use crate::model::featurebatch::{FeatureParents, Parent, RateLimit};
        use crate::model::issue::{Child, FeatureLink, LinkedBy};
        use std::cell::Cell;
        use std::path::Path;
        use std::time::Duration;

        fn parent(number: u32, subs: bool, updated: &str) -> Parent {
            Parent { number, subs, updated: updated.into() }
        }
        fn link(n: u32) -> FeatureLink {
            let child = Child { number: n + 1000, title: "c".into(), url: "u".into(), closed: false, not_planned: false };
            FeatureLink { parent: n, title: format!("#{n}"), url: "u".into(), spec_url: None, linked_by: LinkedBy::SubIssues, children: vec![child], closed: false }
        }
        fn listing(open: Vec<Parent>, closed: Vec<Parent>, remaining: u64) -> FeatureParents {
            FeatureParents { open, closed, rate: Some(RateLimit { remaining, reset_at: None }) }
        }
        /// One refresh: returns the links and how many batches were asked for,
        /// and which parents they named.
        async fn refresh(links: &FeatureLinks, listed: &FeatureParents, fail: bool) -> (Vec<FeatureLink>, usize, Vec<u32>) {
            let (calls, asked) = (Cell::new(0), std::cell::RefCell::new(Vec::new()));
            let got = links
                .features_with(
                    Path::new("/src/shop"),
                    || async { Some(listed.clone()) },
                    |batch: Vec<Parent>| {
                        calls.set(calls.get() + 1);
                        asked.borrow_mut().extend(batch.iter().map(|p| p.number));
                        let answer = (!fail).then(|| batch.iter().map(|p| (p.number, (p.number % 7 != 0).then(|| link(p.number)))).collect());
                        async move { answer }
                    },
                )
                .await;
            (got, calls.get(), asked.into_inner())
        }

        #[tokio::test]
        async fn forty_parents_cost_three_batches_and_a_second_refresh_none() {
            let links = FeatureLinks::new(Duration::from_secs(45));
            let listed = listing((1..=40).map(|n| parent(n, n % 3 != 0, "t")).collect(), vec![], 4000);
            let (got, calls, asked) = refresh(&links, &listed, false).await;
            assert_eq!(calls, 3, "27 with sub-issues in batches of 25, the 13 searched apart");
            assert!(asked[27..].iter().all(|n| n % 3 == 0), "the searched ones last, together");
            assert_eq!(got.len(), 40 - 5, "#7, #14, ... aren't features");
            let (again, calls, _) = refresh(&links, &listed, false).await;
            assert_eq!((calls, again), (0, got), "within the TTL nothing is asked");
        }

        #[tokio::test]
        async fn a_closed_parent_is_read_again_only_when_it_changes() {
            // Open parents are due on every refresh here; closed ones are not.
            let links = FeatureLinks::new(Duration::ZERO);
            let listed = listing(vec![parent(1, true, "a")], vec![parent(401, true, "x"), parent(402, true, "y")], 4000);
            let (got, _, asked) = refresh(&links, &listed, false).await;
            assert_eq!(asked, vec![1, 401, 402]);
            assert_eq!(got.iter().map(|l| (l.parent, l.closed)).collect::<Vec<_>>(), vec![(1, false), (401, true), (402, true)]);
            let (_, calls, asked) = refresh(&links, &listed, false).await;
            assert_eq!((calls, asked), (1, vec![1]), "the closed ones are not asked about again");
            let changed = listing(vec![parent(1, true, "a")], vec![parent(401, true, "x"), parent(402, true, "z")], 4000);
            let (_, _, asked) = refresh(&links, &changed, false).await;
            assert_eq!(asked, vec![1, 402], "#402 changed");
        }

        #[tokio::test]
        async fn a_failed_batch_keeps_the_links_already_read() {
            let links = FeatureLinks::new(Duration::ZERO);
            let listed = listing(vec![parent(1, true, "a"), parent(2, false, "b")], vec![], 4000);
            let (got, calls, _) = refresh(&links, &listed, false).await;
            assert_eq!(calls, 2, "the one needing a search is asked about apart");
            let (kept, calls, asked) = refresh(&links, &listed, true).await;
            assert_eq!((calls, asked, kept), (1, vec![1], got), "#2's search waits SEARCH_TTL");
        }

        #[tokio::test]
        async fn an_unanswered_parent_waits_retry_not_its_ttl_and_a_gone_one_is_let_go() {
            let links = FeatureLinks::new(Duration::from_secs(45));
            let listed = listing(vec![], vec![parent(401, true, "x")], 4000);
            let (got, calls, _) = refresh(&links, &listed, true).await;
            assert_eq!((calls, got.len()), (1, 0));
            let (_, calls, _) = refresh(&links, &listed, false).await;
            assert_eq!(calls, 0, "not asked again on the next refresh");
            // RETRY later (aged by hand) it is asked again, not CLOSED_TTL later.
            links.age(Path::new("/src/shop"), 401, crate::github::RETRY);
            let (got, calls, _) = refresh(&links, &listed, false).await;
            assert_eq!((calls, got.len()), (1, 1));
            let (_, calls, _) = refresh(&links, &listing(vec![], vec![], 4000), false).await;
            let (_, again, _) = refresh(&links, &listed, false).await;
            assert_eq!((calls, again), (0, 1), "dropped from the listing, it was let go");
        }

        #[tokio::test]
        async fn a_low_budget_stops_the_asking_and_shows_the_last_links() {
            let links = FeatureLinks::new(Duration::ZERO);
            let (got, _, _) = refresh(&links, &listing(vec![parent(1, true, "a")], vec![], 4000), false).await;
            let low = listing(vec![parent(1, true, "a"), parent(2, true, "b")], vec![], LOW_BUDGET - 1);
            let (shown, calls, _) = refresh(&links, &low, false).await;
            assert_eq!((calls, shown), (0, got.clone()), "no batch while the budget is low; #2 waits");
            // Held back: not even the parents query is sent.
            let asked = Cell::new(false);
            let quiet = links
                .features_with(Path::new("/src/shop"), || { asked.set(true); async { None } }, |_b: Vec<Parent>| async { None })
                .await;
            assert!(!asked.get(), "the parents query waits for the reset too");
            assert_eq!(quiet, got);
        }
    }

}
