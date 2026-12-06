//! Agent and helper groups (#625): a framework can say which group each
//! agent or helper is in, `{id, label, color}`. The figure wears its group's
//! colour (`village/groups.js`), and the house's dialog lists each group
//! with its running and waiting counts beside a swatch.

use serde::{Deserialize, Serialize};

use super::framework::{Agent, AgentState};

/// A group an agent or helper is in. `color` is a `#rgb` or `#rrggbb`; the
/// page falls back from anything else.
#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
pub struct Group {
    pub id: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub label: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub color: Option<String>,
}

/// One group of a house, with how many of its agents and helpers are
/// running and how many are waiting on a person.
#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq)]
pub struct GroupTally {
    pub id: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub label: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub color: Option<String>,
    #[serde(default)]
    pub running: u32,
    #[serde(default)]
    pub waiting: u32,
}

impl GroupTally {
    pub fn group(&self) -> Group {
        Group { id: self.id.clone(), label: self.label.clone(), color: self.color.clone() }
    }
}

/// A house's groups, in the order they first appear among its agents and
/// then its helpers, each counted. The first agent naming a group gives
/// its label and colour. No groups is an empty list.
pub fn tally(agents: &[Agent], helpers: &[Agent]) -> Vec<GroupTally> {
    let mut out: Vec<GroupTally> = Vec::new();
    for a in agents.iter().chain(helpers) {
        let Some(g) = a.group.as_ref().filter(|g| !g.id.is_empty()) else { continue };
        let i = match out.iter().position(|t| t.id == g.id) {
            Some(i) => i,
            None => {
                out.push(GroupTally { id: g.id.clone(), label: g.label.clone(), color: g.color.clone(), ..GroupTally::default() });
                out.len() - 1
            }
        };
        match a.state {
            AgentState::Working | AgentState::Starting => out[i].running += 1,
            AgentState::Waiting => out[i].waiting += 1,
            _ => {}
        }
    }
    out
}

/// The group id of each of a crew, in crew order, or an empty list when
/// none of them is in a group.
pub fn crew_groups(agents: &[Agent]) -> Vec<Option<String>> {
    let ids: Vec<Option<String>> = agents.iter().map(|a| a.group.as_ref().map(|g| g.id.clone()).filter(|id| !id.is_empty())).collect();
    if ids.iter().all(Option::is_none) { Vec::new() } else { ids }
}

/// The group named `id` among a house's groups, to put back on an agent.
pub fn find(groups: &[GroupTally], id: Option<&str>) -> Option<Group> {
    let id = id?;
    groups.iter().find(|g| g.id == id).map(GroupTally::group)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn agent(name: &str, state: &str, group: Option<(&str, &str)>) -> Agent {
        Agent {
            name: name.into(),
            state: AgentState::from(state.to_string()),
            group: group.map(|(id, color)| Group { id: id.into(), label: id.to_uppercase(), color: Some(color.into()) }),
            ..Agent::default()
        }
    }

    #[test]
    fn groups_are_counted_running_and_waiting_in_first_seen_order() {
        let agents = [agent("w1", "working", Some(("build", "#3878e0"))), agent("w2", "blocked", Some(("review", "#f8d040"))), agent("w3", "idle", None)];
        let helpers = [agent("h1", "running", Some(("review", "#000"))), agent("h2", "waiting", Some(("build", "#fff")))];
        let t = tally(&agents, &helpers);
        assert_eq!(t.iter().map(|g| (g.id.as_str(), g.running, g.waiting)).collect::<Vec<_>>(), vec![("build", 1, 1), ("review", 1, 1)]);
        assert_eq!(t[1].color.as_deref(), Some("#f8d040"), "the first agent naming a group gives its colour");
        assert_eq!(t[0].label, "BUILD");
    }

    #[test]
    fn a_crew_without_groups_has_no_group_list() {
        let none = [agent("w1", "working", None)];
        assert!(tally(&none, &[]).is_empty());
        assert!(crew_groups(&none).is_empty());
        let some = [agent("w1", "working", None), agent("w2", "idle", Some(("qa", "#58a048")))];
        assert_eq!(crew_groups(&some), vec![None, Some("qa".to_string())]);
    }

    #[test]
    fn a_group_is_found_again_by_its_id() {
        let t = tally(&[agent("w1", "working", Some(("qa", "#58a048")))], &[]);
        assert_eq!(find(&t, Some("qa")), Some(Group { id: "qa".into(), label: "QA".into(), color: Some("#58a048".into()) }));
        assert_eq!(find(&t, Some("nope")), None);
        assert_eq!(find(&t, None), None);
    }
}
