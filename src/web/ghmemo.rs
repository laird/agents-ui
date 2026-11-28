//! The village's GitHub list reads, re-read only when the repo changed (#615).
//!
//! GraphQL is billed by what a query asks for, and the village's lists are
//! large: 500 issues with their comments for the summary, 300 with their
//! bodies for the cross-repo ropes, the open and closed lists, the merge
//! job's comments, the open pull requests. Asked again on every refresh they
//! cost about 2,800 points an hour on an idle swarm.
//!
//! So a repo is probed first, through REST, whose budget is apart from
//! GraphQL's: the issue or pull request updated last (`GET
//! repos/{owner}/{repo}/issues?sort=updated&per_page=1`, one per repo every
//! [`PROBE_TTL`], whatever reads follow it). A new issue, a comment, a label,
//! a close, a push to a pull request or a review request each move it. While
//! it hasn't moved, each list is served as last read, for up to [`MAX_AGE`],
//! which bounds what the probe can't see (an issue deleted, a search index
//! catching up). A steady refresh with nothing changed costs no GraphQL
//! points at all, and one list read each per [`MAX_AGE`].
//!
//! The probe is taken before the read, so an update landing between them is
//! read under the older stamp and read again on the next refresh: never
//! missed. Nor is one GitHub's search index (or GraphQL) hasn't caught up
//! with yet: a read under a stamp first seen less than [`SETTLE`] ago is not
//! kept, so the lists go on being read each refresh until the change has
//! settled. A failed probe serves nothing from memory, and a failed read is
//! not kept. A list not read for [`MAX_AGE`] (a search whose date moved on)
//! is let go.

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{LazyLock, Mutex};
use std::time::{Duration, Instant};

use crate::transport::ServerTransport;

/// How long one probe stands for a repo: every read of one refresh shares it.
pub const PROBE_TTL: Duration = Duration::from_secs(20);

/// How long a list is served unchanged while the probe says nothing moved.
pub const MAX_AGE: Duration = Duration::from_secs(10 * 60);

/// How long after a change its lists go on being read: GitHub's search index
/// and its GraphQL replicas can lag the REST probe by up to about a minute.
pub const SETTLE: Duration = Duration::from_secs(90);

/// The probe: the issue or pull request updated last, as `number updated_at`.
const PROBE: [&str; 4] = ["api", "repos/{owner}/{repo}/issues?state=all&sort=updated&direction=desc&per_page=1", "--jq", r#".[0] | "\(.number) \(.updated_at)""#];

/// Each repo's last probe, and each list's last read with the stamp it was read under.
pub struct Memo {
    probe_ttl: Duration,
    max_age: Duration,
    settle: Duration,
    /// Per repo: when it was last probed, the stamp, and when that stamp was first seen.
    stamps: Mutex<HashMap<PathBuf, Probe>>,
    reads: Mutex<HashMap<(PathBuf, Vec<String>), Read>>,
}

struct Probe {
    at: Instant,
    stamp: Option<String>,
    since: Instant,
}

struct Read {
    at: Instant,
    stamp: String,
    out: Vec<u8>,
}

impl Default for Memo {
    fn default() -> Self {
        Self::new(PROBE_TTL, MAX_AGE, SETTLE)
    }
}

static SHARED: LazyLock<Memo> = LazyLock::new(Memo::default);

/// `gh <args>` in `repo`, a read: its output when it succeeded, served from
/// memory while the repo hasn't changed. `None` when it failed.
pub async fn read(transport: &ServerTransport, repo: &Path, args: &[String]) -> Option<Vec<u8>> {
    SHARED
        .read_with(repo, args, || probe(transport, repo), || async {
            let out = crate::github::gh_repo_read(transport, repo, args).await.ok()?;
            out.status.success().then_some(out.stdout)
        })
        .await
}

/// Drop what was read for `repo`: the village just changed something there.
pub fn forget(repo: &Path) {
    SHARED.forget(repo);
}

/// The repo's stamp, through REST; `None` when it can't be asked.
async fn probe(transport: &ServerTransport, repo: &Path) -> Option<String> {
    let args: Vec<String> = PROBE.iter().map(|s| s.to_string()).collect();
    let out = crate::github::gh_repo_read(transport, repo, &args).await.ok()?;
    let stamp = String::from_utf8_lossy(&out.stdout).trim().to_string();
    (out.status.success() && !stamp.is_empty()).then_some(stamp)
}

impl Memo {
    pub fn new(probe_ttl: Duration, max_age: Duration, settle: Duration) -> Self {
        Self { probe_ttl, max_age, settle, stamps: Default::default(), reads: Default::default() }
    }

    /// [`read`], asking `probe` for the repo's stamp and `fetch` for the list
    /// (tests count the calls).
    pub async fn read_with<P, PF, F, FF>(&self, repo: &Path, args: &[String], probe: P, fetch: F) -> Option<Vec<u8>>
    where
        P: FnOnce() -> PF,
        PF: Future<Output = Option<String>>,
        F: FnOnce() -> FF,
        FF: Future<Output = Option<Vec<u8>>>,
    {
        let (stamp, settled) = self.stamp(repo, probe).await;
        let key = (repo.to_path_buf(), args.to_vec());
        if let Some(stamp) = &stamp {
            let reads = self.reads.lock().unwrap_or_else(|e| e.into_inner());
            if let Some(r) = reads.get(&key).filter(|r| r.stamp == *stamp && r.at.elapsed() < self.max_age) {
                return Some(r.out.clone());
            }
        }
        let out = fetch().await?;
        if let Some(stamp) = stamp.filter(|_| settled) {
            let read = Read { at: Instant::now(), stamp, out: out.clone() };
            let mut reads = self.reads.lock().unwrap_or_else(|e| e.into_inner());
            reads.retain(|_, r| r.at.elapsed() < self.max_age);
            reads.insert(key, read);
        }
        Some(out)
    }

    /// The repo's stamp, probed at most once per probe TTL, and whether it
    /// has held for the settle time. A failed probe is kept too, so a
    /// signed-out `gh` isn't probed before every read.
    async fn stamp<P: FnOnce() -> PF, PF: Future<Output = Option<String>>>(&self, repo: &Path, probe: P) -> (Option<String>, bool) {
        let settled = |p: &Probe| (p.stamp.clone(), p.since.elapsed() >= self.settle);
        if let Some(p) = self.stamps.lock().unwrap_or_else(|e| e.into_inner()).get(repo).filter(|p| p.at.elapsed() < self.probe_ttl) {
            return settled(p);
        }
        let stamp = probe().await;
        let mut stamps = self.stamps.lock().unwrap_or_else(|e| e.into_inner());
        let now = Instant::now();
        let since = stamps.get(repo).filter(|p| p.stamp == stamp).map_or(now, |p| p.since);
        let p = stamps.entry(repo.to_path_buf()).insert_entry(Probe { at: now, stamp, since });
        settled(p.get())
    }

    /// Make every probe due again (tests: the next refresh).
    #[cfg(test)]
    fn expire_probes(&self) {
        for p in self.stamps.lock().unwrap().values_mut() {
            p.at = p.at.checked_sub(self.probe_ttl).unwrap_or(p.at);
        }
    }

    pub fn forget(&self, repo: &Path) {
        self.stamps.lock().unwrap_or_else(|e| e.into_inner()).remove(repo);
        self.reads.lock().unwrap_or_else(|e| e.into_inner()).retain(|(r, _), _| r != repo);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};

    /// A memo whose changes settle at once, for the tests that aren't about settling.
    fn settled() -> Memo {
        Memo::new(PROBE_TTL, MAX_AGE, Duration::ZERO)
    }

    fn args(s: &str) -> Vec<String> {
        s.split(' ').map(String::from).collect()
    }

    /// Reads every list a refresh reads, `refreshes` times, under the stamps
    /// `stamp` gives per refresh; returns (probes, list reads).
    async fn refresh(memo: &Memo, refreshes: usize, stamp: impl Fn(usize) -> Option<String>) -> (usize, usize) {
        let (probes, reads) = (AtomicUsize::new(0), AtomicUsize::new(0));
        let lists = [args("issue list --state open"), args("issue list --state closed"), args("pr list --state open")];
        for n in 0..refreshes {
            for list in &lists {
                let s = stamp(n);
                let got = memo
                    .read_with(Path::new("/r"), list, || async { probes.fetch_add(1, Ordering::SeqCst); s }, || async {
                        reads.fetch_add(1, Ordering::SeqCst);
                        Some(list.join(" ").into_bytes())
                    })
                    .await;
                assert_eq!(got.as_deref(), Some(list.join(" ").as_bytes()));
            }
            // Each refresh is a probe TTL apart.
            memo.expire_probes();
        }
        (probes.into_inner(), reads.into_inner())
    }

    /// #615: a steady refresh with nothing changed asks GitHub's GraphQL
    /// nothing: each list is read once, then served while the stamp holds.
    #[tokio::test]
    async fn nothing_changed_reads_each_list_once() {
        let memo = settled();
        let (probes, reads) = refresh(&memo, 20, |_| Some("611 2026-11-28T21:40:00Z".into())).await;
        assert_eq!(reads, 3, "one read per list, however many refreshes");
        assert_eq!(probes, 20, "one REST probe per refresh, shared by its lists");
    }

    /// Something changed: every list is read again, once.
    #[tokio::test]
    async fn a_change_reads_every_list_again() {
        let memo = settled();
        let (_, reads) = refresh(&memo, 6, |n| Some(if n < 3 { "611 a".into() } else { "615 b".into() })).await;
        assert_eq!(reads, 6);
    }

    /// No probe (REST refused, `gh` signed out): nothing is served from memory.
    #[tokio::test]
    async fn without_a_probe_every_read_asks() {
        let memo = settled();
        let (_, reads) = refresh(&memo, 4, |_| None).await;
        assert_eq!(reads, 12);
    }

    /// A list is read again after the max age even if the stamp holds.
    #[tokio::test]
    async fn a_list_is_read_again_after_its_max_age() {
        let memo = Memo::new(PROBE_TTL, Duration::ZERO, Duration::ZERO);
        let (_, reads) = refresh(&memo, 3, |_| Some("611 a".into())).await;
        assert_eq!(reads, 9);
    }

    /// Within a probe TTL one probe serves every read; a failed read isn't
    /// kept; `forget` drops the repo's stamp and lists.
    #[tokio::test]
    async fn one_probe_per_ttl_failed_reads_are_not_kept_and_forget_drops() {
        let memo = settled();
        let (repo, list) = (Path::new("/r"), args("issue list"));
        let probes = AtomicUsize::new(0);
        let probe = || async { probes.fetch_add(1, Ordering::SeqCst); Some("1 a".to_string()) };
        assert_eq!(memo.read_with(repo, &list, probe, || async { None }).await, None);
        assert_eq!(memo.read_with(repo, &list, probe, || async { Some(b"x".to_vec()) }).await.as_deref(), Some(&b"x"[..]));
        assert_eq!(memo.read_with(repo, &list, probe, || async { Some(b"y".to_vec()) }).await.as_deref(), Some(&b"x"[..]));
        assert_eq!(probes.load(Ordering::SeqCst), 1);
        memo.forget(repo);
        assert_eq!(memo.read_with(repo, &list, probe, || async { Some(b"y".to_vec()) }).await.as_deref(), Some(&b"y"[..]));
        assert_eq!(probes.load(Ordering::SeqCst), 2);
    }

    /// The search index lags a change: until a new stamp has held for the
    /// settle time, its lists are read each refresh and not kept; then once.
    #[tokio::test]
    async fn a_new_stamp_is_not_kept_until_it_settles() {
        let memo = Memo::new(PROBE_TTL, MAX_AGE, Duration::from_secs(3600));
        let (_, reads) = refresh(&memo, 4, |_| Some("615 b".into())).await;
        assert_eq!(reads, 12, "unsettled: read each refresh");
        // The same stamp, now seen for longer than the settle time.
        for p in memo.stamps.lock().unwrap().values_mut() {
            p.since = p.since.checked_sub(Duration::from_secs(3600)).unwrap();
        }
        let (_, reads) = refresh(&memo, 4, |_| Some("615 b".into())).await;
        assert_eq!(reads, 3, "settled: read once");
        // A change starts the settle time over.
        let (_, reads) = refresh(&memo, 2, |_| Some("616 c".into())).await;
        assert_eq!(reads, 6);
    }

    /// A list nobody reads any more (its search date moved on) is let go.
    #[tokio::test]
    async fn lists_past_their_max_age_are_let_go() {
        let memo = Memo::new(PROBE_TTL, Duration::from_millis(1), Duration::ZERO);
        let probe = || async { Some("1 a".to_string()) };
        memo.read_with(Path::new("/r"), &args("issue list --search updated:>=2026-11-27"), probe, || async { Some(b"x".to_vec()) }).await;
        tokio::time::sleep(Duration::from_millis(5)).await;
        memo.read_with(Path::new("/r"), &args("issue list --search updated:>=2026-11-28"), probe, || async { Some(b"y".to_vec()) }).await;
        assert_eq!(memo.reads.lock().unwrap().len(), 1);
    }

    /// The probe asks REST, not GraphQL, for one issue.
    #[test]
    fn the_probe_is_one_rest_read() {
        assert_eq!(PROBE[0], "api");
        assert!(!PROBE[1].contains("graphql") && PROBE[1].contains("per_page=1") && PROBE[1].contains("sort=updated"));
    }
}
