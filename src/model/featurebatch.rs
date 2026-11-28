//! Feature links for many parents in one GraphQL round trip (#611).
//!
//! The village used to ask GitHub about each feature parent on its own, one
//! `gh api graphql` per parent per refresh, and that spent the account's
//! GraphQL budget the swarm's workers claim issues with. Now the parents
//! query (`FEATURE_PARENTS_QUERY`) says which issues are parents, whether
//! each has sub-issues and when it last changed, and how much budget is
//! left; and one aliased query per [`BATCH`] parents reads their sub-issues,
//! with a `Sub-task of #N` search only for a parent that has none. No I/O
//! here: `crate::github::FeatureLinks` sends the queries and caches.
//! Tests: this module's own.
use chrono::{DateTime, Utc};

use super::issue::{FeatureLink, feature_link_from_json, subtask_search_query};

/// Parents asked about in one query. GitHub prices a query by the nodes it
/// may return, about one point per hundred: a batch costs a point or two.
pub const BATCH: usize = 25;

/// A feature parent, as the parents query lists it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Parent {
    pub number: u32,
    /// It has sub-issues; one without is linked by its children's
    /// `Sub-task of #N` lines, and only that needs a search.
    pub subs: bool,
    /// Its `updatedAt` and how many sub-issues it has and has done: a closed
    /// parent is read again only when this changes (a child added or closed
    /// need not touch the parent's `updatedAt`). A child's retitling, or a
    /// body-linked parent's children changing, waits for the TTL.
    pub updated: String,
}

/// The GraphQL budget left, from the parents query's `rateLimit`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RateLimit {
    pub remaining: u64,
    pub reset_at: Option<DateTime<Utc>>,
}

/// What the parents query says: the open parents, the recently closed ones,
/// and the budget.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct FeatureParents {
    pub open: Vec<Parent>,
    pub closed: Vec<Parent>,
    pub rate: Option<RateLimit>,
}

impl FeatureParents {
    /// Read the parents query's response; `None` when it has no data.
    pub fn from_json(bytes: &[u8]) -> Option<Self> {
        let v: serde_json::Value = serde_json::from_slice(bytes).ok()?;
        v.pointer("/data/repository").filter(|r| !r.is_null())?;
        let rate = v.pointer("/data/rateLimit").and_then(|r| {
            Some(RateLimit {
                remaining: r.get("remaining")?.as_u64()?,
                reset_at: r.get("resetAt").and_then(|t| t.as_str()).and_then(|t| t.parse().ok()),
            })
        });
        Some(Self { open: parents_in(&v, "/data/repository/issues/nodes"), closed: parents_in(&v, "/data/repository/closed/nodes"), rate })
    }
}

/// The parents among the issues at `pointer`: those with sub-issues or
/// autocoder's `decomposed` label. Sorted by number.
fn parents_in(v: &serde_json::Value, pointer: &str) -> Vec<Parent> {
    let nodes = v.pointer(pointer).and_then(|n| n.as_array());
    let mut parents: Vec<Parent> = nodes
        .into_iter()
        .flatten()
        .filter_map(|n| {
            let number = n["number"].as_u64().and_then(|x| u32::try_from(x).ok())?;
            let subs = n.pointer("/subIssuesSummary/total").and_then(|t| t.as_u64()).unwrap_or(0) > 0;
            let decomposed = n
                .pointer("/labels/nodes")
                .and_then(|l| l.as_array())
                .is_some_and(|l| l.iter().any(|l| l["name"] == "decomposed"));
            let count = |k: &str| n.pointer(&format!("/subIssuesSummary/{k}")).and_then(|t| t.as_u64()).unwrap_or(0);
            let updated = format!("{}/{}/{}", n["updatedAt"].as_str().unwrap_or_default(), count("total"), count("completed"));
            (subs || decomposed).then_some(Parent { number, subs, updated })
        })
        .collect();
    parents.sort_by_key(|p| p.number);
    parents.dedup_by_key(|p| p.number);
    parents
}

const ISSUE_FIELDS: &str = "number title url body subIssues(first:100){nodes{number title url state stateReason}}";
const SEARCH_FIELDS: &str = "nodes{... on Issue{number title url state stateReason body}}";

/// One batch's query: parent `N` as `pN: issue(number:N)`, and for a parent
/// without sub-issues `sN: search(query:$qN)`, its search string a variable
/// (see [`batch_args`]). At most [`BATCH`] parents.
pub fn batch_query(parents: &[Parent]) -> String {
    let searched: Vec<u32> = parents.iter().filter(|p| !p.subs).map(|p| p.number).collect();
    let vars: String = searched.iter().map(|n| format!(",$q{n}:String!")).collect();
    let issues: String = parents.iter().map(|p| format!("p{n}:issue(number:{n}){{{ISSUE_FIELDS}}} ", n = p.number)).collect();
    let searches: String = searched.iter().map(|n| format!(" s{n}:search(query:$q{n},type:ISSUE,first:100){{{SEARCH_FIELDS}}}")).collect();
    format!("query($owner:String!,$name:String!{vars}){{repository(owner:$owner,name:$name){{{}}}{searches}}}", issues.trim_end())
}

/// The `gh` arguments that send [`batch_query`]: `gh` fills in `{owner}` and
/// `{repo}` from the repository it runs in, in the fields as in the search
/// strings.
pub fn batch_args(parents: &[Parent]) -> Vec<String> {
    let field = |k: String, v: String| ["-F".to_string(), format!("{k}={v}")];
    let mut args = vec!["api".to_string(), "graphql".to_string()];
    args.extend(field("owner".into(), "{owner}".into()));
    args.extend(field("name".into(), "{repo}".into()));
    for p in parents.iter().filter(|p| !p.subs) {
        args.extend(field(format!("q{}", p.number), subtask_search_query("{owner}/{repo}", p.number)));
    }
    args.extend(["-f".to_string(), format!("query={}", batch_query(parents))]);
    args
}

/// Each answered parent's link from a batch's response, in the parents'
/// order: `None` for one that isn't a feature. A parent GitHub didn't answer
/// (its issue alias null, its sub-issues null, or its search refused: `gh`
/// reports the errors and still returns the rest) is left out, so what was
/// read before stands.
/// `None` for the whole batch when the response has no repository.
pub fn batch_links_from_json(bytes: &[u8], parents: &[Parent]) -> Option<Vec<(u32, Option<FeatureLink>)>> {
    let v: serde_json::Value = serde_json::from_slice(bytes).ok()?;
    let repo = v.pointer("/data/repository").filter(|r| !r.is_null())?;
    let empty = serde_json::json!({ "nodes": [] });
    Some(
        parents
            .iter()
            .filter_map(|p| {
                let issue = repo.get(format!("p{}", p.number)).filter(|i| !i.is_null())?.clone();
                // Its sub-issues refused on their own counts as unanswered too.
                if p.subs && issue.get("subIssues").is_none_or(|s| s.is_null()) {
                    return None;
                }
                let search = match p.subs {
                    true => empty.clone(),
                    false => v.pointer(&format!("/data/s{}", p.number)).filter(|s| !s.is_null())?.clone(),
                };
                // One parent's answer, shaped as feature_link_from_json reads it.
                let one = serde_json::json!({ "data": { "repository": { "issue": issue }, "search": search } });
                Some((p.number, feature_link_from_json(one.to_string().as_bytes())))
            })
            .collect(),
    )
}

/// How long to hold back once the budget is low: until it resets, at least a
/// minute and at most an hour; ten minutes when GitHub didn't say when.
pub fn quiet_for(reset_at: Option<DateTime<Utc>>, now: DateTime<Utc>) -> std::time::Duration {
    let secs = reset_at.map(|r| (r - now).num_seconds()).unwrap_or(600).clamp(60, 3600);
    std::time::Duration::from_secs(secs as u64)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn parent(number: u32, subs: bool) -> Parent {
        Parent { number, subs, updated: String::new() }
    }

    #[test]
    fn the_parents_query_says_which_have_sub_issues_when_they_changed_and_the_budget() {
        let json = br#"{"data":{"rateLimit":{"remaining":812,"resetAt":"2026-11-28T21:00:00Z"},"repository":{
            "issues":{"nodes":[
                {"number":346,"updatedAt":"2026-11-28T19:00:00Z","subIssuesSummary":{"total":6},"labels":{"nodes":[]}},
                {"number":12,"updatedAt":"x","subIssuesSummary":{"total":0},"labels":{"nodes":[{"name":"decomposed"}]}},
                {"number":9,"subIssuesSummary":{"total":0},"labels":{"nodes":[{"name":"bug"}]}}]},
            "closed":{"nodes":[{"number":401,"updatedAt":"y","subIssuesSummary":{"total":3,"completed":2}}]}}}}"#;
        let fp = FeatureParents::from_json(json).unwrap();
        assert_eq!(fp.open, vec![Parent { number: 12, subs: false, updated: "x/0/0".into() }, Parent { number: 346, subs: true, updated: "2026-11-28T19:00:00Z/6/0".into() }]);
        assert_eq!(fp.closed, vec![Parent { number: 401, subs: true, updated: "y/3/2".into() }], "a child added or closing changes it");
        assert_eq!(fp.rate, Some(RateLimit { remaining: 812, reset_at: Some("2026-11-28T21:00:00Z".parse().unwrap()) }));
        assert_eq!(FeatureParents::from_json(br#"{"errors":[{"message":"API rate limit exceeded"}]}"#), None);
        assert_eq!(FeatureParents::from_json(b"oops"), None);
    }

    #[test]
    fn one_query_asks_about_every_parent_and_searches_only_those_without_sub_issues() {
        let parents: Vec<Parent> = (1..=10).map(|n| parent(n, n != 4)).collect();
        let q = batch_query(&parents);
        for n in 1..=10 {
            assert!(q.contains(&format!("p{n}:issue(number:{n}){{")), "parent {n} asked about");
        }
        assert_eq!(q.matches(":search(").count(), 1, "only #4 has no sub-issues");
        assert!(q.starts_with("query($owner:String!,$name:String!,$q4:String!){repository(owner:$owner,name:$name){p1:issue"));
        assert!(q.contains(" s4:search(query:$q4,type:ISSUE,first:100){nodes{... on Issue{"));
        assert_eq!(q.matches('{').count(), q.matches('}').count(), "balanced");
        let args = batch_args(&parents);
        assert_eq!(&args[..2], ["api", "graphql"]);
        assert!(args.contains(&"owner={owner}".to_string()) && args.contains(&"name={repo}".to_string()));
        assert!(args.contains(&"q4=repo:{owner}/{repo} is:issue \"Sub-task of #4\"".to_string()));
        assert_eq!(args.iter().filter(|a| a.starts_with("q") && !a.starts_with("query=")).count(), 1, "one search string");
        assert!(args.last().unwrap().starts_with("query=query("));
    }

    #[test]
    fn a_batch_answer_is_read_parent_by_parent() {
        let parents = vec![parent(346, true), parent(12, false), parent(7, true)];
        let json = br#"{"data":{"repository":{
            "p346":{"number":346,"title":"Epic","url":"https://github.com/o/r/issues/346","body":"",
              "subIssues":{"nodes":[{"number":350,"title":"b","url":"u","state":"CLOSED","stateReason":"COMPLETED"},
                                    {"number":348,"title":"a","url":"u","state":"OPEN"}]}},
            "p12":{"number":12,"title":"Old","url":"https://github.com/o/r/issues/12","body":"","subIssues":{"nodes":[]}},
            "p7":{"number":7,"title":"Not one","url":"u","body":"","subIssues":{"nodes":[]}}},
          "s12":{"nodes":[{"number":13,"title":"c","url":"u","state":"OPEN","body":"Sub-task of #12"},
                          {"number":14,"title":"d","url":"u","state":"OPEN","body":"Sub-task of #123"},{}]}}}"#;
        let got = batch_links_from_json(json, &parents).unwrap();
        assert_eq!(got.iter().map(|(n, _)| *n).collect::<Vec<_>>(), vec![346, 12, 7]);
        let epic = got[0].1.as_ref().unwrap();
        assert_eq!(epic.children.iter().map(|c| c.number).collect::<Vec<_>>(), vec![348, 350]);
        assert_eq!(epic.linked_by, super::super::issue::LinkedBy::SubIssues);
        let old = got[1].1.as_ref().unwrap();
        assert_eq!(old.children.iter().map(|c| c.number).collect::<Vec<_>>(), vec![13], "#123's child is not #12's");
        assert_eq!(old.linked_by, super::super::issue::LinkedBy::Body);
        assert_eq!(got[2].1, None, "no subtasks: not a feature");
        assert_eq!(batch_links_from_json(br#"{"errors":[]}"#, &parents), None);
        // Partly answered: #7 couldn't be resolved and #12's search was refused.
        let partial = br#"{"data":{"repository":{"p346":{"number":346,"title":"E","url":"u","body":"",
            "subIssues":{"nodes":[{"number":348,"title":"a","url":"u","state":"OPEN"}]}},
            "p12":{"number":12,"title":"Old","url":"u","body":"","subIssues":{"nodes":[]}},"p7":null,
            "p9":{"number":9,"title":"t","url":"u","body":"","subIssues":null}},"s12":null},
          "errors":[{"type":"NOT_FOUND"},{"type":"RATE_LIMIT"}]}"#;
        let mut asked = parents.clone();
        asked.push(parent(9, true));
        let got = batch_links_from_json(partial, &asked).unwrap();
        assert_eq!(got.iter().map(|(n, l)| (*n, l.is_some())).collect::<Vec<_>>(), vec![(346, true)], "only what was answered; #9's sub-issues were refused");
    }

    #[test]
    fn a_low_budget_holds_back_until_it_resets_within_bounds() {
        let now: DateTime<Utc> = "2026-11-28T20:00:00Z".parse().unwrap();
        let at = |s: &str| Some(s.parse().unwrap());
        assert_eq!(quiet_for(at("2026-11-28T20:07:00Z"), now).as_secs(), 420);
        assert_eq!(quiet_for(at("2026-11-28T19:59:00Z"), now).as_secs(), 60, "already reset: a minute");
        assert_eq!(quiet_for(at("2026-11-29T20:00:00Z"), now).as_secs(), 3600, "at most an hour");
        assert_eq!(quiet_for(None, now).as_secs(), 600);
    }
}
